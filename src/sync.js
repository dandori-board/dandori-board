import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { FOLDERS, Git } from './git.js';
import { withLock } from './lock.js';

const exec = promisify(execFile);
const COMMIT_DELAY = 3000;
const FETCH_INTERVAL = 60000;

export class Sync {
  constructor(dir, { delay = COMMIT_DELAY, enabled = true } = {}) {
    this.dir = dir;
    this.delay = delay;
    this.wanted = enabled;
    this.pending = [];
    this.queue = Promise.resolve();
    this.state = { status: 'idle', message: '' };
    this.lastFetch = 0;
  }

  async git(...args) {
    const { stdout } = await exec('git', ['-C', this.dir, ...args], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
    return stdout.trim();
  }

  async test(...args) {
    try {
      await this.git(...args);
      return true;
    } catch {
      return false;
    }
  }

  async start() {
    this.enabled = this.wanted && (await this.test('rev-parse', '--is-inside-work-tree'));
    this.remote = this.enabled && (await this.test('rev-parse', '--abbrev-ref', '@{upstream}'));
    if (!this.enabled) this.state = { status: 'off', message: '' };
    else if (!(await this.test('var', 'GIT_COMMITTER_IDENT'))) {
      this.state = { status: 'error', message: `Git has no user.name and user.email for ${this.dir}` };
      this.readOnly = true;
    }
  }

  // Files are never written while Git is changing the working tree.
  locked(task) {
    const run = this.queue.then(() => withLock(this.dir, task));
    this.queue = run.catch(() => {});
    return run;
  }

  changed(message) {
    if (!this.enabled) return;
    this.pending.push(message);
    this.state = { status: 'saving', message: '' };
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), this.delay);
  }

  async commit() {
    const messages = this.pending.splice(0);
    if (!messages.length) return;
    try {
      await this.git('add', '--', ...FOLDERS.filter((path) => existsSync(join(this.dir, path))));
      if (await this.test('diff', '--cached', '--quiet')) return;
      const [first] = messages;
      const keys = [...new Set(messages.map((text) => text.split(':')[0]))];
      const text = messages.length === 1 ? first : `${keys.join(', ')}: ${messages.length} changes\n\n${messages.join('\n')}`;
      await this.git('commit', '--quiet', '-m', text);
    } catch (error) {
      this.pending.unshift(...messages);
      throw error;
    }
  }

  integrate() {
    new Git(this.dir).integrate();
  }

  flush() {
    clearTimeout(this.timer);
    this.flushing = (this.flushing || Promise.resolve()).then(() => this.publish());
    return this.flushing;
  }

  async publish() {
    if (!this.enabled || this.readOnly) return;
    try {
      await this.locked(() => this.commit());
      if (this.remote) {
        await this.git('fetch', '--quiet');
        await this.locked(() => this.integrate());
        await this.git('push', '--quiet');
      }
      if (!this.pending.length) this.state = { status: 'saved', message: '' };
    } catch (error) {
      this.state = { status: 'error', message: String(error.stderr || error.message).trim().split('\n').slice(-3).join('\n') };
    }
  }

  async refresh({ force = false } = {}) {
    if (!this.remote || this.readOnly || (!force && Date.now() - this.lastFetch < FETCH_INTERVAL)) return;
    this.lastFetch = Date.now();
    if (this.pending.length || this.state.status === 'error') {
      await this.flush();
      return;
    }
    try {
      await this.git('fetch', '--quiet');
      await this.locked(() => this.integrate());
    } catch (error) {
      this.state = { status: 'offline', message: String(error.stderr || error.message).trim().split('\n').at(-1) };
      return;
    }
    if (this.state.status === 'offline') this.state = { status: 'idle', message: '' };
  }
}
