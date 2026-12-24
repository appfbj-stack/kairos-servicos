/**
 * Rotas de avaliações (1 a 5 estrelas — Geral, Valor/Preço, Qualidade e Pontualidade)
 * + Painel de Queixas & Controle de Bloqueio Automático (desligado por padrão).
 *
 *   GET    /api/reviews                      (público: últimas avaliações publicadas)
 *   GET    /api/reviews/listing/:listingId   (público: avaliações + resumo de médias de um profissional/empresa)
 *   POST   /api/reviews                      (cliente autenticado: criar avaliação e recalcular média)
 *   GET    /api/reviews/admin/all            (admin: todas avaliações + queixas + config de bloqueio)
 *   PATCH  /api/reviews/admin/config         (admin: ligar/desligar bloqueio automático)
 *   PATCH  /api/reviews/admin/:id            (admin: moderar avaliação / marcar queixa analisada)
 */

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { reviews, listings, settings, auditLogs } from '../db/schema.ts';
import { asyncHandler, assertUuid, HttpError } from '../middleware/error.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

const router = Router();

const AUTO_BLOCK_SETTING_KEY = 'avaliacoes_bloqueio_automatico';
const DEFAULT_AUTO_BLOCK = {
  ativo: false, // Mantido desligado no início — pronto para ativar no /admin a qualquer momento
  notaMinima: 3.5,
  minimoAvaliacoes: 3,
};

const createReviewSchema = z.object({
  listingId: z.string().uuid('Profissional inválido'),
  requestId: z.string().uuid().optional().nullable(),
  targetType: z.enum(['listing']).optional().default('listing'),
  nota: z.number().int().min(1).max(5),
  notaValor: z.number().int().min(1).max(5).optional(),
  notaQualidade: z.number().int().min(1).max(5).optional(),
  notaPontualidade: z.number().int().min(1).max(5).optional(),
  servicoRealizado: z.string().trim().max(200).optional(),
  comentario: z.string().trim().min(5, 'Escreva pelo menos 5 caracteres no comentário').max(2000),
  ehQueixa: z.boolean().optional(),
});

const autoBlockConfigSchema = z.object({
  ativo: z.boolean(),
  notaMinima: z.number().min(1).max(4.9).optional(),
  minimoAvaliacoes: z.number().int().min(1).max(50).optional(),
});

const moderateReviewSchema = z.object({
  statusModeracao: z.enum(['publicada', 'queixa_pendente', 'queixa_analisada', 'oculta']),
});

async function getAutoBlockConfig() {
  const [row] = await db.select().from(settings).where(eq(settings.key, AUTO_BLOCK_SETTING_KEY)).limit(1);
  if (!row || typeof row.value !== 'object' || row.value === null) {
    return { ...DEFAULT_AUTO_BLOCK };
  }
  const v = row.value as Record<string, unknown>;
  return {
    ativo: Boolean(v.ativo ?? false),
    notaMinima: typeof v.notaMinima === 'number' ? v.notaMinima : DEFAULT_AUTO_BLOCK.notaMinima,
    minimoAvaliacoes: typeof v.minimoAvaliacoes === 'number' ? v.minimoAvaliacoes : DEFAULT_AUTO_BLOCK.minimoAvaliacoes,
  };
}

async function recalculateListingRating(listingId: string) {
  const [agg] = await db
    .select({
      total: sql<number>`count(*)::int`,
      media: sql<string>`coalesce(round(avg(${reviews.nota})::numeric, 2), 0)::text`,
    })
    .from(reviews)
    .where(and(eq(reviews.listingId, listingId), sql`${reviews.statusModeracao} != 'oculta'`));

  const total = agg?.total ?? 0;
  const media = agg?.media ?? '0';
  const mediaNum = Number(media);

  const config = await getAutoBlockConfig();
  let autoBlocked = false;

  if (config.ativo && total >= config.minimoAvaliacoes && mediaNum < config.notaMinima) {
    await db
      .update(listings)
      .set({
        notaMedia: media,
        totalAvaliacoes: total,
        status: 'bloqueado',
        motivoStatus: `Bloqueio automático: média ${mediaNum.toFixed(1)} abaixo de ${config.notaMinima} (${total} avaliações)`,
        atualizadoEm: new Date(),
      })
      .where(eq(listings.id, listingId));
    autoBlocked = true;
  } else {
    await db
      .update(listings)
      .set({
        notaMedia: media,
        totalAvaliacoes: total,
        atualizadoEm: new Date(),
      })
      .where(eq(listings.id, listingId));
  }

  return { notaMedia: mediaNum, totalAvaliacoes: total, autoBlocked };
}

