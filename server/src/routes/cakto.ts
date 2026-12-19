/**
 * Rotas de Planos e Webhook automático da Cakto:
 *   GET  /api/plans          — catálogo dos 3 planos mensais + links de checkout Cakto
 *   POST /api/webhooks/cakto — webhook HMAC-SHA256 fail-closed + liberação automática de créditos
 */

import { Router, type Request, type Response } from 'express';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/client.ts';
import {
  auditLogs,
  caktoSubscriptions,
  caktoWebhookEvents,
  listings,
  users,
} from '../db/schema.ts';
import { asyncHandler } from '../middleware/error.ts';
import {
  buildPrefilledCheckoutUrl,
  FREE_CREDITS_ON_SIGNUP,
  getSubscriptionPlansCatalog,
  parseCaktoEvent,
  resolvePlanFromCaktoEvent,
  verifyCaktoSignature,
} from '../lib/cakto.ts';
import { logger } from '../lib/logger.ts';

const router = Router();

/** GET /api/plans — retorna os 3 planos mensais e o saldo inicial gratuito */
router.get(
  '/plans',
  asyncHandler(async (req: Request, res: Response) => {
    const catalog = getSubscriptionPlansCatalog();
    const plans = catalog.map((plan) => ({
      slug: plan.slug,
      name: plan.name,
      tagline: plan.tagline,
      description: plan.description,
      priceMonthly: plan.priceMonthly,
      creditsPerMonth: plan.creditsPerMonth,
      popular: plan.popular,
      badge: plan.badge ?? null,
      bannerUrl: plan.bannerUrl,
      features: plan.features,
      checkoutUrl: buildPrefilledCheckoutUrl(plan.checkoutUrl, req.user),
      caktoConfigured: Boolean(plan.checkoutUrl),
    }));

    return res.json({
      freeCreditsOnSignup: FREE_CREDITS_ON_SIGNUP,
      provider: 'cakto',
      plans,
    });
  }),
);

