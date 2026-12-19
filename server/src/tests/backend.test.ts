import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registerSchema,
  adminUpdateUserStatusSchema,
  createListingSchema,
  searchListingsSchema,
} from '../lib/validators.ts';
import { generatePixCode, validatePixCode } from '../lib/pix.ts';

test('registerSchema rejeita auto-cadastro como admin', () => {
  const res = registerSchema.safeParse({
    nome: 'Atacante',
    email: 'atacante@example.com',
    password: 'password123',
    role: 'admin',
  });
  assert.equal(res.success, false);
});

test('registerSchema aceita cliente, profissional e empresa', () => {
  for (const role of ['cliente', 'profissional', 'empresa'] as const) {
    const res = registerSchema.safeParse({
      nome: 'Teste Usuario',
      email: `${role}@example.com`,
      password: 'password123',
      role,
    });
    assert.equal(res.success, true, `role ${role} deve ser aceita`);
  }
});

test('adminUpdateUserStatusSchema exige boolean', () => {
  assert.equal(adminUpdateUserStatusSchema.safeParse({ ativo: true }).success, true);
  assert.equal(adminUpdateUserStatusSchema.safeParse({ ativo: false }).success, true);
  assert.equal(adminUpdateUserStatusSchema.safeParse({ ativo: 'true' }).success, false);
  assert.equal(adminUpdateUserStatusSchema.safeParse({}).success, false);
});

test('createListingSchema e searchListingsSchema validam campos corretamente', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111';
  const listing = createListingSchema.safeParse({
    tipo: 'profissional',
    categoryId: validUuid,
    nome: 'João Eletricista',
    whatsapp: '15999998888',
    cityId: validUuid,
    latitude: -23.5015,
    longitude: -47.4526,
  });
  assert.equal(listing.success, true);

  const search = searchListingsSchema.safeParse({ tipo: 'empresa', limit: '10', offset: '0' });
  assert.equal(search.success, true);
});

test('generatePixCode gera BR Code válido reconhecido por validatePixCode', () => {
  const code = generatePixCode({
    chave: '02598018796',
    tipoChave: 'cpf',
    valor: 49.9,
    txid: 'KSTEST12345',
    merchantName: 'Kairos Servicos',
    merchantCity: 'Sorocaba',
    descricao: 'Recarga 10 creditos',
  });
  assert.ok(code.startsWith('000201'));
  assert.equal(validatePixCode(code), true);
  assert.equal(validatePixCode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')), false);
});
