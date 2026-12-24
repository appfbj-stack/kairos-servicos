/**
 * Rotas de listings (anúncios — profissionais autônomos + empresas):
 *   GET    /listings                    (público, com filtros)
 *   GET    /listings/mine               (do usuário logado)
 *   GET    /listings/:id                (público)
 *   POST   /listings                    (criar — requer auth)
 *   PATCH  /listings/:id                (próprio ou admin)
 *   DELETE /listings/:id                (próprio ou admin)
 *   POST   /listings/:id/imagem         (upload — próprio)
 *   DELETE /listings/:id/imagem         (próprio)
 *   POST   /listings/:id/clicks         (registrar clique WhatsApp/telefone)
 */

import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { eq, and, sql, or, ilike, desc, asc, getTableColumns, type SQL } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { listings, cities, neighborhoods, type Listing } from '../db/schema.ts';
import { asyncHandler, assertUuid, HttpError } from '../middleware/error.ts';
import { requireAuth } from '../middleware/auth.ts';
import {
  createListingSchema,
  updateListingSchema,
  searchListingsSchema,
  isValidImageBuffer,
} from '../lib/validators.ts';
import { uploadFile, deleteFile, FOLDERS } from '../services/storage.ts';
import { logger } from '../lib/logger.ts';

const router = Router();

// ===== Upload config =====
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const ok = /^image\/(jpeg|jpg|png|webp|gif)$/.test(file.mimetype);
    if (!ok) return cb(new HttpError(400, 'invalid_type', 'Apenas imagens (jpg/png/webp/gif)'));
    cb(null, true);
  },
});

// ===== GET /listings (público com filtros) =====
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const f = searchListingsSchema.parse(req.query);
    const filters: SQL[] = [];

    // Por padrão só mostra ativos (apenas admin pode consultar pendentes/bloqueados).
    // Para empresas/lojas, só exibe se anúncio estiver ativo e dentro da validade paga.
    if (f.status && req.user?.role === 'admin') {
      filters.push(eq(listings.status, f.status));
    } else {
      filters.push(eq(listings.status, 'ativo'));
      filters.push(
        or(
          eq(listings.tipo, 'profissional'),
          and(
            eq(listings.tipo, 'empresa'),
            eq(listings.anuncioAtivo, true),
            or(sql`${listings.anuncioExpiraEm} IS NULL`, sql`${listings.anuncioExpiraEm} > now()`),
          ),
        )!,
      );
    }

    if (f.tipo) filters.push(eq(listings.tipo, f.tipo));
    if (f.cityId) {
      filters.push(
        or(
          eq(listings.cityId, f.cityId),
          and(
            eq(listings.tipo, 'profissional'),
            eq(listings.atendeCidadesVizinhas, true),
          ),
        )!,
      );
    }
    if (f.neighborhoodId) filters.push(eq(listings.neighborhoodId, f.neighborhoodId));
    if (f.categoryId) filters.push(eq(listings.categoryId, f.categoryId));

    if (f.q) {
      const q = `%${f.q}%`;
      filters.push(or(
        ilike(listings.nome, q),
        ilike(listings.descricao, q),
      )!);
    }

    // Ordenação: cidade local primeiro (quando filtrada), patrocinadas primeiro, nota média, mais recentes
    const baseQuery = db
      .select({
        ...getTableColumns(listings),
        cityNome: cities.nome,
        neighborhoodNome: neighborhoods.nome,
      })
      .from(listings)
      .leftJoin(cities, eq(listings.cityId, cities.id))
      .leftJoin(neighborhoods, eq(listings.neighborhoodId, neighborhoods.id))
      .where(and(...filters));

    const rows = await (f.cityId
      ? baseQuery.orderBy(
          sql`CASE WHEN ${listings.cityId} = ${f.cityId} THEN 0 ELSE 1 END`,
          desc(listings.anuncioAtivo),
          desc(listings.notaMedia),
          desc(listings.totalAvaliacoes),
          desc(listings.criadoEm),
        )
      : baseQuery.orderBy(
          desc(listings.anuncioAtivo),
          desc(listings.notaMedia),
          desc(listings.totalAvaliacoes),
          desc(listings.criadoEm),
        )
    )
      .limit(f.limit)
      .offset(f.offset);

    return res.json({
      listings: rows,
      pagination: { limit: f.limit, offset: f.offset, count: rows.length },
    });
  }),
);

// ===== GET /listings/mine =====
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await db
      .select()
      .from(listings)
      .where(eq(listings.userId, req.user!.id))
      .orderBy(desc(listings.criadoEm));
    return res.json({ listings: rows });
  }),
);

// ===== GET /listings/:id =====
router.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.id, 'Anúncio');
    const [row] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
    if (!row) throw new HttpError(404, 'not_found', 'Anúncio não encontrado');

    const isOwnerOrAdmin = req.user?.id === row.userId || req.user?.role === 'admin';
    const isExpiredBusiness =
      row.tipo === 'empresa' &&
      (!row.anuncioAtivo || (row.anuncioExpiraEm !== null && new Date(row.anuncioExpiraEm).getTime() <= Date.now()));

    if (!isOwnerOrAdmin && (row.status !== 'ativo' || isExpiredBusiness)) {
      throw new HttpError(404, 'not_found', 'Anúncio não encontrado');
    }

    // Incrementa visualização (fire-and-forget)
    db.update(listings)
      .set({ visualizacoes: sql`${listings.visualizacoes} + 1` })
      .where(eq(listings.id, row.id))
      .catch((err) => logger.warn({ err }, 'falha ao incrementar visualização'));

    return res.json({ listing: row });
  }),
);

