import type { City } from '../types.ts';

/**
 * Lista abrangente de bairros de Sorocaba e cidades/bairros da Região Metropolitana de Sorocaba (RMS).
 * Usada como base no seletor híbrido (busca ao digitar + lista rolável A-Z).
 */
export const BAIRROS_SOROCABA_E_REGIAO: string[] = [
  // Sorocaba — Centro, Zona Sul, Norte, Leste, Oeste e Industrial
  'Além Linha',
  'Além Ponte',
  'Alto da Boa Vista',
  'Aparecidinha',
  'Árvore Grande',
  'Bairro dos Morros',
  'Barcelona',
  'Brigadeiro Tobias',
  'Cajuru do Sul',
  'Campolim',
  'Central Parque',
  'Centro',
  'Cerrado',
  'Chácara Reunidas São Jorge',
  'Cidade Jardim',
  'Conjunto Habitacional Ana Paula Eleutério (Habiteto)',
  'Conjunto Habitacional Herbert de Souza',
  'Conjunto Habitacional Júlio de Mesquita Filho',
  'Éden',
  'Fazenda Imperial',
  'Ipanema das Pedras',
  'Ipanema Ville',
  'Ipiranga',
  'Itavuvu',
  'Jardim Abaeté',
  'Jardim Aeroporto',
  'Jardim Altos do Itavuvu',
  'Jardim América',
  'Jardim Ana Maria',
  'Jardim Astro',
  'Jardim Bandeirantes',
  'Jardim Bela Vista',
  'Jardim Betânia',
  'Jardim Botânico',
  'Jardim Brasilândia',
  'Jardim Califórnia',
  'Jardim Capitão',
  'Jardim Casa Branca',
  'Jardim Clarice',
  'Jardim Costa Dias',
  'Jardim das Estrelas',
  'Jardim das Flores',
  'Jardim do Paço',
  'Jardim do Sol',
  'Jardim dos Estados',
  'Jardim Emília',
  'Jardim Europa',
  'Jardim Faculdade',
  'Jardim Ferreira',
  'Jardim Flamboyant',
  'Jardim Gonçalves',
  'Jardim Guadalajara',
  'Jardim Guanabara',
  'Jardim Gutierres',
  'Jardim Helena Cristina',
  'Jardim Iguatemi',
  'Jardim Imperial',
  'Jardim Ipanema',
  'Jardim Itália',
  'Jardim Josane',
  'Jardim Leocádia',
  'Jardim Lopes de Oliveira',
  'Jardim Luciana',
  'Jardim Luciana Maria',
  'Jardim Magnólia',
  'Jardim Marco Antônio',
  'Jardim Maria Antônia Prado',
  'Jardim Maria do Carmo',
  'Jardim Maria Eugênia',
  'Jardim Marli',
  'Jardim Nova Esperança',
  'Jardim Nova Ipanema',
  'Jardim Nova Manchester',
  'Jardim Novo Horizonte',
  'Jardim Novo Mundo',
  'Jardim Pagliato',
  'Jardim Paulista',
  'Jardim Paulistano',
  'Jardim Piazza di Roma',
  'Jardim Piratininga',
  'Jardim Planalto',
  'Jardim Portal da Colina',
  'Jardim Prestes de Barros',
  'Jardim Refúgio',
  'Jardim Residencial Giverny',
  'Jardim Residencial Tivoli Park',
  'Jardim Saira',
  'Jardim Sandra',
  'Jardim Santa Bárbara',
  'Jardim Santa Catarina',
  'Jardim Santa Cecília',
  'Jardim Santa Cláudia',
  'Jardim Santa Esmeralda',
  'Jardim Santa Lúcia',
  'Jardim Santa Marina',
  'Jardim Santa Rosália',
  'Jardim São Camilo',
  'Jardim São Carlos',
  'Jardim São Conrado',
  'Jardim São Guilherme',
  'Jardim São Marcos',
  'Jardim São Paulo',
  'Jardim Simus',
  'Jardim Sandra',
  'Jardim Tatiana',
  'Jardim Topázio',
  'Jardim Vera Cruz',
  'Jardim Vergueiro',
  'Jardim Zulmira',
  'Lago Azul',
  'Laranjeiras',
  'Mangal',
  'Mineirão',
  'Parada do Alto',
  'Parque Campolim',
  'Parque das Laranjeiras',
  'Parque das Paineiras',
  'Parque dos Eucaliptos',
  'Parque Esmeralda',
  'Parque Manchester',
  'Parque Ouro Fino',
  'Parque São Bento',
  'Parque Três Meninos',
  'Parque Vitória Régia',
  'Piazza di Roma',
  'Pinheiros',
  'Retiro São João',
  'Santa Rosália',
  'Santo André',
  'Trujillo',
  'Vila Adélia',
  'Vila Amélia',
  'Vila Angélica',
  'Vila Artura',
  'Vila Assis',
  'Vila Augusta',
  'Vila Barão',
  'Vila Carol',
  'Vila Carvalho',
  'Vila Colorau',
  'Vila dos Ingleses',
  'Vila Espírito Santo',
  'Vila Fiori',
  'Vila Formosa',
  'Vila Gabriel',
  'Vila Haro',
  'Vila Helena',
  'Vila Hortência',
  'Vila Independência',
  'Vila Jardini',
  'Vila João Romão',
  'Vila Leão',
  'Vila Lucy',
  'Vila Melges',
  'Vila Mineirão',
  'Vila colorau',
  'Vila Nova Sorocaba',
  'Vila Odin',
  'Vila Progresso',
  'Vila Rica',
  'Vila Sabiá',
  'Vila Santa Rita',
  'Vila Santana',
  'Vila São João',
  'Vila São Pedro',
  'Vila Trujillo',
  'Vila Yolanda',
  'Vila Zacarias',
  'Wanel Ville',
  'Zona Industrial',
  'Zona Norte',
  'Zona Oeste',
  'Zona Leste',
  'Zona Sul',
];

