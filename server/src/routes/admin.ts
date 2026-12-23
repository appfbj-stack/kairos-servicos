/**
 * Rotas admin:
 *   GET  /admin/dashboard
 *   GET  /admin/listings?status=pendente
 *   PATCH /admin/listings/:id/status
 *   GET  /admin/users
 *   PATCH /admin/users/:id/status
 *   GET  /admin/pix/pending
 *   PATCH /admin/pix/:id/confirm
 *   GET  /admin/audit-logs
 *   GET  /admin/lojas
 *   POST /admin/lojas
 *   PATCH /admin/lojas/:id
 *   PATCH /admin/lojas/:id/anuncio
 */

import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { eq, and, desc, sql, ne } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { users, listings, pixTransactions, auditLogs, serviceRequests } from '../db/schema.ts';
import { asyncHandler, HttpError } from '../middleware/error.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import {
  adminAnuncioSchema,
  adminLojaSchema,
  adminLojaUpdateSchema,
  adminUpdateListingStatusSchema,
  adminUpdateUserStatusSchema,
} from '../lib/validators.ts';
import { logger } from '../lib/logger.ts';

const router = Router();

router.use(requireAuth, requireRole('admin'));

/** Helper pra registrar audit log */
async function audit(tipo: typeof auditLogs.$inferInsert.tipo, acao: string, detalhes: unknown, user: typeof users.$inferSelect) {
  await db.insert(auditLogs).values({
    tipo,
    acao,
    usuarioId: user.id,
    usuarioNome: user.nome,
    detalhes: detalhes as never,
    ip: undefined,
  });
}

/** GET /admin/dashboard — métricas gerais */
router.get(
  '/dashboard',
  asyncHandler(async (_req: Request, res: Response) => {
    const [
      [{ count: usersTotal }],
      [{ count: listingsAtivos }],
      [{ count: listingsPendentes }],
      [{ count: requestsAbertos }],
      [{ count: requestsConcluidos }],
      [{ count: pixPendentes }],
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(listings).where(eq(listings.status, 'ativo')),
      db.select({ count: sql<number>`count(*)::int` }).from(listings).where(eq(listings.status, 'pendente')),
      db.select({ count: sql<number>`count(*)::int` }).from(serviceRequests).where(eq(serviceRequests.status, 'aberto')),
      db.select({ count: sql<number>`count(*)::int` }).from(serviceRequests).where(eq(serviceRequests.status, 'concluido')),
      db.select({ count: sql<number>`count(*)::int` }).from(pixTransactions).where(eq(pixTransactions.status, 'pendente')),
    ]);

    return res.json({
      dashboard: {
        usersTotal,
        listingsAtivos,
        listingsPendentes,
        requestsAbertos,
        requestsConcluidos,
        pixPendentes,
      },
    });
  }),
);

/** GET /admin/listings?status=pendente */
router.get(
  '/listings',
  asyncHandler(async (req: Request, res: Response) => {
    const status = (req.query.status as string) ?? 'pendente';
    const rows = await db
      .select()
      .from(listings)
      .where(eq(listings.status, status as 'pendente' | 'ativo' | 'bloqueado'))
      .orderBy(desc(listings.criadoEm))
      .limit(100);
    return res.json({ listings: rows });
  }),
);

/** PATCH /admin/listings/:id/status */
router.patch(
  '/listings/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const { status, motivo } = adminUpdateListingStatusSchema.parse(req.body);

    const [existing] = await db.select().from(listings).where(eq(listings.id, req.params.id!)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found');

    const [updated] = await db.update(listings)
      .set({
        status,
        motivoStatus: motivo ?? null,
        atualizadoEm: new Date(),
      })
      .where(eq(listings.id, req.params.id!))
      .returning();

    await audit(
      status === 'ativo' ? 'aprovacao' : status === 'bloqueado' ? 'bloqueio' : 'aprovacao',
      `listing ${status}`,
      { listingId: existing.id, nome: existing.nome, motivo },
      req.user!,
    );

    return res.json({ listing: updated });
  }),
);

/** GET /admin/users */
router.get(
  '/users',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await db
      .select({
        id: users.id,
        nome: users.nome,
        email: users.email,
        telefone: users.telefone,
        role: users.role,
        cityId: users.cityId,
        neighborhoodId: users.neighborhoodId,
        avatarUrl: users.avatarUrl,
        ativo: users.ativo,
        criadoEm: users.criadoEm,
        atualizadoEm: users.atualizadoEm,
      })
      .from(users)
      .orderBy(desc(users.criadoEm))
      .limit(200);
    return res.json({ users: rows });
  }),
);

