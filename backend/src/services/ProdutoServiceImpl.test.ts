import assert from 'node:assert/strict';
import test from 'node:test';
import type { IProdutoRepository } from '../repositories/interfaces/IProdutoRepository.js';
import { ProdutoServiceImpl } from './ProdutoServiceImpl.js';

const repository: IProdutoRepository = {
  async findBySku() {
    return null;
  },
  async findById() {
    return null;
  },
  async save() {
    throw new Error('save não deve ser chamado neste teste');
  },
  async findAll() {
    return [];
  },
  async addVariante() {
    throw new Error('addVariante não deve ser chamado neste teste');
  },
  async updateEstoque() {
    throw new Error('updateEstoque não deve ser chamado neste teste');
  },
  async delete() {},
};

test('exige nome, categoria e preço válidos', async () => {
  const service = new ProdutoServiceImpl(repository);

  await assert.rejects(
    service.salvarProduto({
      nome: '',
      categoria: '',
      precoBase: 0,
      variantes: [],
    }),
    /Nome, categoria e preço base são obrigatórios/
  );
});

test('exige pelo menos uma variante', async () => {
  const service = new ProdutoServiceImpl(repository);

  await assert.rejects(
    service.salvarProduto({
      nome: 'Camisa',
      categoria: 'Camisas & Tops',
      precoBase: 100,
      variantes: [],
    }),
    /ao menos uma variante/
  );
});

test('rejeita quantidade de estoque negativa', async () => {
  const service = new ProdutoServiceImpl(repository);

  await assert.rejects(
    service.salvarProduto({
      nome: 'Camisa',
      categoria: 'Camisas & Tops',
      precoBase: 100,
      variantes: [
        { sku: 'CAM-001-M', cor: 'Branco', tamanho: 'M', quantidadeEstoque: -1 },
      ],
    }),
    /Todas as variantes exigem/
  );
});
