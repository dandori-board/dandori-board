import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addCard, addNote, moveCard, setFields, setImpediment } from './cards.js';
import { DandoriError, Store } from './store.js';
import { Sync } from './sync.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const IMAGES = ['.svg', '.png', '.jpg', '.webp'];
const MAX_BODY = 1024 * 1024;

const summary = ({ log, notes, ...card }) => ({ ...card, hasNotes: Boolean(notes) });

function revision(dir) {
  const files = ['projects', 'done'].flatMap((folder) =>
    existsSync(join(dir, folder)) ? readdirSync(join(dir, folder)).map((name) => join(dir, folder, name)) : [],
  );
  return [join(dir, 'board.json'), ...files].map((path) => statSync(path).mtimeMs).reduce((a, b) => a + b, files.length).toString(36);
}

async function body(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new DandoriError('Expected JSON');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw new DandoriError('Request too large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new DandoriError('Invalid JSON');
  }
}

const WRITES = {
  'POST cards': (store, _, { project, title, ...options }) => {
    const card = addCard(store, project, title, options);
    return [card, `add ${card.title}`];
  },
  'POST move': (store, key, { status, ...options }) => {
    const card = moveCard(store, key, status, options);
    return [card, `move to ${card.status}`];
  },
  'PATCH card': (store, key, changes) => [setFields(store, key, changes), `set ${Object.keys(changes).join(', ')}`],
  'POST note': (store, key, { text }) => [addNote(store, key, text), 'add note'],
  'POST impediment': (store, key, { reason }) => [
    setImpediment(store, key, reason?.trim() || null),
    reason ? 'mark as impeded' : 'resolve impediment',
  ],
};

function sendFile(response, base, path, allowed) {
  const file = resolve(base, `.${sep}${path}`);
  const type = TYPES[extname(file)];
  if (!file.startsWith(base + sep) || !type || (allowed && !allowed.includes(extname(file))) || !existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  createReadStream(file).pipe(response);
}

export async function startServer(dir, { port = 4720, sync: syncOptions } = {}) {
  const sync = new Sync(dir, syncOptions);
  await sync.start();
  await sync.refresh({ force: true });
  let lastRequest = Date.now();

  async function api(request, url) {
    const [, , resource, key, action] = url.pathname.split('/').map(decodeURIComponent);
    const { method } = request;
    if (method === 'GET' && resource === 'state') {
      sync.refresh();
      return { revision: revision(dir), sync: sync.state };
    }
    if (method === 'GET' && resource === 'board') {
      return sync.locked(() => {
        const store = new Store(dir);
        return {
          revision: revision(dir),
          sync: sync.state,
          board: store.board,
          cards: store.allCards().map(summary),
          done: store.allCards({ open: false, done: true }).map(summary),
        };
      });
    }
    if (method === 'GET' && resource === 'cards' && key) return sync.locked(() => new Store(dir).card(key));
    if (method === 'POST' && resource === 'sync') {
      await sync.refresh({ force: true });
      return { revision: revision(dir), sync: sync.state };
    }

    const operation = resource === 'cards' && WRITES[`${method} ${key ? action || 'card' : 'cards'}`];
    if (!operation) return null;
    if (sync.readOnly) throw new DandoriError(sync.state.message);
    const input = await body(request);
    return sync.locked(() => {
      const store = new Store(dir);
      const [card, message] = operation(store, key, input);
      store.save();
      sync.changed(`${card.key}: ${message}`);
      return { card, revision: revision(dir), sync: sync.state };
    });
  }

  const server = createServer(async (request, response) => {
    lastRequest = Date.now();
    const json = (status, value) =>
      response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(value));
    response.setHeader('content-security-policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    response.setHeader('x-content-type-options', 'nosniff');
    try {
      // Other sites open in the same browser must not reach the board through DNS rebinding or cross-site requests.
      const { port: actual } = server.address();
      const hosts = [`localhost:${actual}`, `127.0.0.1:${actual}`];
      const { host, origin } = request.headers;
      if (!hosts.includes(host) || (origin && !hosts.includes(origin.replace('http://', '')))) {
        json(403, { error: 'Forbidden' });
        return;
      }
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        const result = await api(request, url);
        json(result ? 200 : 404, result || { error: 'Not found' });
      } else if (request.method !== 'GET') response.writeHead(405).end();
      else if (url.pathname === '/logo.svg') sendFile(response, join(ROOT, 'assets'), 'logo.svg');
      else if (url.pathname.startsWith('/data/')) {
        sendFile(response, join(dir, 'assets'), decodeURIComponent(url.pathname.slice('/data/'.length)), IMAGES);
      } else sendFile(response, join(ROOT, 'web'), url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1)));
    } catch (error) {
      if (!(error instanceof DandoriError)) console.error(error);
      json(error instanceof DandoriError ? 400 : 500, { error: error.message });
    }
  });

  await new Promise((done, fail) => server.once('error', fail).listen(port, '127.0.0.1', done));
  return {
    url: `http://localhost:${server.address().port}`,
    idleFor: () => Date.now() - lastRequest,
    async close() {
      await sync.flush();
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    },
  };
}