function serializeReview(r: typeof reviews.$inferSelect, listingNome?: string, listingTipo?: string) {
  return {
    id: r.id,
    pedidoId: r.requestId ?? undefined,
    alvoId: r.listingId,
    alvoTipo: listingTipo === 'empresa' ? 'empresa' : 'profissional',
    alvoNome: listingNome,
    clienteId: r.clienteId,
    clienteNome: r.clienteNome,
    nota: r.nota,
    notaValor: r.notaValor ?? r.nota,
    notaQualidade: r.notaQualidade ?? r.nota,
    notaPontualidade: r.notaPontualidade ?? r.nota,
    servicoRealizado: r.servicoRealizado ?? 'Serviço contratado',
    comentario: r.comentario ?? '',
    ehQueixa: r.ehQueixa,
    statusModeracao: r.statusModeracao,
    criadoEm: r.criadoEm.toISOString(),
  };
}

// ===== GET /api/reviews (público — lista avaliações visíveis) =====
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = req.query.listingId !== undefined
      ? assertUuid(typeof req.query.listingId === 'string' ? req.query.listingId : undefined, 'Anúncio')
      : undefined;
    const limit = Math.min(Number(req.query.limit ?? 100) || 100, 200);

    const conds = [sql`${reviews.statusModeracao} != 'oculta'`];
    if (listingId) conds.push(eq(reviews.listingId, listingId));

    const rows = await db
      .select({
        review: reviews,
        listingNome: listings.nome,
        listingTipo: listings.tipo,
      })
      .from(reviews)
      .leftJoin(listings, eq(reviews.listingId, listings.id))
      .where(and(...conds))
      .orderBy(desc(reviews.criadoEm))
      .limit(limit);

    return res.json({
      reviews: rows.map((row) => serializeReview(row.review, row.listingNome ?? undefined, row.listingTipo ?? undefined)),
    });
  }),
);

// ===== GET /api/reviews/listing/:listingId (público — resumo + avaliações de um profissional/empresa) =====
router.get(
  '/listing/:listingId',
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.listingId, 'Anúncio');
    const rows = await db
      .select({
        review: reviews,
        listingNome: listings.nome,
        listingTipo: listings.tipo,
      })
      .from(reviews)
      .leftJoin(listings, eq(reviews.listingId, listings.id))
      .where(and(eq(reviews.listingId, listingId), sql`${reviews.statusModeracao} != 'oculta'`))
      .orderBy(desc(reviews.criadoEm))
      .limit(100);

    const total = rows.length;
    const avg = (vals: number[]) => (vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : 0);
    const distribuicao: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const row of rows) {
      const n = Math.min(5, Math.max(1, row.review.nota));
      distribuicao[n] = (distribuicao[n] ?? 0) + 1;
    }

    return res.json({
      resumo: {
        totalAvaliacoes: total,
        notaMedia: avg(rows.map((r) => r.review.nota)),
        mediaValor: avg(rows.map((r) => r.review.notaValor ?? r.review.nota)),
        mediaQualidade: avg(rows.map((r) => r.review.notaQualidade ?? r.review.nota)),
        mediaPontualidade: avg(rows.map((r) => r.review.notaPontualidade ?? r.review.nota)),
        distribuicao,
      },
      reviews: rows.map((row) => serializeReview(row.review, row.listingNome ?? undefined, row.listingTipo ?? undefined)),
    });
  }),
);

