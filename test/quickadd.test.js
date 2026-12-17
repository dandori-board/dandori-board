import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseQuickAdd } from '../web/quickadd.js';

const board = JSON.parse(readFileSync(new URL('../example/board.json', import.meta.url), 'utf8'));
const portuguese = { high: 'Alta', medium: 'Média', low: 'Baixa' };
const parse = (text, options) => parseQuickAdd(text, board, { priorityName: (priority) => portuguese[priority], ...options });

test('reads every mark', () => {
  assert.deepEqual(parse('web: Add dark mode !alta #bug @claude ~launch >web-2 >WEB-3'), {
    project: 'website', title: 'Add dark mode', priority: 'high', type: 'bug', owner: 'Claude', epic: 'launch', dependsOn: 'WEB-2,WEB-3',
  });
});

test('accepts names without accents', () => assert.equal(parse('web: x !media').priority, 'medium'));

test('keeps unknown marks in the title', () => {
  assert.equal(parse('website: Fix crash (#236) #42 @someone !now').title, 'Fix crash (#236) #42 @someone !now');
});

test('uses the filtered project when there is no prefix', () => {
  const [project] = board.projects;
  assert.deepEqual(parse('Note: keep the colon', { project }), { project: 'website', title: 'Note: keep the colon' });
  assert.equal(parse('No project').project, undefined);
});
