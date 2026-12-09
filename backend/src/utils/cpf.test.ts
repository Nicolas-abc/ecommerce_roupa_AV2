import assert from 'node:assert/strict';
import test from 'node:test';
import { mascararCpf, validarCpf } from './cpf.js';

test('aceita CPF válido com pontuação', () => {
  assert.equal(validarCpf('529.982.247-25'), true);
});

test('rejeita CPF com dígitos repetidos ou dígito verificador incorreto', () => {
  assert.equal(validarCpf('111.111.111-11'), false);
  assert.equal(validarCpf('529.982.247-24'), false);
});

test('mascara o CPF e mantém apenas os quatro últimos dígitos', () => {
  assert.equal(mascararCpf('529.982.247-25'), '***.***.***-4725');
});
