/**
 * Schemas Zod compartilhados entre rotas.
 * Centralizar aqui evita drift entre front e back.
 */

import { z } from 'zod';

export const userRoleSchema = z.enum(['cliente', 'profissional', 'empresa', 'admin']);
export const publicRegisterRoleSchema = z.enum(['cliente', 'profissional', 'empresa']);

export const uuidSchema = z.string().uuid('ID inválido');

export function isValidImageBuffer(buffer: Buffer, mimetype: string): boolean {
  if (!buffer || buffer.length < 12) return false;
  const mime = mimetype.toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mime === 'image/gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mime === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }
  return false;
}

export const registerSchema = z.object({
  nome: z.string().min(2).max(200),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8).max(100),
  telefone: z.string().min(8).max(20).optional(),
  role: publicRegisterRoleSchema.default('cliente'),
  cityId: z.string().uuid().optional(),
  neighborhoodId: z.string().uuid().optional(),
  bairroTexto: z.string().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const updateUserSchema = z.object({
  nome: z.string().min(2).max(200).optional(),
  telefone: z.string().min(8).max(20).optional(),
  cityId: z.string().uuid().optional(),
  neighborhoodId: z.string().uuid().optional(),
  bairroTexto: z.string().max(120).optional(),
  avatarUrl: z.string().url().optional(),
});

// ===== Cities / Categories / Listings =====

export const cityEstadoSchema = z.string().regex(/^[A-Z]{2}$/, 'Use sigla UF (ex: SP)');

export const listingTypeSchema = z.enum(['profissional', 'empresa']);

export const listingStatusSchema = z.enum(['pendente', 'ativo', 'bloqueado']);

export const createCitySchema = z.object({
  nome: z.string().min(2).max(120),
  estado: cityEstadoSchema,
  cidadePrincipal: z.boolean().default(false),
});

export const createNeighborhoodSchema = z.object({
  cityId: z.string().uuid(),
  nome: z.string().min(2).max(120),
  principal: z.boolean().default(false),
});

export const createCategorySchema = z.object({
  nome: z.string().min(2).max(120),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/, 'Use kebab-case'),
  icone: z.string().min(2).max(80),
  descricao: z.string().min(2).max(500),
  popular: z.boolean().default(false),
  servicosPadrao: z.array(z.string()).default([]),
});

export const createListingSchema = z.object({
  tipo: listingTypeSchema,
  categoryId: z.string().uuid(),
  nome: z.string().min(2).max(200),
  descricao: z.string().max(2000).optional(),
  whatsapp: z.string().min(8).max(20),
  telefone: z.string().min(8).max(20).optional(),
  emailPublico: z.string().email().optional(),
  cityId: z.string().uuid(),
  neighborhoodId: z.string().uuid().optional(),
  bairroTexto: z.string().max(120).optional(),
  atendeTodaCidade: z.boolean().optional(),
  atendeCidadesVizinhas: z.boolean().optional(),
  endereco: z.string().max(300).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  site: z.string().url().optional(),
  instagram: z.string().max(80).optional(),
  servicos: z.array(z.string()).default([]),
});

export const updateListingSchema = createListingSchema.omit({ tipo: true }).partial();