/** PATCH /admin/users/:id/status */
router.patch(
  '/users/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const { ativo } = adminUpdateUserStatusSchema.parse(req.body);

    const [updated] = await db.update(users)
      .set({ ativo, atualizadoEm: new Date() })
      .where(eq(users.id, req.params.id!))
      .returning({
        id: users.id,
        nome: users.nome,
        email: users.email,
        telefone: users.telefone,
        role: users.role,
        ativo: users.ativo,
        atualizadoEm: users.atualizadoEm,
      });

    if (!updated) throw new HttpError(404, 'not_found');

    await audit(
      'seguranca',
      `user ${ativo ? 'ativado' : 'desativado'}`,
      { userId: updated.id, email: updated.email },
      req.user!,
    );

    return res.json({ user: updated });
  }),
);

/** GET /admin/pix/pending — transações PIX aguardando confirmação */
router.get(
  '/pix/pending',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await db
      .select()
      .from(pixTransactions)
      .where(eq(pixTransactions.status, 'pendente'))
      .orderBy(desc(pixTransactions.criadoEm));
    return res.json({ transactions: rows });
  }),
);

/** PATCH /admin/pix/:id/confirm — admin confirma pagamento manual */
router.patch(
  '/pix/:id/confirm',
  asyncHandler(async (req: Request, res: Response) => {
    const [tx] = await db.select().from(pixTransactions).where(eq(pixTransactions.id, req.params.id!)).limit(1);
    if (!tx) throw new HttpError(404, 'not_found');
    if (tx.status !== 'pendente') {
      throw new HttpError(400, 'already_processed', `Transação já está '${tx.status}'`);
    }

    await db.transaction(async (dbTx) => {
      // Marca transação como concluída
      await dbTx.update(pixTransactions)
        .set({ status: 'concluido', pagoEm: new Date() })
        .where(eq(pixTransactions.id, tx.id));

      // Libera créditos/anuncio no listing
      if (tx.listingId) {
        if (tx.creditosLiberados > 0) {
          await dbTx.update(listings)
            .set({
              creditos: sql`${listings.creditos} + ${tx.creditosLiberados}`,
              creditosExpiraEm: sql`now() + interval '90 days'`,
            })
            .where(eq(listings.id, tx.listingId));
        }
        if (tx.mesesLiberados > 0) {
          await dbTx.update(listings)
            .set({
              anuncioAtivo: true,
              anuncioExpiraEm: sql`now() + (interval '1 month' * ${tx.mesesLiberados})`,
            })
            .where(eq(listings.id, tx.listingId));
        }
      }
    });

    await audit(
      'pagamento',
      'pix confirmado',
      { txid: tx.txid, valor: tx.valor, tipo: tx.tipo },
      req.user!,
    );

    logger.info({ txid: tx.txid, valor: tx.valor }, 'PIX confirmado pelo admin');

    return res.json({ ok: true, message: 'Pagamento confirmado, créditos/anuncio liberados' });
  }),
);

/** GET /admin/audit-logs */
router.get(
  '/audit-logs',
  asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.criadoEm))
      .limit(limit);
    return res.json({ logs: rows });
  }),
);

// ============================================================
// Lojas (propaganda) — CRUD do admin
// ============================================================

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** GET /admin/lojas — todas as lojas (listings tipo=empresa) */
router.get(
  '/lojas',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await db
      .select({
        id: listings.id,
        nome: listings.nome,
        imagemUrl: listings.imagemUrl,
        descricao: listings.descricao,
        whatsapp: listings.whatsapp,
        telefone: listings.telefone,
        emailPublico: listings.emailPublico,
        site: listings.site,
        instagram: listings.instagram,
        servicos: listings.servicos,
        endereco: listings.endereco,
        cityId: listings.cityId,
        neighborhoodId: listings.neighborhoodId,
        categoryId: listings.categoryId,
        status: listings.status,
        anuncioAtivo: listings.anuncioAtivo,
        anuncioExpiraEm: listings.anuncioExpiraEm,
        visualizacoes: listings.visualizacoes,
        cliquesWhatsapp: listings.cliquesWhatsapp,
        userId: listings.userId,
        email: users.email,
        criadoEm: listings.criadoEm,
      })
      .from(listings)
      .innerJoin(users, eq(listings.userId, users.id))
      .where(eq(listings.tipo, 'empresa'))
      .orderBy(desc(listings.anuncioAtivo), desc(listings.criadoEm))
      .limit(200);

    return res.json({ lojas: rows });
  }),
);