// ===== POST /api/reviews (cliente autenticado) =====
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const data = createReviewSchema.parse(req.body);
    const user = req.user!;

    // Verificar se profissional/empresa existe
    const [listing] = await db.select().from(listings).where(eq(listings.id, data.listingId)).limit(1);
    if (!listing) throw new HttpError(404, 'listing_not_found', 'Profissional não encontrado');
    if (listing.userId === user.id) {
      throw new HttpError(400, 'self_review_forbidden', 'Você não pode avaliar o próprio perfil');
    }

    // Impedir avaliação duplicada no mesmo pedido
    if (data.requestId) {
      const [existing] = await db
        .select({ id: reviews.id })
        .from(reviews)
        .where(and(eq(reviews.requestId, data.requestId), eq(reviews.listingId, data.listingId)))
        .limit(1);
      if (existing) {
        throw new HttpError(409, 'already_reviewed', 'Este serviço já foi avaliado anteriormente');
      }
    }

    const ehQueixa = Boolean(data.ehQueixa || data.nota <= 2);
    const statusModeracao = ehQueixa ? 'queixa_pendente' : 'publicada';

    const [created] = await db
      .insert(reviews)
      .values({
        requestId: data.requestId ?? null,
        targetType: data.targetType,
        listingId: data.listingId,
        clienteId: user.id,
        clienteNome: user.nome,
        nota: data.nota,
        notaValor: data.notaValor ?? data.nota,
        notaQualidade: data.notaQualidade ?? data.nota,
        notaPontualidade: data.notaPontualidade ?? data.nota,
        servicoRealizado: data.servicoRealizado || 'Serviço contratado',
        comentario: data.comentario,
        ehQueixa,
        statusModeracao,
      })
      .returning();

    const stats = await recalculateListingRating(data.listingId);

    return res.status(201).json({
      review: serializeReview(created, listing.nome, listing.tipo),
      stats,
    });
  }),
);

// ===== ADMIN: GET /api/reviews/admin/all =====
router.get(
  '/admin/all',
  requireRole('admin'),
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await db
      .select({
        review: reviews,
        listingNome: listings.nome,
        listingTipo: listings.tipo,
        listingStatus: listings.status,
        listingNotaMedia: listings.notaMedia,
        listingTotalAvaliacoes: listings.totalAvaliacoes,
      })
      .from(reviews)
      .leftJoin(listings, eq(reviews.listingId, listings.id))
      .orderBy(desc(reviews.criadoEm))
      .limit(200);

    const config = await getAutoBlockConfig();

    return res.json({
      configBloqueioAutomatico: config,
      reviews: rows.map((row) => ({
        ...serializeReview(row.review, row.listingNome ?? undefined, row.listingTipo ?? undefined),
        listingStatus: row.listingStatus ?? 'ativo',
        listingNotaMedia: Number(row.listingNotaMedia ?? 0),
        listingTotalAvaliacoes: row.listingTotalAvaliacoes ?? 0,
      })),
    });
  }),
);

// ===== ADMIN: PATCH /api/reviews/admin/config (ativar/desativar bloqueio automático) =====
router.patch(
  '/admin/config',
  requireRole('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const body = autoBlockConfigSchema.parse(req.body);
    const current = await getAutoBlockConfig();
    const next = {
      ativo: body.ativo,
      notaMinima: body.notaMinima ?? current.notaMinima,
      minimoAvaliacoes: body.minimoAvaliacoes ?? current.minimoAvaliacoes,
    };

    await db
      .insert(settings)
      .values({
        key: AUTO_BLOCK_SETTING_KEY,
        value: next,
        descricao: 'Bloqueio automático de profissionais com média baixa de avaliações',
        atualizadoEm: new Date(),
        atualizadoPor: req.user!.id,
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: next, atualizadoEm: new Date(), atualizadoPor: req.user!.id },
      });

    await db.insert(auditLogs).values({
      tipo: 'configuracao',
      acao: 'config_bloqueio_avaliacoes',
      usuarioId: req.user!.id,
      usuarioNome: req.user!.nome,
      detalhes: next,
      ip: req.ip,
    });

    return res.json({ configBloqueioAutomatico: next });
  }),
);

// ===== ADMIN: PATCH /api/reviews/admin/:id (moderar avaliação) =====
router.patch(
  '/admin/:id',
  requireRole('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const id = assertUuid(req.params.id, 'Avaliação');
    const { statusModeracao } = moderateReviewSchema.parse(req.body);

    const [updated] = await db
      .update(reviews)
      .set({ statusModeracao })
      .where(eq(reviews.id, id))
      .returning();

    if (!updated) throw new HttpError(404, 'review_not_found', 'Avaliação não encontrada');

    const stats = await recalculateListingRating(updated.listingId);

    return res.json({
      review: serializeReview(updated),
      stats,
    });
  }),
);

export default router;