/** POST /api/webhooks/cakto — recebe eventos de pagamento e assinatura da Cakto */
router.post(
  '/webhooks/cakto',
  asyncHandler(async (req: Request, res: Response) => {
    const reqWithRaw = req as Request & { rawBody?: string };
    const rawBody =
      typeof reqWithRaw.rawBody === 'string'
        ? reqWithRaw.rawBody
        : JSON.stringify(req.body ?? {});

    // Fail-closed: recusa sem secret, assinatura ou timestamp válido.
    const sigCheck = verifyCaktoSignature(
      rawBody,
      req.header('x-cakto-signature'),
      req.header('x-cakto-timestamp'),
      process.env.CAKTO_WEBHOOK_SECRET,
    );
    if (!sigCheck.valid) {
      logger.warn({ reason: sigCheck.reason }, '[webhooks/cakto] assinatura inválida');
      return res.status(401).json({ error: 'invalid_signature', reason: sigCheck.reason });
    }

    const event = parseCaktoEvent(rawBody, req.body);
    if (!event) {
      return res.status(400).json({ error: 'invalid_payload' });
    }

    const result = await db.transaction(async (tx) => {
      // Idempotência estrita por event_id
      const inserted = await tx
        .insert(caktoWebhookEvents)
        .values({
          eventId: event.eventId,
          eventType: event.eventType,
          signatureValid: true,
          payload: req.body as Record<string, unknown>,
        })
        .onConflictDoNothing({ target: caktoWebhookEvents.eventId })
        .returning({ id: caktoWebhookEvents.id });

      if (inserted.length === 0) {
        return { duplicate: true as const };
      }

      // Localiza usuário pela assinatura existente ou pelo e-mail do comprador
      let userId: string | null = null;
      if (event.subscriptionId) {
        const [sub] = await tx
          .select({ userId: caktoSubscriptions.userId })
          .from(caktoSubscriptions)
          .where(eq(caktoSubscriptions.caktoSubscriptionId, event.subscriptionId))
          .limit(1);
        userId = sub?.userId ?? null;
      }

      if (!userId && event.customerEmail) {
        const [foundUser] = await tx
          .select({ id: users.id })
          .from(users)
          .where(sql`lower(${users.email}) = ${event.customerEmail}`)
          .limit(1);
        userId = foundUser?.id ?? null;
      }

      if (!userId) {
        logger.warn(
          { eventId: event.eventId, email: event.customerEmail },
          '[webhooks/cakto] usuário não encontrado para o evento',
        );
        return { ignored: 'user_not_found' as const };
      }

      const [listing] = await tx
        .select()
        .from(listings)
        .where(eq(listings.userId, userId))
        .limit(1);

      const catalog = getSubscriptionPlansCatalog();
      const matchedPlan = resolvePlanFromCaktoEvent(catalog, event);

      if (event.action === 'activate') {
        if (!matchedPlan) {
          logger.warn(
            { eventId: event.eventId, productId: event.productId, offerId: event.offerId, amountCents: event.amountCents },
            '[webhooks/cakto] plano não identificado para pagamento aprovado',
          );
          return { ignored: 'plan_not_matched' as const };
        }

        const periodEnd = event.currentPeriodEnd ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        await tx
          .insert(caktoSubscriptions)
          .values({
            userId,
            listingId: listing?.id ?? null,
            planSlug: matchedPlan.slug,
            caktoCustomerId: event.customerId,
            caktoSubscriptionId: event.subscriptionId,
            caktoProductId: event.productId ?? matchedPlan.caktoProductId,
            caktoOfferId: event.offerId ?? matchedPlan.caktoOfferId,
            paymentMethod: event.paymentMethod,
            status: 'active',
            currentPeriodEnd: periodEnd,
            atualizadoEm: new Date(),
          })
          .onConflictDoUpdate({
            target: caktoSubscriptions.userId,
            set: {
              listingId: listing?.id ?? null,
              planSlug: matchedPlan.slug,
              caktoCustomerId: event.customerId ?? sql`${caktoSubscriptions.caktoCustomerId}`,
              caktoSubscriptionId: event.subscriptionId ?? sql`${caktoSubscriptions.caktoSubscriptionId}`,
              caktoProductId: event.productId ?? matchedPlan.caktoProductId ?? sql`${caktoSubscriptions.caktoProductId}`,
              caktoOfferId: event.offerId ?? matchedPlan.caktoOfferId ?? sql`${caktoSubscriptions.caktoOfferId}`,
              paymentMethod: event.paymentMethod ?? sql`${caktoSubscriptions.paymentMethod}`,
              status: 'active',
              currentPeriodEnd: periodEnd,
              atualizadoEm: new Date(),
            },
          });

        if (listing) {
          await tx
            .update(listings)
            .set({
              creditos: sql`${listings.creditos} + ${matchedPlan.creditsPerMonth}`,
              creditosExpiraEm: periodEnd,
              planoAtual: matchedPlan.slug,
              planoStatus: 'ativo',
              atualizadoEm: new Date(),
            })
            .where(eq(listings.id, listing.id));
        }

        await tx.insert(auditLogs).values({
          tipo: 'pagamento',
          acao: `Cakto ${event.eventType}: ${matchedPlan.name} (+${matchedPlan.creditsPerMonth} créditos)`,
          usuarioId: userId,
          usuarioNome: event.customerName ?? event.customerEmail ?? 'Cakto',
          detalhes: {
            eventId: event.eventId,
            planSlug: matchedPlan.slug,
            creditsAdded: matchedPlan.creditsPerMonth,
            listingId: listing?.id ?? null,
          },
        });

        logger.info(
          { userId, listingId: listing?.id, plan: matchedPlan.slug, creditsAdded: matchedPlan.creditsPerMonth },
          '[webhooks/cakto] créditos liberados automaticamente',
        );

        return { activated: true as const, plan: matchedPlan.slug, creditsAdded: matchedPlan.creditsPerMonth };
      }

      if (event.action === 'mark_late' || event.action === 'pause' || event.action === 'cancel' || event.action === 'refund') {
        const subStatus =
          event.action === 'mark_late'
            ? 'late'
            : event.action === 'pause'
              ? 'paused'
              : event.action === 'refund'
                ? 'refunded'
                : 'canceled';

        await tx
          .update(caktoSubscriptions)
          .set({ status: subStatus, atualizadoEm: new Date() })
          .where(eq(caktoSubscriptions.userId, userId));

        if (listing) {
          await tx
            .update(listings)
            .set({
              planoStatus: event.action === 'mark_late' ? 'aviso_vencimento' : 'expirado',
              atualizadoEm: new Date(),
            })
            .where(eq(listings.id, listing.id));
        }

        await tx.insert(auditLogs).values({
          tipo: 'pagamento',
          acao: `Cakto ${event.eventType}: assinatura ${subStatus}`,
          usuarioId: userId,
          usuarioNome: event.customerName ?? event.customerEmail ?? 'Cakto',
          detalhes: { eventId: event.eventId, status: subStatus },
        });

        return { updatedStatus: subStatus };
      }

      return { ignored: 'unhandled_event' as const };
    });

    return res.json({ ok: true, ...result });
  }),
);

export default router;
