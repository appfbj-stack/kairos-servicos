/**
 * Seed inicial do banco:
 *   - Cria usuário admin (ADMIN_EMAIL/ADMIN_PASSWORD do .env)
 *   - Insere Sorocaba/SP como cidade principal + 30 bairros
 *   - Insere 12 categorias padrão de serviço
 *   - Popula tabela settings com defaults de monetização
 *
 * Idempotente — pode rodar várias vezes sem duplicar.
 *   npm run db:seed
 */

import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db, pool } from './client.ts';
import {
  cities,
  neighborhoods,
  serviceCategories,
  users,
  settings,
} from './schema.ts';
import { REGIONAL_CITIES } from './regionalBootstrap.ts';

const BAIRROS_SOROCABA = [
  'Centro', 'Campolim', 'Wanel Ville', 'Éden', 'Zona Industrial',
  'Além Linha', 'Além Ponte', 'Alto da Boa Vista', 'Aparecidinha', 'Árvore Grande',
  'Bairro dos Morros', 'Barcelona', 'Brigadeiro Tobias', 'Cajuru do Sul', 'Central Parque',
  'Cerrado', 'Cidade Jardim', 'Ipanema Ville', 'Ipiranga', 'Itavuvu',
  'Jardim Abaeté', 'Jardim Aeroporto', 'Jardim América', 'Jardim Ana Maria', 'Jardim Bandeirantes',
  'Jardim Bela Vista', 'Jardim Botânico', 'Jardim Brasilândia', 'Jardim Califórnia', 'Jardim das Flores',
  'Jardim do Paço', 'Jardim dos Estados', 'Jardim Emília', 'Jardim Europa', 'Jardim Faculdade',
  'Jardim Gonçalves', 'Jardim Guadalajara', 'Jardim Guanabara', 'Jardim Iguatemi', 'Jardim Ipanema',
  'Jardim Itália', 'Jardim Leocádia', 'Jardim Luciana', 'Jardim Maria Antônia Prado', 'Jardim Maria do Carmo',
  'Jardim Maria Eugênia', 'Jardim Nova Esperança', 'Jardim Novo Horizonte', 'Jardim Pagliato', 'Jardim Paulista',
  'Jardim Paulistano', 'Jardim Piazza di Roma', 'Jardim Piratininga', 'Jardim Planalto', 'Jardim Portal da Colina',
  'Jardim Prestes de Barros', 'Jardim Refúgio', 'Jardim Residencial Tivoli Park', 'Jardim Saira', 'Jardim Santa Bárbara',
  'Jardim Santa Catarina', 'Jardim Santa Cecília', 'Jardim Santa Marina', 'Jardim São Camilo', 'Jardim São Conrado',
  'Jardim São Guilherme', 'Jardim São Paulo', 'Jardim Simus', 'Jardim Tatiana', 'Jardim Vera Cruz',
  'Jardim Vergueiro', 'Jardim Zulmira', 'Lago Azul', 'Laranjeiras', 'Mangal',
  'Mineirão', 'Parada do Alto', 'Parque Campolim', 'Parque das Laranjeiras', 'Parque das Paineiras',
  'Parque Esmeralda', 'Parque Manchester', 'Parque Ouro Fino', 'Parque São Bento', 'Parque Três Meninos',
  'Parque Vitória Régia', 'Pinheiros', 'Retiro São João', 'Santa Rosália', 'Trujillo',
  'Vila Adélia', 'Vila Angélica', 'Vila Assis', 'Vila Barão', 'Vila Carol',
  'Vila Carvalho', 'Vila dos Ingleses', 'Vila Fiori', 'Vila Formosa', 'Vila Gabriel',
  'Vila Haro', 'Vila Helena', 'Vila Hortência', 'Vila Independência', 'Vila Jardini',
  'Vila João Romão', 'Vila Leão', 'Vila Lucy', 'Vila Mineirão', 'Vila Nova Sorocaba',
  'Vila Progresso', 'Vila Rica', 'Vila Sabiá', 'Vila Santa Rita', 'Vila Santana',
  'Vila Trujillo', 'Vila Yolanda', 'Vila Zacarias',
];

