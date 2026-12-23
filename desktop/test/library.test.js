import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createLibrary } from '../src/library.js';

const page = (id, extra = {}) => ({ id, name: `${id}.jpg`, rotation: 0, filter: 'original', ...extra });
async function withLib(fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'sketchscan-'));
  try { await fn(createLibrary(root), root); } finally { await rm(root, { recursive: true, force: true }); }
}

test('a saved document comes back with order, edits, settings and image bytes', () => withLib(async (lib) => {
  await lib.savePage('doc-1', 'a', Buffer.from('AAA'));
  await lib.savePage('doc-1', 'b', Buffer.from('BBB'));
  await lib.saveDoc('doc-1', { name: '계약서', pages: [page('b', { rotation: 90, filter: 'document' }), page('a')], settings: { size: 'letter' }, thumb: Buffer.from('T') });
  const d = await lib.load('doc-1');
  assert.deepEqual(d.pages.map((p) => [p.id, p.rotation, p.filter, p.bytes.toString()]), [['b', 90, 'document', 'BBB'], ['a', 0, 'original', 'AAA']]);
  assert.equal(d.name, '계약서');
  assert.equal(d.settings.size, 'letter');
  assert.equal(d.missing, 0);
}));

test('list shows every document, newest edit first, and skips broken folders', () => withLib(async (lib, root) => {
  assert.deepEqual(await lib.list(), []);
  for (let i = 0; i < 30; i++) await lib.saveDoc(`d${i}`, { name: `n${i}`, pages: [] });
  await new Promise((r) => setTimeout(r, 5));
  await lib.saveDoc('d3', { name: 'n3', pages: [] });
  await mkdir(path.join(root, 'broken')); await writeFile(path.join(root, 'broken', 'doc.json'), '{oops');
  const list = await lib.list();
  assert.equal(list.length, 30);
  assert.equal(list[0].id, 'd3');
}));

test('deleted pages lose their image file; removing a document removes its folder', () => withLib(async (lib, root) => {
  await lib.savePage('d', 'a', Buffer.from('A')); await lib.savePage('d', 'b', Buffer.from('B'));
  await lib.saveDoc('d', { name: 'x', pages: [page('b')] });
  assert.deepEqual((await readdir(path.join(root, 'd'))).sort(), ['b.img', 'doc.json']);
  await lib.remove('d');
  assert.deepEqual(await readdir(root), []);
}));

test('a page whose image vanished is reported instead of breaking the document', () => withLib(async (lib) => {
  await lib.savePage('d', 'a', Buffer.from('A'));
  await lib.saveDoc('d', { name: 'x', pages: [page('a'), page('gone')] });
  const d = await lib.load('d');
  assert.equal(d.pages.length, 1); assert.equal(d.missing, 1);
}));

test('ids cannot escape the library folder', () => withLib(async (lib) => {
  await assert.rejects(() => lib.remove('../x'));
  await assert.rejects(() => lib.savePage('d', '../../x', Buffer.from('')));
  await assert.rejects(() => lib.load('..'));
}));
