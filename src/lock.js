import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { DandoriError } from './store.js';

const RETRY = 50;
const PATIENCE = 30000;
const ABANDONED = 120000;

const pathOf = (dir) => (existsSync(join(dir, '.git')) ? join(dir, '.git', 'dandori.lock') : join(dir, '.dandori.lock'));

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function acquire(path) {
  try {
    writeFileSync(path, String(process.pid), { flag: 'wx' });
    return true;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  try {
    const age = Date.now() - statSync(path).mtimeMs;
    const owner = Number(readFileSync(path, 'utf8'));
    if (age > ABANDONED || (owner && !isAlive(owner))) rmSync(path, { force: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return false;
}

const busy = () => new DandoriError('The board is busy with another change. Try again in a moment.');

export function withLockSync(dir, task) {
  const path = pathOf(dir);
  const limit = Date.now() + PATIENCE;
  while (!acquire(path)) {
    if (Date.now() > limit) throw busy();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RETRY);
  }
  try {
    return task();
  } finally {
    rmSync(path, { force: true });
  }
}

export async function withLock(dir, task) {
  const path = pathOf(dir);
  const limit = Date.now() + PATIENCE;
  while (!acquire(path)) {
    if (Date.now() > limit) throw busy();
    await sleep(RETRY);
  }
  try {
    return await task();
  } finally {
    rmSync(path, { force: true });
  }
}
