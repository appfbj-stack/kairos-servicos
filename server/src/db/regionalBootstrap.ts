/**
 * Bootstrap idempotente da expansão regional "Sorocaba e Região":
 *   - Garante colunas opcionais em users e listings (bairro_texto, atende_toda_cidade, atende_cidades_vizinhas)
 *   - Garante todas as 16 cidades da Região Metropolitana de Sorocaba em `cities`
 *   - Remove cidades antigas cadastradas como "(Região)" dentro da lista de bairros de Sorocaba
 *   - Preserva integralmente cadastros existentes (continuam em Sorocaba)
 */

import { pool } from './client.ts';
import { logger } from '../lib/logger.ts';

export const REGIONAL_CITIES: ReadonlyArray<{
  nome: string;
  estado: string;
  slug: string;
  cidadePrincipal: boolean;
}> = [
  { nome: 'Sorocaba', estado: 'SP', slug: 'sorocaba-sp', cidadePrincipal: true },
  { nome: 'Alumínio', estado: 'SP', slug: 'aluminio-sp', cidadePrincipal: false },
  { nome: 'Araçoiaba da Serra', estado: 'SP', slug: 'aracoiaba-da-serra-sp', cidadePrincipal: false },
  { nome: 'Boituva', estado: 'SP', slug: 'boituva-sp', cidadePrincipal: false },
  { nome: 'Capela do Alto', estado: 'SP', slug: 'capela-do-alto-sp', cidadePrincipal: false },
  { nome: 'Iperó', estado: 'SP', slug: 'ipero-sp', cidadePrincipal: false },
  { nome: 'Itapetininga', estado: 'SP', slug: 'itapetininga-sp', cidadePrincipal: false },
  { nome: 'Itu', estado: 'SP', slug: 'itu-sp', cidadePrincipal: false },
  { nome: 'Mairinque', estado: 'SP', slug: 'mairinque-sp', cidadePrincipal: false },
  { nome: 'Piedade', estado: 'SP', slug: 'piedade-sp', cidadePrincipal: false },
  { nome: 'Porto Feliz', estado: 'SP', slug: 'porto-feliz-sp', cidadePrincipal: false },
  { nome: 'Salto', estado: 'SP', slug: 'salto-sp', cidadePrincipal: false },
  { nome: 'Salto de Pirapora', estado: 'SP', slug: 'salto-de-pirapora-sp', cidadePrincipal: false },
  { nome: 'São Roque', estado: 'SP', slug: 'sao-roque-sp', cidadePrincipal: false },
  { nome: 'Tatuí', estado: 'SP', slug: 'tatui-sp', cidadePrincipal: false },
  { nome: 'Votorantim', estado: 'SP', slug: 'votorantim-sp', cidadePrincipal: false },
];

export async function ensureRegionalSchemaAndCities(): Promise<void> {
  // 1. Colunas idempotentes (sem impactar registros existentes)
  await pool.query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS bairro_texto VARCHAR(120);
  `);
  await pool.query(`
    ALTER TABLE listings
      ADD COLUMN IF NOT EXISTS bairro_texto VARCHAR(120),
      ADD COLUMN IF NOT EXISTS atende_toda_cidade BOOLEAN NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS atende_cidades_vizinhas BOOLEAN NOT NULL DEFAULT false;
  `);

  // 2. Garantir Sorocaba + 15 cidades da região
  for (const city of REGIONAL_CITIES) {
    await pool.query(
      `INSERT INTO cities (nome, estado, slug, ativo, cidade_principal)
       VALUES ($1, $2, $3, true, $4)
       ON CONFLICT (slug) DO UPDATE SET
         nome = EXCLUDED.nome,
         estado = EXCLUDED.estado,
         ativo = true`,
      [city.nome, city.estado, city.slug, city.cidadePrincipal],
    );
  }

  // 3. Remover cidades antigas "(Região)" que estavam dentro de neighborhoods de Sorocaba
  const delRes = await pool.query(`
    DELETE FROM neighborhoods
    WHERE nome ILIKE '%(Região)%'
       OR nome ILIKE '%(Regiao)%'
       OR nome ILIKE 'Votorantim —%'
  `);

  logger.info(
    { citiesEnsured: REGIONAL_CITIES.length, legacyRegionNeighborhoodsRemoved: delRes.rowCount ?? 0 },
    '[regional] schema e cidades da região verificados',
  );
}
