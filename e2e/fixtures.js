import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base } from '@playwright/test';
import { run } from '../src/cli.js';
import { startServer } from '../src/server.js';
import { boardActions } from './actions/board.js';

export const test = base.extend({
  data: async ({}, use) => {
    const dir = join(mkdtempSync(join(tmpdir(), 'dandori-')), 'board');
    run(['init', dir]);
    await use(dir);
  },
  board: async ({ page, data }, use) => {
    const app = await startServer(data, { port: 0 });
    await page.goto(app.url);
    await use(boardActions(page));
    await app.close();
  },
});

export { expect } from '@playwright/test';
