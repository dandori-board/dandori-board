import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, test } from 'node:test';
import { moveCard, removeCard, restoreCard } from '../src/cards.js';
import { run } from '../src/cli.js';
import { mergeProject } from '../src/merge.js';
import { renameOwner, updateBoard } from '../src/settings.js';
import { Store } from '../src/store.js';
import { arrange, place } from '../web/order.js';

const priorities = ['high', 'medium', 'low'];
let dir;
let store;

beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'dandori-')), 'board');
  run(['init', dir]);
  store = new Store(dir);
});

describe('order', () => {
  const card = (key, priority, rank) => ({ key, priority, ...(rank !== undefined && { rank }) });
  const keys = (cards) => arrange(cards, priorities).map((item) => item.key).join('');
  const put = (cards, key, before) => {
    const find = (wanted) => cards.find((item) => item.key === wanted);
    const changes = place(arrange(cards, priorities), find(key), before && find(before));
    for (const [item, rank] of changes) item.rank = rank;
    return changes.size;
  };

  test('follows the priority until something is dragged', () => {
    assert.equal(keys([card('a', 'low'), card('b', 'high'), card('c', 'medium'), card('d', 'high')]), 'bdca');
  });

  test('keeps any position, and later moves change one card', () => {
    const cards = [card('a', 'high'), card('b', 'medium'), card('c', 'low')];
    put(cards, 'c', 'a');
    assert.equal(keys(cards), 'cab');
    assert.equal(put(cards, 'b', 'a'), 1);
    assert.equal(keys(cards), 'cba');
    put(cards, 'c', null);
    assert.equal(keys(cards), 'bac');
  });

  test('a new urgent card enters above the less important ones', () => {
    assert.equal(keys([card('a', 'high', 1), card('b', 'low', 2), card('n', 'medium')]), 'anb');
  });

  test('survives many moves into the same gap', () => {
    const cards = [card('a', 'high', 1000), card('b', 'high', 2000), card('c', 'high', 3000)];
    for (let i = 0; i < 200; i += 1) put(cards, i % 2 ? 'b' : 'c', i % 2 ? 'c' : 'b');
    assert.equal(keys(cards), 'abc');
  });
});

test('a deleted card leaves its dependents, and comes back with them', () => {
  const removed = removeCard(store, 'WEB-2');
  assert.equal(store.card('WEB-3').dependsOn, undefined);
  restoreCard(store, removed);
  assert.deepEqual(store.card('WEB-3').dependsOn, ['WEB-2']);
  assert.throws(() => restoreCard(store, removed), /already exists/);
  assert.throws(() => restoreCard(store, { ...removed, key: 'WEB-99' }), /never used/);
});

test('reordering on one side does not bring back a card deleted on the other', () => {
  const card = { key: 'A-1', title: 'x' };
  const side = (...cards) => ({ lastNumber: 1, cards });
  assert.equal(mergeProject(side(card), side(), side({ ...card, rank: 5 })).cards.length, 0);
  assert.equal(mergeProject(side(card), side({ ...card, rank: 5 }), side()).cards.length, 0);
  assert.equal(mergeProject(side(card), side(), side({ ...card, title: 'y' })).cards.length, 1);
});

describe('settings', () => {
  const update = (changes) => updateBoard(store, { previous: store.board, board: { ...store.board, ...changes } });

  test('refuses changes that would break the cards', () => {
    const { columns, types, projects, owners } = store.board;
    assert.throws(() => update({ columns: columns.filter((item) => item.id !== 'todo') }), /still used by WEB-3/);
    assert.throws(() => update({ columns: columns.toReversed() }), /last column/);
    assert.throws(() => update({ projects: projects.map((item) => ({ ...item, key: 'NEW' })) }), /still has cards/);
    assert.throws(() => update({ projects: [...projects, { id: 'x', name: 'X', key: 'WEB' }] }), /repeated/);
    assert.throws(() => update({ projects: [...projects, { id: '../x', name: 'X', key: 'XX' }] }), /Invalid/);
    assert.throws(() => update({ types: types.map((item) => ({ ...item, color: 'red;' })) }), /color/);
    assert.throws(() => update({ owners: [...owners, owners[0]] }), /repeated/);
  });

  test('refuses to overwrite settings changed somewhere else', () => {
    assert.throws(() => updateBoard(store, { previous: { name: 'Old' }, board: store.board }), /somewhere else/);
  });

  test('can stop a card from finishing before its dependencies', () => {
    update({ rules: { blockDependents: true } });
    assert.throws(() => moveCard(store, 'WEB-3', 'done'), /Finish that first/);
    moveCard(store, 'WEB-2', 'done');
    assert.equal(moveCard(store, 'WEB-3', 'done').status, 'done');
  });

  test('renames an owner in every card', () => {
    const [owner] = store.board.owners;
    renameOwner(store, owner, 'Someone');
    assert.ok(store.allCards({ open: true, done: true }).every((card) => card.owner !== owner));
  });
});