const CATEGORIAS_PADRAO = [
  { nome: 'Eletricista', icone: 'Zap', descricao: 'Instalações elétricas, reparos e manutenção.' },
  { nome: 'Encanador', icone: 'Wrench', descricao: 'Reparos hidráulicos, vazamentos e instalações.' },
  { nome: 'Diarista', icone: 'Sparkles', descricao: 'Limpeza residencial e comercial.' },
  { nome: 'Pedreiro', icone: 'HardHat', descricao: 'Construção, reforma e acabamento.' },
  { nome: 'Pintor', icone: 'Paintbrush', descricao: 'Pintura residencial e comercial.' },
  { nome: 'Marceneiro', icone: 'Hammer', descricao: 'Móveis sob medida, reparos e montagem.' },
  { nome: 'Mecânico', icone: 'Wrench', descricao: 'Mecânica automotiva geral.' },
  { nome: 'Eletricista Automotivo', icone: 'Car', descricao: 'Elétrica de veículos.' },
  { nome: 'Costureira', icone: 'Scissors', descricao: 'Ajustes, consertos e confecção.' },
  { nome: 'Manicure e Pedicure', icone: 'Hand', descricao: 'Cuidados com unhas.' },
  { nome: 'Cabeleireira', icone: 'Scissors', descricao: 'Corte, coloração e tratamentos.' },
  { nome: 'Borracharia', icone: 'Circle', descricao: 'Pneus, alinhamento e balanceamento.' },
  {
    nome: 'Motorista Particular (Cat. A, B e D)',
    icone: 'Car',
    descricao: 'Motorista particular habilitado nas categorias A, B e D para viagens, traslados, vans e transporte agendado.',
    servicosPadrao: [
      'Motorista Particular Cat. B',
      'Motorista Cat. D (Van e Micro-ônibus)',
      'Viagens e Traslados Aeroporto',
      'Motorista Executivo / Diária',
      'Apoio para Compras e Consultas',
    ],
  },
  {
    nome: 'Motoboy e Entregas',
    icone: 'Bike',
    descricao: 'Entregas rápidas de moto, coleta de documentos, delivery para comércios e encomendas urgentes.',
    servicosPadrao: [
      'Entregas Rápidas na Cidade',
      'Coleta e Entrega de Documentos',
      'Delivery para Lojas e Comércios',
      'Entregas Urgentes / Express',
      'Serviços de Banco e Cartório',
    ],
  },
  {
    nome: 'Técnico de Refrigeração',
    icone: 'Wind',
    descricao: 'Instalação e manutenção de ar-condicionado, conserto de geladeiras, freezers, balcões refrigerados e recarga de gás.',
    servicosPadrao: [
      'Instalação de Ar-Condicionado Split',
      'Limpeza e Higienização de Ar-Condicionado',
      'Recarga de Gás Refrigerante',
      'Conserto de Geladeira e Freezer',
      'Manutenção de Refrigeração Comercial',
    ],
  },
  { nome: 'Pet Shop', icone: 'PawPrint', descricao: 'Banho, tosa, rações e acessórios para pets.' },
  { nome: 'Loja de Celular e Assistência', icone: 'Smartphone', descricao: 'Venda de celulares, capinhas, películas e conserto.' },
  { nome: 'Restaurante e Lanchonete', icone: 'UtensilsCrossed', descricao: 'Refeições, lanches, delivery e marmitex.' },
  { nome: 'Farmácia e Saúde', icone: 'HeartPulse', descricao: 'Medicamentos, perfumaria e cuidados com a saúde.' },
  { nome: 'Materiais de Construção', icone: 'Hammer', descricao: 'Ferragens, tintas, elétrica, hidráulica e materiais.' },
  { nome: 'Auto Peças e Acessórios', icone: 'Car', descricao: 'Peças automotivas, baterias e acessórios.' },
  { nome: 'Supermercado e Empório', icone: 'ShoppingBag', descricao: 'Mercado de bairro, hortifruti e conveniência.' },
  { nome: 'Moda e Roupas', icone: 'Shirt', descricao: 'Vestuário, calçados e acessórios locais.' },
  { nome: 'Comércio em Geral', icone: 'Store', descricao: 'Lojas, serviços comerciais e estabelecimentos do bairro.' },
];

