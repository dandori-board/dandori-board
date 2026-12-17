import { spawn } from 'node:child_process';
import { startServer } from './server.js';
import { DandoriError } from './store.js';

const IDLE_LIMIT = 10 * 60 * 1000;

function openBrowser(url) {
  const command = process.platform === 'darwin' ? 'open' : 'xdg-open';
  spawn(command, [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

async function alreadyRunning(url) {
  try {
    const response = await fetch(`${url}/api/state`);
    return response.ok && 'revision' in (await response.json());
  } catch {
    return false;
  }
}

export async function open(dir, { port, browser, stopWhenIdle, sync }) {
  let app;
  try {
    app = await startServer(dir, { port, sync: { enabled: sync } });
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    const url = `http://localhost:${port}`;
    if (!(await alreadyRunning(url))) throw new DandoriError(`Port ${port} is in use. Try --port with another number.`);
    if (browser) openBrowser(url);
    return `Already running at ${url}`;
  }
  const stop = async () => {
    await app.close();
    process.exit(0);
  };
  process.once('SIGINT', stop).once('SIGTERM', stop);
  if (stopWhenIdle) setInterval(() => app.idleFor() > IDLE_LIMIT && stop(), 30000);
  if (browser) openBrowser(app.url);
  return `Dandori is running at ${app.url}\nPress Ctrl+C to stop.`;
}
