import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { mergeProject } from './merge.js';
import { DandoriError, Store } from './store.js';

const MAX_OUTPUT = 64 * 1024 * 1024;
const PUSH_ATTEMPTS = 6;
const CARD_FILE = /^(projects|done)\/[^/]+\.json$/;

export const FOLDERS = ['board.json', 'projects', 'done', 'assets'];

export class Git {
  constructor(dir) {
    this.dir = dir;
  }

  run(...args) {
    return execFileSync('git', ['-C', this.dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX_OUTPUT }).trim();
  }

  try(...args) {
    try {
      return { ok: true, output: this.run(...args) };
    } catch (error) {
      return { ok: false, output: String(error.stderr || error.message).trim() };
    }
  }

  get enabled() {
    return this.try('rev-parse', '--is-inside-work-tree').ok;
  }

  get hasUpstream() {
    return this.try('rev-parse', '--abbrev-ref', '@{upstream}').ok;
  }

  assertIdentity() {
    if (!this.enabled || this.try('var', 'GIT_COMMITTER_IDENT').ok) return;
    throw new DandoriError(
      `Git has no user.name and user.email for ${this.dir}, nothing was changed. Set them and run this again.`,
    );
  }

  pull() {
    if (!this.enabled || !this.hasUpstream) return;
    const fetched = this.try('fetch', '--quiet');
    if (!fetched.ok) throw new DandoriError(`Could not reach the remote board:\n${fetched.output}`);
    this.integrate();
  }

  integrate() {
    if (this.try('merge-base', '--is-ancestor', '@{upstream}', 'HEAD').ok) return;
    const rebase = this.try('rebase', '--autostash', '--quiet', '@{upstream}');
    if (rebase.ok) return;
    this.try('rebase', '--abort');
    this.mergeCards(rebase.output);
  }

  // Git compares lines, so two changes in one project file can conflict even when they touch different cards.
  mergeCards(reason) {
    const base = this.run('merge-base', 'HEAD', '@{upstream}');
    const changed = this.run('diff', '--name-only', base, 'HEAD').split('\n');
    const others = changed.filter((path) => !CARD_FILE.test(path));
    const theirs = this.run('diff', '--name-only', base, '@{upstream}').split('\n');
    if (this.run('status', '--porcelain', '-uno') || others.some((path) => theirs.includes(path))) {
      throw new DandoriError(`The board changed in two places and needs a manual merge in ${this.dir}:\n${reason}`);
    }
    const ids = [...new Set(changed.filter((path) => CARD_FILE.test(path)).map((path) => path.split('/')[1].replace('.json', '')))];
    const read = (ref, path) => {
      const file = this.try('show', `${ref}:${path}`);
      return file.ok ? JSON.parse(file.output) : { cards: [] };
    };
    const load = (ref, id) => {
      const open = read(ref, `projects/${id}.json`);
      return { lastNumber: open.lastNumber || 0, cards: [...open.cards, ...read(ref, `done/${id}.json`).cards] };
    };
    const merged = ids.map((id) => [id, mergeProject(load(base, id), load('HEAD', id), load('@{upstream}', id))]);
    const messages = this.run('log', '--reverse', '--format=%s', `${base}..HEAD`).split('\n');
    const previous = this.run('rev-parse', 'HEAD');
    try {
      this.run('reset', '--hard', '--quiet', '@{upstream}');
      if (others.length) this.run('checkout', '--quiet', previous, '--', ...others);
      const store = new Store(this.dir);
      for (const [id, content] of merged) store.replace(store.project(id), content);
      store.save();
      this.commit(messages.length === 1 ? messages[0] : `${messages.length} changes merged\n\n${messages.join('\n')}`);
    } catch (error) {
      this.run('reset', '--hard', '--quiet', previous);
      throw error;
    }
  }

  commit(message) {
    if (!this.enabled) return;
    this.run('add', '--', ...FOLDERS.filter((path) => existsSync(join(this.dir, path))));
    if (this.try('diff', '--cached', '--quiet').ok) return;
    const result = this.try('commit', '--quiet', '-m', message);
    if (!result.ok) throw new DandoriError(`Saved, but the commit failed:\n${result.output}`);
  }

  push() {
    if (!this.enabled || !this.hasUpstream) return;
    let result = this.try('push', '--quiet');
    for (let attempt = 1; !result.ok && attempt < PUSH_ATTEMPTS; attempt += 1) {
      this.pull();
      result = this.try('push', '--quiet');
    }
    if (!result.ok) {
      throw new DandoriError(`Saved and committed locally, but the push failed. Run "dandori sync" later.\n${result.output}`);
    }
  }
}
