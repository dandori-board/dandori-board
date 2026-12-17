import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { run } from '../src/cli.js';

const bin = fileURLToPath(new URL('../bin/dandori.js', import.meta.url));
const newBoard = () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'dandori-')), 'board');
  run(['init', dir]);
  return dir;
};

test('commands that run at the same time wait for each other', async () => {
  const dir = newBoard();
  const add = (n) => promisify(execFile)('node', [bin, 'add', 'web', `Card ${n}`, '--data', dir, '--no-sync']);
  await Promise.all(Array.from({ length: 8 }, (_, n) => add(n)));
  const { lastNumber, cards } = JSON.parse(readFileSync(join(dir, 'projects/website.json'), 'utf8'));
  assert.equal(lastNumber, 11);
  assert.equal(new Set(cards.map((card) => card.key)).size, 10);
});

test('a lock left by a closed process is ignored', () => {
  const dir = newBoard();
  const lock = join(dir, '.dandori.lock');
  writeFileSync(lock, '2147483646');
  assert.match(run(['note', 'WEB-2', 'hi', '--data', dir, '--no-sync']), /^WEB-2/);
  assert.equal(existsSync(lock), false);
});