// ===== POST /listings =====
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    if (!['profissional', 'empresa'].includes(req.user!.role)) {
      throw new HttpError(403, 'forbidden', 'Apenas profissional ou empresa pode criar anúncio');
    }

    const data = createListingSchema.parse(req.body);

    // Profissional recebe 5 créditos grátis ao criar listing.
    // Após acabar os 5 créditos, escolhe um dos 3 planos mensais via Cakto.
    const isProfissional = req.user!.role === 'profissional';
    const creditos = isProfissional ? 5 : 0;
    const creditosExpiraEm = isProfissional
      ? new Date(Date.now() + 180 * 24 * 60 * 60 * 1000) // 6 meses
      : null;

    const { latitude, longitude, ...rest } = data;
    const [created] = await db.insert(listings).values({
      ...rest,
      latitude: latitude !== undefined ? latitude.toString() : undefined,
      longitude: longitude !== undefined ? longitude.toString() : undefined,
      userId: req.user!.id,
      tipo: req.user!.role as 'profissional' | 'empresa',
      status: 'pendente', // admin aprova
      creditos,
      creditosExpiraEm,
      planoAtual: isProfissional ? 'gratuito_6_meses' : null,
      planoStatus: isProfissional ? 'ativo' : null,
    }).returning();

    return res.status(201).json({ listing: created });
  }),
);

// ===== PATCH /listings/:id =====
router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.id, 'Anúncio');
    const data = updateListingSchema.parse(req.body);

    const [existing] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found', 'Anúncio não encontrado');

    if (existing.userId !== req.user!.id && req.user!.role !== 'admin') {
      throw new HttpError(403, 'forbidden', 'Você só pode editar seu próprio anúncio');
    }

    const { latitude, longitude, ...rest } = data;
    const [updated] = await db.update(listings)
      .set({
        ...rest,
        ...(latitude !== undefined ? { latitude: latitude.toString() } : {}),
        ...(longitude !== undefined ? { longitude: longitude.toString() } : {}),
        atualizadoEm: new Date(),
      })
      .where(eq(listings.id, existing.id))
      .returning();

    return res.json({ listing: updated });
  }),
);

// ===== DELETE /listings/:id =====
router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.id, 'Anúncio');
    const [existing] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found', 'Anúncio não encontrado');

    if (existing.userId !== req.user!.id && req.user!.role !== 'admin') {
      throw new HttpError(403, 'forbidden', 'Você só pode deletar seu próprio anúncio');
    }

    // Deleta imagem do MinIO (se houver)
    if (existing.imagemUrl) {
      deleteFile(existing.imagemUrl).catch((err) =>
        logger.warn({ err, listingId: existing.id }, 'falha ao deletar imagem'));
    }

    await db.delete(listings).where(eq(listings.id, existing.id));
    return res.json({ ok: true });
  }),
);

// ===== POST /listings/:id/imagem (upload) =====
router.post(
  '/:id/imagem',
  requireAuth,
  upload.single('imagem'),
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.id, 'Anúncio');
    if (!req.file) throw new HttpError(400, 'no_file', 'Arquivo não enviado');
    if (!isValidImageBuffer(req.file.buffer, req.file.mimetype)) {
      throw new HttpError(400, 'invalid_image_content', 'Arquivo de imagem inválido ou corrompido');
    }

    const [existing] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found', 'Anúncio não encontrado');

    if (existing.userId !== req.user!.id && req.user!.role !== 'admin') {
      throw new HttpError(403, 'forbidden');
    }

    // Deletar imagem antiga antes de subir a nova
    if (existing.imagemUrl) {
      deleteFile(existing.imagemUrl).catch(() => undefined);
    }

    const url = await uploadFile({
      folder: FOLDERS.listings,
      contentType: req.file.mimetype,
      buffer: req.file.buffer,
      originalName: req.file.originalname,
    });

    const [updated] = await db.update(listings)
      .set({ imagemUrl: url, atualizadoEm: new Date() })
      .where(eq(listings.id, existing.id))
      .returning();

    return res.json({ listing: updated, imagemUrl: url });
  }),
);

// ===== DELETE /listings/:id/imagem =====
router.delete(
  '/:id/imagem',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.id, 'Anúncio');
    const [existing] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
    if (!existing) throw new HttpError(404, 'not_found');
    if (existing.userId !== req.user!.id && req.user!.role !== 'admin') {
      throw new HttpError(403, 'forbidden');
    }

    if (existing.imagemUrl) {
      await deleteFile(existing.imagemUrl).catch(() => undefined);
    }

    const [updated] = await db.update(listings)
      .set({ imagemUrl: null, atualizadoEm: new Date() })
      .where(eq(listings.id, existing.id))
      .returning();

    return res.json({ listing: updated });
  }),
);

// ===== POST /listings/:id/click (tracking de clique WhatsApp/telefone) =====
router.post(
  '/:id/click',
  asyncHandler(async (req: Request, res: Response) => {
    const listingId = assertUuid(req.params.id, 'Anúncio');
    const tipo = (req.body?.tipo as string) ?? 'whatsapp';
    if (!['whatsapp', 'telefone'].includes(tipo)) {
      throw new HttpError(400, 'invalid_tipo', 'tipo deve ser whatsapp ou telefone');
    }

    if (tipo === 'whatsapp') {
      await db.update(listings)
        .set({ cliquesWhatsapp: sql`${listings.cliquesWhatsapp} + 1` })
        .where(eq(listings.id, listingId));
    } else {
      await db.update(listings)
        .set({ cliquesTelefone: sql`${listings.cliquesTelefone} + 1` })
        .where(eq(listings.id, listingId));
    }

    return res.json({ ok: true });
  }),
);

export default router;