/** POST /admin/lojas — cadastra uma loja (cria a conta de acesso junto) */
router.post(
  '/lojas',
  asyncHandler(async (req: Request, res: Response) => {
    const data = adminLojaSchema.parse(req.body);

    const email = (data.email?.trim() || `loja.${slugify(data.nome)}.${Date.now().toString(36)}@kairos.local`)
      .toLowerCase();

    const [emailEmUso] = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);
    if (emailEmUso) {
      throw new HttpError(409, 'email_em_uso', 'Já existe uma conta com esse e-mail');
    }

    // Conta criada pelo admin: senha aleatória (a loja pode redefinir depois).
    const senhaTemporaria = `Ks!${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;

    const [user] = await db
      .insert(users)
      .values({
        nome: data.nome,
        email,
        passwordHash: await bcrypt.hash(senhaTemporaria, 10),
        telefone: data.whatsapp,
        role: 'empresa',
        cityId: data.cityId,
        neighborhoodId: data.neighborhoodId ?? null,
      })
      .returning();

    const [listing] = await db
      .insert(listings)
      .values({
        userId: user.id,
        tipo: 'empresa',
        categoryId: data.categoryId,
        nome: data.nome,
        descricao: data.descricao ?? null,
        whatsapp: data.whatsapp,
        telefone: data.telefone ?? data.whatsapp,
        emailPublico: data.email ?? null,
        cityId: data.cityId,
        neighborhoodId: data.neighborhoodId ?? null,
        endereco: data.endereco ?? null,
        site: data.site ?? null,
        instagram: data.instagram ?? null,
        servicos: data.servicos,
        status: data.status,
      })
      .returning();

    await audit(
      'aprovacao',
      `loja cadastrada pelo admin: ${data.nome}`,
      { listingId: listing.id, userId: user.id },
      req.user!,
    );

    logger.info({ listingId: listing.id, userId: user.id }, 'loja cadastrada pelo admin');

    return res.status(201).json({
      loja: { ...listing, email },
      usuario: { id: user.id, email, senhaTemporaria },
    });
  }),
);

/** PATCH /admin/lojas/:id — edita os dados da loja */
router.patch(
  '/lojas/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const data = adminLojaUpdateSchema.parse(req.body);

    const [existing] = await db.select().from(listings).where(eq(listings.id, req.params.id!)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found', 'Loja não encontrada');
    if (existing.tipo !== 'empresa') throw new HttpError(400, 'not_empresa', 'Anúncio não é uma loja');

    const patch: Record<string, unknown> = { atualizadoEm: new Date() };
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) patch[key] = value;
    }

    const [updated] = await db
      .update(listings)
      .set(patch as never)
      .where(eq(listings.id, existing.id))
      .returning();

    await audit(
      'configuracao',
      `loja editada pelo admin: ${updated.nome}`,
      { listingId: updated.id, campos: Object.keys(patch) },
      req.user!,
    );

    return res.json({ loja: updated });
  }),
);

/** PATCH /admin/lojas/:id/anuncio — liga/desliga a propaganda da loja */
router.patch(
  '/lojas/:id/anuncio',
  asyncHandler(async (req: Request, res: Response) => {
    const { ativo, meses } = adminAnuncioSchema.parse(req.body);

    const [existing] = await db.select().from(listings).where(eq(listings.id, req.params.id!)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found', 'Loja não encontrada');
    if (existing.tipo !== 'empresa') throw new HttpError(400, 'not_empresa', 'Anúncio não é uma loja');

    const anuncioExpiraEm = ativo
      ? meses
        ? new Date(Date.now() + meses * 30 * 24 * 60 * 60 * 1000)
        : null
      : null;

    const [updated] = await db
      .update(listings)
      .set({
        anuncioAtivo: ativo,
        anuncioExpiraEm,
        status: ativo ? (existing.status === 'bloqueado' ? 'bloqueado' : 'ativo') : existing.status,
        atualizadoEm: new Date(),
      })
      .where(eq(listings.id, existing.id))
      .returning();

    await audit(
      'configuracao',
      `propaganda da loja ${ativo ? 'ativada' : 'desativada'}: ${updated.nome}`,
      { listingId: updated.id, meses: meses ?? null },
      req.user!,
    );

    return res.json({ loja: updated });
  }),
);

export default router;
