import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeProject } from '../src/merge.js';

const card = (key, fields = {}) => ({ key, title: key, status: 'todo', updatedAt: '2026-01-01', log: [], ...fields });
const side = (lastNumber, ...cards) => ({ lastNumber, cards });
const keys = ({ cards }) => cards.map(({ key }) => key);

test('keeps changes to different cards', () => {
  const base = side(2, card('A-1'), card('A-2'));
  const merged = mergeProject(base, side(2, card('A-1', { title: 'mine' }), card('A-2')), side(2, card('A-1'), card('A-2', { title: 'theirs' })));
  assert.deepEqual(merged.cards.map(({ title }) => title), ['mine', 'theirs']);
});

test('two new cards with the same number both survive', () => {
  const base = side(1, card('A-1'));
  const ours = side(2, card('A-1', { dependsOn: ['A-2'] }), card('A-2', { title: 'mine' }));
  const merged = mergeProject(base, ours, side(2, card('A-1'), card('A-2', { title: 'theirs' })));
  assert.deepEqual(keys(merged), ['A-1', 'A-2', 'A-3']);
  assert.equal(merged.cards[2].title, 'mine');
  assert.deepEqual(merged.cards[0].dependsOn, ['A-3']);
  assert.equal(merged.lastNumber, 3);
});

test('a card finished on one side and noted on the other keeps both', () => {
  const note = { at: '2026-01-02', kind: 'note', text: 'hi' };
  const merged = mergeProject(
    side(1, card('A-1')),
    side(1, card('A-1', { log: [note] })),
    side(1, card('A-1', { status: 'done', doneAt: '2026-01-03' })),
  );
  assert.equal(merged.cards[0].status, 'done');
  assert.deepEqual(merged.cards[0].log, [note]);
});

test('a removed card stays removed unless the other side changed it', () => {
  const base = side(2, card('A-1'), card('A-2'));
  assert.deepEqual(keys(mergeProject(base, side(2, card('A-1')), base)), ['A-1']);
  assert.deepEqual(keys(mergeProject(base, side(2, card('A-1')), side(2, card('A-1'), card('A-2', { title: 'new' })))), ['A-1', 'A-2']);
});