export const ALL_CITIES_ID = '__all__';

export const REGIONAL_CITIES_HIGHLIGHT =
  'Votorantim, Itu, Salto, Tatuí, Itapetininga, São Roque e demais cidades da região';

export const REGIONAL_CITY_NAMES: string[] = [
  'Sorocaba',
  'Votorantim',
  'Itu',
  'Salto',
  'Salto de Pirapora',
  'Araçoiaba da Serra',
  'Iperó',
  'Boituva',
  'Porto Feliz',
  'São Roque',
  'Mairinque',
  'Alumínio',
  'Piedade',
  'Capela do Alto',
  'Tatuí',
  'Itapetininga',
];

/** Normaliza string removendo acentos e convertendo para minúsculas para busca rápida. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function isLegacyCityNeighborhood(name: string): boolean {
  const norm = normalizeText(name);
  return norm.includes('(regiao)') || norm.startsWith('votorantim —') || norm.startsWith('votorantim -');
}

export function isSorocabaCity(city?: City | null): boolean {
  if (!city || city.id === ALL_CITIES_ID) return false;
  return (
    normalizeText(city.nome || '').includes('sorocaba') ||
    normalizeText(city.slug || '').includes('sorocaba')
  );
}

/**
 * Retorna a lista limpa, sem duplicatas e em ordem alfabética (A-Z) de bairros da cidade escolhida.
 * - Sorocaba: combina os bairros do banco (sem entradas "(Região)") com a lista limpa de Sorocaba.
 * - Outras cidades: retorna apenas bairros próprios daquela cidade (vazio = digitação livre).
 * - Todas as cidades / null: retorna [].
 */
export function getCityNeighborhoods(city?: City | null): string[] {
  if (!city || city.id === ALL_CITIES_ID) return [];

  const fromCity = [...(city.bairros || []), ...(city.bairrosPrincipais || [])].filter(
    (b) => b && !isLegacyCityNeighborhood(b),
  );

  const combined = isSorocabaCity(city) ? [...fromCity, ...BAIRROS_SOROCABA_E_REGIAO] : fromCity;

  const uniqueByKey = new Map<string, string>();
  for (const raw of combined) {
    const clean = raw.trim();
    if (!clean || isLegacyCityNeighborhood(clean)) continue;
    const key = normalizeText(clean);
    if (!uniqueByKey.has(key)) {
      uniqueByKey.set(key, clean);
    }
  }

  return Array.from(uniqueByKey.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
