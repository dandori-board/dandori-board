import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, test } from 'node:test';
import { run } from '../src/cli.js';

let dir;
const local = (...args) => run([...args, '--data', dir, '--no-sync']);
const file = (path) => JSON.parse(readFileSync(join(dir, path), 'utf8'));

beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'dandori-')), 'board');
  run(['init', dir]);
});

describe('reading', () => {
  test('the example board has no problems', () => {
    assert.equal(local('check'), 'No problems found');
  });

  test('list shows open cards only and flags open dependencies', () => {
    const output = local('list', 'web');
    assert.match(output, /WEB-3 .*\[depends on WEB-2\]/);
    assert.doesNotMatch(output, /WEB-1/);
    assert.match(local('list', '--done'), /WEB-1/);
  });

  test('list filters by status, owner and text', () => {
    assert.equal(local('list', '--status', 'todo').split('\n').length, 1);
    assert.match(local('list', '--owner', 'me'), /^WEB-2/);
    assert.match(local('list', '--search', 'publish'), /^WEB-3/);
  });
});

describe('writing', () => {
  test('add takes the next number and the defaults', () => {
    assert.match(local('add', 'website', 'Add analytics'), /^WEB-4 {2}backlog {2}task {2}medium {2}Add analytics/);
    assert.equal(file('projects/website.json').lastNumber, 4);
  });

  test('a number is never reused after the card is done', () => {
    local('add', 'web', 'First');
    local('move', 'WEB-4', 'done');
    assert.match(local('add', 'web', 'Second'), /^WEB-5/);
  });

  test('finishing a card changes file, frees dependents and can be undone', () => {
    local('move', 'web-2', 'done', '--version', '1.0.0');
    assert.ok(file('done/website.json').cards.find((c) => c.key === 'WEB-2').doneAt);
    assert.doesNotMatch(local('show', 'WEB-3'), /depends on/);
    local('move', 'WEB-2', 'review');
    const card = file('projects/website.json').cards.find((c) => c.key === 'WEB-2');
    assert.equal(card.status, 'review');
    assert.equal(card.doneAt, undefined);
  });

  test('set changes and clears fields', () => {
    assert.match(local('set', 'WEB-2', 'priority=low', 'title=New title'), /low {2}New title/);
    assert.doesNotMatch(local('set', 'WEB-2', 'owner='), /@Me/);
  });

  test('impede and resolve', () => {
    assert.match(local('impede', 'WEB-2', 'waiting for review'), /\[impeded: waiting for review\]/);
    assert.doesNotMatch(local('resolve', 'WEB-2'), /impeded/);
  });
});

describe('mistakes are refused and change nothing', () => {
  for (const [name, args, message] of [
    ['unknown card', ['move', 'WEB-99', 'done'], /does not exist/],
    ['unknown status', ['move', 'WEB-2', 'shipped'], /Unknown status/],
    ['unknown project', ['add', 'nope', 'Title'], /Unknown project/],
    ['unknown field', ['set', 'WEB-2', 'colour=red'], /Unknown field/],
    ['invalid priority', ['set', 'WEB-2', 'title=Changed', 'priority=urgent'], /Unknown priority/],
    ['dependency cycle', ['set', 'WEB-2', 'dependsOn=WEB-3'], /cycle/],
    ['empty title', ['add', 'web', ' '], /empty/],
  ]) {
    test(name, () => {
      const before = readFileSync(join(dir, 'projects/website.json'), 'utf8');
      assert.throws(() => local(...args), message);
      assert.equal(readFileSync(join(dir, 'projects/website.json'), 'utf8'), before);
    });
  }
});

describe('sync', () => {
  const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
  const identity = (cwd) => {
    git(cwd, 'config', 'user.name', 'Test');
    git(cwd, 'config', 'user.email', 'test@example.com');
  };

  test('a write without a Git identity is refused and changes nothing', (t) => {
    git(dir, 'init', '--quiet');
    git(dir, 'config', 'user.useConfigOnly', 'true');
    const saved = { ...process.env };
    t.after(() => Object.assign(process.env, saved));
    for (const name of Object.keys(process.env)) if (/^(GIT_(AUTHOR|COMMITTER)_|EMAIL$)/.test(name)) delete process.env[name];
    Object.assign(process.env, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' });
    t.after(() => ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM'].forEach((name) => name in saved || delete process.env[name]));
    const before = readFileSync(join(dir, 'projects/website.json'), 'utf8');
    assert.throws(() => run(['move', 'WEB-2', 'done', '--data', dir]), /user\.name/);
    assert.equal(readFileSync(join(dir, 'projects/website.json'), 'utf8'), before);
  });

  test('two clones keep each other up to date', () => {
    const root = mkdtempSync(join(tmpdir(), 'dandori-'));
    const [remote, other] = [join(root, 'remote.git'), join(root, 'other')];
    execFileSync('git', ['init', '--quiet', '--bare', '-b', 'main', remote]);
    git(dir, 'init', '--quiet', '-b', 'main');
    identity(dir);
    git(dir, 'add', '.');
    git(dir, 'commit', '--quiet', '-m', 'init');
    git(dir, 'remote', 'add', 'origin', remote);
    git(dir, 'push', '--quiet', '-u', 'origin', 'main');
    execFileSync('git', ['clone', '--quiet', remote, other]);
    identity(other);

    run(['add', 'web', 'From the first clone', '--data', dir]);
    assert.match(run(['add', 'web', 'From the second clone', '--data', other]), /^WEB-5/);
    run(['sync', '--data', dir]);
    assert.match(run(['list', '--data', dir]), /WEB-4[^]*WEB-5/);
    assert.equal(git(remote, 'log', '-1', '--format=%s', 'main'), 'WEB-5: add From the second clone');
  });
});
