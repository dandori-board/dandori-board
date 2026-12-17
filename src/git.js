import { execFileSync } from 'node:child_process';
import { DandoriError } from './store.js';

export class Git {
  constructor(dir) {
    this.dir = dir;
  }

  run(...args) {
    return execFileSync('git', ['-C', this.dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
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
    const result = this.try('pull', '--rebase', '--autostash', '--quiet');
    if (!result.ok) {
      this.try('rebase', '--abort');
      throw new DandoriError(`Could not pull the board, nothing was changed:\n${result.output}`);
    }
  }

  commit(message) {
    if (!this.enabled) return;
    this.run('add', '--', 'projects', 'done');
    if (this.try('diff', '--cached', '--quiet').ok) return;
    const result = this.try('commit', '--quiet', '-m', message);
    if (!result.ok) throw new DandoriError(`Saved, but the commit failed:\n${result.output}`);
  }

  push() {
    if (!this.enabled || !this.hasUpstream) return;
    if (this.try('push', '--quiet').ok) return;
    this.pull();
    const retry = this.try('push', '--quiet');
    if (!retry.ok) {
      throw new DandoriError(`Saved and committed locally, but the push failed. Run "dandori sync" later.\n${retry.output}`);
    }
  }
}