const DEFAULT_SETTINGS: Array<{ key: string; value: unknown; descricao: string }> = [
  { key: 'monetization_enabled', value: false, descricao: 'Liga/desliga cobrança (false = MVP grátis)' },
  { key: 'lojista_price_monthly', value: 50, descricao: 'Mensalidade lojista em R$ (propaganda)' },
  { key: 'lojista_free_months', value: 6, descricao: 'Meses grátis iniciais do lojista' },
  { key: 'profissional_free_credits', value: 5, descricao: 'Créditos grátis ao cadastrar profissional' },
  { key: 'profissional_free_credits_validity_days', value: 180, descricao: 'Validade dos créditos grátis (dias)' },
  { key: 'credit_pack_qty', value: 10, descricao: 'Quantidade de créditos por pacote pago' },
  { key: 'credit_pack_price', value: 49.90, descricao: 'Preço do pacote de créditos em R$' },
  { key: 'credit_pack_validity_days', value: 90, descricao: 'Validade dos créditos comprados (dias)' },
  { key: 'pix_key', value: process.env.PIX_KEY ?? '', descricao: 'Chave PIX (opcional — cobrança principal via Cakto)' },
  { key: 'pix_key_type', value: process.env.PIX_KEY_TYPE ?? 'cpf', descricao: 'Tipo da chave PIX' },
  { key: 'promo_text', value: '', descricao: 'Texto do banner de promoção' },
  { key: 'promo_active', value: false, descricao: 'Liga/desliga banner de promoção' },
];

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  // eslint-disable-next-line no-console
  console.log('[seed] iniciando seed do Kairós Serviços…');

  // ---------- Admin ----------
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@kairos.com';
  const existingAdmin = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);

  if (existingAdmin.length === 0) {
    const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin123';
    const hash = await bcrypt.hash(adminPassword, 10);
    await db.insert(users).values({
      nome: process.env.ADMIN_NAME ?? 'Administrador',
      email: adminEmail,
      passwordHash: hash,
      role: 'admin',
    });
    // eslint-disable-next-line no-console
    console.log(`[seed] ✓ admin criado: ${adminEmail} / ${adminPassword} (TROQUE A SENHA!)`);
  } else {
    // eslint-disable-next-line no-console
    console.log('[seed] · admin já existe, pulando');
  }

  // ---------- Cidades (Sorocaba + região) ----------
  let sorocabaId = '';
  for (const rc of REGIONAL_CITIES) {
    const existing = await db.select().from(cities).where(eq(cities.slug, rc.slug)).limit(1);
    if (existing.length === 0) {
      const [inserted] = await db.insert(cities).values({
        nome: rc.nome,
        estado: rc.estado,
        slug: rc.slug,
        cidadePrincipal: rc.cidadePrincipal,
        ativo: true,
      }).returning();
      if (rc.cidadePrincipal) sorocabaId = inserted!.id;
      // eslint-disable-next-line no-console
      console.log(`[seed] ✓ cidade ${rc.nome}/${rc.estado} criada`);
    } else {
      if (rc.cidadePrincipal) sorocabaId = existing[0]!.id;
    }
  }
  // eslint-disable-next-line no-console
  console.log(`[seed] ✓ ${REGIONAL_CITIES.length} cidades da região processadas`);

  // ---------- Bairros ----------
  const existingBairros = await db.select().from(neighborhoods).where(eq(neighborhoods.cityId, sorocabaId));
  const existingNames = new Set(existingBairros.map((b) => b.nome.toLowerCase()));
  const missingBairros = BAIRROS_SOROCABA.filter((nome) => !existingNames.has(nome.toLowerCase()));
  if (missingBairros.length > 0) {
    await db.insert(neighborhoods).values(
      missingBairros.map((nome, i) => ({
        cityId: sorocabaId,
        nome,
        principal: existingBairros.length === 0 && i < 5,
      })),
    );
    // eslint-disable-next-line no-console
    console.log(`[seed] ✓ ${missingBairros.length} novos bairros de Sorocaba e região inseridos`);
  } else {
    // eslint-disable-next-line no-console
    console.log(`[seed] · ${existingBairros.length} bairros já existem, pulando`);
  }

  // ---------- Categorias ----------
  for (const cat of CATEGORIAS_PADRAO) {
    const slug = slugify(cat.nome);
    const exists = await db.select().from(serviceCategories).where(eq(serviceCategories.slug, slug)).limit(1);
    if (exists.length === 0) {
      await db.insert(serviceCategories).values({
        nome: cat.nome,
        slug,
        icone: cat.icone,
        descricao: cat.descricao,
        popular: ['Eletricista', 'Encanador', 'Diarista', 'Pedreiro', 'Pintor', 'Motorista Particular (Cat. A, B e D)', 'Motoboy e Entregas', 'Técnico de Refrigeração'].includes(cat.nome),
        servicosPadrao: ('servicosPadrao' in cat && Array.isArray(cat.servicosPadrao)) ? cat.servicosPadrao : [],
      });
    }
  }
  // eslint-disable-next-line no-console
  console.log(`[seed] ✓ ${CATEGORIAS_PADRAO.length} categorias processadas`);

  // ---------- Settings ----------
  for (const s of DEFAULT_SETTINGS) {
    const exists = await db.select().from(settings).where(eq(settings.key, s.key)).limit(1);
    if (exists.length === 0) {
      await db.insert(settings).values({
        key: s.key,
        value: s.value as never,
        descricao: s.descricao,
      });
    }
  }
  // eslint-disable-next-line no-console
  console.log(`[seed] ✓ ${DEFAULT_SETTINGS.length} settings inicializadas`);

  // eslint-disable-next-line no-console
  console.log('[seed] ✓ seed completo!');
  await pool.end();
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[seed] ✗ falhou:', err);
  process.exit(1);
});