export const searchListingsSchema = z.object({
  tipo: listingTypeSchema.optional(),
  cityId: z.string().uuid().optional(),
  neighborhoodId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  q: z.string().max(120).optional(),         // busca textual simples
  status: listingStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateCityInput = z.infer<typeof createCitySchema>;
export type CreateNeighborhoodInput = z.infer<typeof createNeighborhoodSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;
export type SearchListingsInput = z.infer<typeof searchListingsSchema>;

// ===== Requests (pedidos) + Proposals (captações) =====

export const requestStatusSchema = z.enum([
  'aberto',
  'recebido',
  'em_negociacao',
  'agendado',
  'concluido',
  'cancelado',
]);

export const urgenciaSchema = z.enum(['baixa', 'normal', 'alta', 'urgente']);

export const horarioPrefSchema = z.enum(['manha', 'tarde', 'noite', 'qualquer']);

export const createRequestSchema = z.object({
  categoryId: z.string().uuid(),
  servico: z.string().min(2).max(200),
  descricao: z.string().min(2).max(2000),
  cityId: z.string().uuid(),
  neighborhoodId: z.string().uuid().optional(),
  dataDesejada: z.string().datetime().optional(), // ISO 8601
  urgencia: urgenciaSchema.default('normal'),
  horarioPreferencia: horarioPrefSchema.default('qualquer'),
  clienteNome: z.string().min(2).max(200).optional(), // se não tiver user, anônimo
  clienteWhatsapp: z.string().min(8).max(20),
});

export const updateRequestStatusSchema = z.object({
  status: requestStatusSchema,
});

export const createProposalSchema = z.object({
  requestId: z.string().uuid(),
  valorEstimado: z.number().min(0).optional(),
  prazoEstimado: z.string().min(2).max(120).optional(),
  mensagem: z.string().max(1000).optional(),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type CreateProposalInput = z.infer<typeof createProposalSchema>;

// ===== PIX =====

export const pixTxTypeSchema = z.enum(['recarga_creditos', 'mensalidade_lojista']);

export const createPixRechargeSchema = z.object({
  tipo: pixTxTypeSchema.default('recarga_creditos'),
});

export type CreatePixRechargeInput = z.infer<typeof createPixRechargeSchema>;

// ===== Admin =====

export const adminUpdateListingStatusSchema = z.object({
  status: z.enum(['pendente', 'ativo', 'bloqueado']),
  motivo: z.string().max(500).optional(),
});

export const adminUpdateUserStatusSchema = z.object({
  ativo: z.boolean(),
});

export type AdminUpdateListingStatusInput = z.infer<typeof adminUpdateListingStatusSchema>;

// ===== Admin: lojas (propaganda) =====

export const adminLojaSchema = z.object({
  nome: z.string().min(2).max(200),
  categoryId: z.string().uuid(),
  cityId: z.string().uuid(),
  neighborhoodId: z.string().uuid().optional(),
  bairroTexto: z.string().max(120).optional(),
  whatsapp: z.string().min(8).max(20),
  telefone: z.string().min(8).max(20).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  emailPublico: z.string().trim().toLowerCase().email().max(200).optional(),
  endereco: z.string().max(300).optional(),
  descricao: z.string().max(2000).optional(),
  site: z.string().url().max(300).optional(),
  instagram: z.string().max(80).optional(),
  servicos: z.array(z.string()).default([]),
  status: z.enum(['pendente', 'ativo', 'bloqueado']).default('ativo'),
});

export const adminLojaUpdateSchema = adminLojaSchema.omit({ email: true }).partial();

export const adminAnuncioSchema = z.object({
  ativo: z.boolean(),
  /** meses de propaganda; ausente = sem vencimento */
  meses: z.number().int().min(1).max(24).optional(),
});

export type AdminLojaInput = z.infer<typeof adminLojaSchema>;
export type AdminLojaUpdateInput = z.infer<typeof adminLojaUpdateSchema>;
export type AdminAnuncioInput = z.infer<typeof adminAnuncioSchema>;

// ===== Settings =====

export const settingsKeys = [
  'monetization_enabled',
  'lojista_price_monthly',
  'lojista_free_months',
  'profissional_free_credits',
  'profissional_free_credits_validity_days',
  'credit_pack_qty',
  'credit_pack_price',
  'credit_pack_validity_days',
  'pix_key',
  'pix_key_type',
  'promo_text',
  'promo_active',
] as const;

export type SettingsKey = typeof settingsKeys[number];

export const updateSettingSchema = z.object({
  key: z.string().min(1).max(80),
  value: z.unknown(),
});

export type UpdateSettingInput = z.infer<typeof updateSettingSchema>;
