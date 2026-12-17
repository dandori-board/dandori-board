import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { run } from '../src/cli.js';
import { startServer } from '../src/server.js';

let root;
let dir;
let app;
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
const call = async (method, path, data, headers = {}) => {
  const response = await fetch(`${app.url}/api/${path}`, {
    method,
    headers: { ...(data && { 'content-type': 'application/json' }), ...headers },
    body: data && JSON.stringify(data),
  });
  return { status: response.status, ...(await response.json()) };
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'dandori-'));
  dir = join(root, 'board');
  run(['init', dir]);
});
afterEach(() => app?.close());

function shareBoard() {
  const remote = join(root, 'remote.git');
  const other = join(root, 'other');
  execFileSync('git', ['init', '--quiet', '--bare', '-b', 'main', remote]);
  git(dir, 'init', '--quiet', '-b', 'main');
  const identity = (cwd) => {
    git(cwd, 'config', 'user.name', 'Test');
    git(cwd, 'config', 'user.email', 'test@example.com');
  };
  identity(dir);
  git(dir, 'add', '.');
  git(dir, 'commit', '--quiet', '-m', 'init');
  git(dir, 'remote', 'add', 'origin', remote);
  git(dir, 'push', '--quiet', '-u', 'origin', 'main');
  execFileSync('git', ['clone', '--quiet', remote, other]);
  identity(other);
  return { remote, other };
}

test('reads and changes cards', async () => {
  app = await startServer(dir, { port: 0 });
  const before = await call('GET', 'board');
  assert.equal(before.cards.length, 2);
  assert.equal(before.cards[0].log, undefined);
  assert.equal((await call('POST', 'cards', { project: 'website', title: 'New', status: 'todo' })).card.key, 'WEB-4');
  assert.equal((await call('POST', 'cards/WEB-4/move', { status: 'done' })).card.status, 'done');
  assert.equal((await call('PATCH', 'cards/WEB-4', { version: '1.0.0' })).card.version, '1.0.0');
  assert.equal((await call('POST', 'cards/WEB-2/impediment', { reason: 'waiting' })).card.impediment, 'waiting');
  const after = await call('GET', 'board');
  assert.notEqual(after.revision, before.revision);
  assert.ok(after.done.some((card) => card.key === 'WEB-4'));
});

test('refuses invalid changes', async () => {
  app = await startServer(dir, { port: 0 });
  assert.equal((await call('POST', 'cards/WEB-2/move', { status: 'nope' })).status, 400);
  assert.equal((await call('PATCH', 'cards/WEB-2', { status: 'done' })).status, 400);
  assert.equal((await call('POST', 'nope', {})).status, 404);
});

test('refuses other sites', async () => {
  app = await startServer(dir, { port: 0 });
  assert.equal((await call('POST', 'cards/WEB-2/move', { status: 'done' }, { origin: 'http://evil.example' })).status, 403);
  const { port } = new URL(app.url);
  const status = await new Promise((done) =>
    httpRequest({ port, path: '/api/board', headers: { host: 'evil.example' } }, (response) => done(response.statusCode)).end(),
  );
  assert.equal(status, 403);
  const plain = await fetch(`${app.url}/api/cards`, { method: 'POST', body: '{"project":"website","title":"x"}' });
  assert.equal(plain.status, 400);
});

test('serves only images from the data folder', async () => {
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'assets', 'a.png'), 'x');
  writeFileSync(join(dir, 'assets', 'a.html'), 'x');
  app = await startServer(dir, { port: 0 });
  const status = async (path) => (await fetch(app.url + path)).status;
  assert.equal(await status('/data/a.png'), 200);
  for (const path of ['/data/a.html', '/data/..%2Fboard.json', '/..%2Fpackage.json', '/data/%2e%2e%2fboard.json']) {
    assert.equal(await status(path), 404, path);
  }
});

test('groups quick changes in one commit and pushes it', async () => {
  const { remote } = shareBoard();
  app = await startServer(dir, { port: 0, sync: { delay: 50 } });
  await Promise.all([call('POST', 'cards/WEB-2/move', { status: 'review' }), call('POST', 'cards/WEB-3/note', { text: 'hi' })]);
  await app.close();
  app = null;
  assert.equal(git(remote, 'rev-list', '--count', 'main'), '2');
  assert.match(git(remote, 'log', '-1', '--format=%B', 'main'), /WEB-2, WEB-3: 2 changes[^]*move to review/);
});

test('joins changes made elsewhere at the same time', async () => {
  const { remote, other } = shareBoard();
  app = await startServer(dir, { port: 0, sync: { delay: 50 } });
  run(['add', 'web', 'From the terminal', '--data', other]);
  await call('POST', 'cards/WEB-2/move', { status: 'review' });
  await app.close();
  app = await startServer(dir, { port: 0 });
  const { cards, sync } = await call('GET', 'board');
  assert.notEqual(sync.status, 'error');
  assert.ok(cards.some((card) => card.title === 'From the terminal'));
  assert.equal(cards.find((card) => card.key === 'WEB-2').status, 'review');
  assert.equal(git(remote, 'rev-parse', 'main'), git(dir, 'rev-parse', 'HEAD'));
});

test('the same field changed twice keeps the last save and both log entries', async () => {
  const { remote, other } = shareBoard();
  app = await startServer(dir, { port: 0, sync: { delay: 50 } });
  run(['set', 'WEB-2', 'title=Theirs', 'owner=Claude', '--data', other]);
  await call('PATCH', 'cards/WEB-2', { title: 'Mine' });
  await app.close();
  app = null;
  const card = JSON.parse(git(remote, 'show', 'main:projects/website.json')).cards.find((item) => item.key === 'WEB-2');
  assert.equal(card.title, 'Mine');
  assert.equal(card.owner, 'Claude');
  assert.equal(card.log.filter((entry) => entry.kind === 'edit').length, 2);
});

test('a failed push keeps the change and is retried', async () => {
  const { remote } = shareBoard();
  app = await startServer(dir, { port: 0, sync: { delay: 50 } });
  renameSync(remote, `${remote}.away`);
  await call('PATCH', 'cards/WEB-2', { title: 'Offline' });
  let state;
  for (let i = 0; i < 100 && state?.sync.status !== 'error'; i += 1) {
    await new Promise((done) => setTimeout(done, 50));
    state = await call('GET', 'state');
  }
  assert.equal(state.sync.status, 'error');
  assert.equal((await call('GET', 'cards/WEB-2')).title, 'Offline');
  renameSync(`${remote}.away`, remote);
  assert.equal((await call('POST', 'sync')).sync.status, 'saved');
  assert.match(git(remote, 'show', 'main:projects/website.json'), /Offline/);
});
