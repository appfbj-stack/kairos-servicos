import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registerSchema,
  loginSchema,
  adminUpdateUserStatusSchema,
  createListingSchema,
  updateListingSchema,
  searchListingsSchema,
  adminLojaSchema,
  adminLojaUpdateSchema,
  isValidImageBuffer,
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
    chave: '00000000000',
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

test('updateListingSchema ignora tipo para impedir bypass de mensalidade de loja', () => {
  const parsed = updateListingSchema.parse({
    nome: 'Loja Atualizada',
    tipo: 'profissional',
  }) as Record<string, unknown>;
  assert.equal(parsed.nome, 'Loja Atualizada');
  assert.equal('tipo' in parsed, false);
});

test('registerSchema e loginSchema normalizam e-mail para minúsculas', () => {
  const reg = registerSchema.parse({
    nome: 'João Silva',
    email: '  Joao.Silva@Example.COM ',
    password: 'password123',
  });
  assert.equal(reg.email, 'joao.silva@example.com');

  const login = loginSchema.parse({
    email: '  MARIA@Example.COM  ',
    password: 'secret',
  });
  assert.equal(login.email, 'maria@example.com');
});

test('adminLojaSchema aceita bairroTexto e adminLojaUpdateSchema ignora email', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111';
  const created = adminLojaSchema.parse({
    nome: 'Loja Itu',
    categoryId: validUuid,
    cityId: validUuid,
    whatsapp: '11999998888',
    bairroTexto: 'Centro',
    email: 'LOJA@EXEMPLO.COM',
  });
  assert.equal(created.bairroTexto, 'Centro');
  assert.equal(created.email, 'loja@exemplo.com');

  const updated = adminLojaUpdateSchema.parse({
    nome: 'Loja Itu 2',
    bairroTexto: 'Vila Nova',
    email: 'troca@exemplo.com',
  }) as Record<string, unknown>;
  assert.equal(updated.bairroTexto, 'Vila Nova');
  assert.equal('email' in updated, false);
});

test('isValidImageBuffer valida magic bytes de JPEG, PNG, GIF e WebP e rejeita texto', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const gif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00', 'ascii');
  const webp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'ascii');
  const fakeHtml = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');

  assert.equal(isValidImageBuffer(jpeg, 'image/jpeg'), true);
  assert.equal(isValidImageBuffer(png, 'image/png'), true);
  assert.equal(isValidImageBuffer(gif, 'image/gif'), true);
  assert.equal(isValidImageBuffer(webp, 'image/webp'), true);
  assert.equal(isValidImageBuffer(fakeHtml, 'image/jpeg'), false);
  assert.equal(isValidImageBuffer(png, 'image/jpeg'), false);
  assert.equal(isValidImageBuffer(Buffer.from([0xff, 0xd8]), 'image/jpeg'), false);
});
