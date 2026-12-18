import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { addCard, addNote, check, columnCards, fieldNames, moveCard, openDependencies, removeCard, setFields, setImpediment } from './cards.js';
import { Git } from './git.js';
import { withLockSync } from './lock.js';
import { open } from './open.js';
import { DandoriError, Store, findDataDir, saveDataDir } from './store.js';

const HELP = `dandori <command>

Board
  open                             Open the board in the browser
       --port N --no-browser --stop-when-idle

Read
  projects                         List the projects
  list [project]                   List open cards, one line each
       --status S --owner O --type T --epic E --done --search TEXT
  show KEY [--full]                Show a card with its last 3 log entries (--full: all)
  check                            Look for problems in the data

Write (pulls first, then commits and pushes)
  add PROJECT "TITLE"              --type --priority --status --owner --epic --depends-on --link --notes
  move KEY STATUS                  --version V --note TEXT
  set KEY field=value ...          ${fieldNames.join(', ')}
  note KEY "TEXT"                  Add a note to the log
  impede KEY "REASON"              Mark as impeded
  resolve KEY                      Remove the impediment
  order KEY                        --before KEY, --first or --last in its column
  remove KEY                       Delete a card for good

Setup
  init DIR                         Create a new board from the example
  use DIR                          Remember DIR as the default board
  sync                             Pull and push

Options
  --data DIR   Use this board        --no-sync   Do not touch Git        --json   Print JSON`;

const OPTIONS = {
  status: { type: 'string' },
  owner: { type: 'string' },
  type: { type: 'string' },
  priority: { type: 'string' },
  epic: { type: 'string' },
  'depends-on': { type: 'string' },
  link: { type: 'string' },
  notes: { type: 'string' },
  version: { type: 'string' },
  note: { type: 'string' },
  search: { type: 'string' },
  before: { type: 'string' },
  first: { type: 'boolean' },
  last: { type: 'boolean' },
  data: { type: 'string' },
  port: { type: 'string' },
  done: { type: 'boolean' },
  'no-browser': { type: 'boolean' },
  'stop-when-idle': { type: 'boolean' },
  full: { type: 'boolean' },
  json: { type: 'boolean' },
  'no-sync': { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
};

const same = (a, b) => String(a || '').toLowerCase() === String(b).toLowerCase();

function line(store, card) {
  const waiting = openDependencies(store, card);
  return [
    card.key,
    card.status,
    card.type || '-',
    card.priority || '-',
    card.title,
    card.owner && `@${card.owner}`,
    card.epic && `~${card.epic}`,
    card.version && `v${card.version.replace(/^v/i, '')}`,
    card.impediment && `[impeded: ${card.impediment}]`,
    waiting.length && `[depends on ${waiting.join(', ')}]`,
  ]
    .filter(Boolean)
    .join('  ');
}

function list(store, [projectRef], options) {
  const scope = options.done ? { open: false, done: true } : {};
  const status = options.status && store.status(options.status);
  const project = projectRef && store.project(projectRef);
  const cards = options.done
    ? project ? store.cards(project, scope) : store.allCards(scope)
    : store.board.columns
        .flatMap((column) => columnCards(store, column.id))
        .filter((card) => (project ? card.key.startsWith(`${project.key}-`) : !store.project(card.key.split('-')[0]).archived));
  return cards.filter(
    (card) =>
      (!status || card.status === status) &&
      (!options.owner || same(card.owner, options.owner)) &&
      (!options.type || same(card.type, options.type)) &&
      (!options.epic || same(card.epic, options.epic)) &&
      (!options.search || `${card.title} ${card.notes || ''}`.toLowerCase().includes(options.search.toLowerCase())),
  );
}

function show(store, card, full) {
  const log = card.log || [];
  const entries = full ? log : log.slice(-3);
  return [
    line(store, card),
    card.link && `link: ${card.link}`,
    card.notes && `\n${card.notes}`,
    entries.length && `\nlog (${entries.length} of ${log.length}):`,
    ...entries.map((entry) => `- ${entry.at.slice(0, 10)} ${entry.text}`),
  ]
    .filter(Boolean)
    .join('\n');
}

const parseChanges = (pairs) =>
  Object.fromEntries(
    pairs.map((pair) => {
      const at = pair.indexOf('=');
      if (at < 1) throw new DandoriError(`Expected field=value, got "${pair}"`);
      return [pair.slice(0, at), pair.slice(at + 1)];
    }),
  );

const WRITES = {
  add: (store, [project, title], o) => {
    if (!project || !title) throw new DandoriError('Usage: dandori add PROJECT "TITLE"');
    const card = addCard(store, project, title, { ...o, dependsOn: o['depends-on'] });
    return [card, `${card.key}: add ${card.title}`];
  },
  move: (store, [key, status], o) => {
    if (!key || !status) throw new DandoriError('Usage: dandori move KEY STATUS');
    const card = moveCard(store, key, status, { version: o.version, note: o.note });
    return [card, `${card.key}: move to ${card.status}`];
  },
  set: (store, [key, ...pairs]) => {
    const changes = parseChanges(pairs);
    const card = setFields(store, key, changes);
    return [card, `${card.key}: set ${Object.keys(changes).join(', ')}`];
  },
  note: (store, [key, text]) => {
    const card = addNote(store, key, text);
    return [card, `${card.key}: add note`];
  },
  impede: (store, [key, reason]) => {
    if (!reason) throw new DandoriError('Usage: dandori impede KEY "REASON"');
    const card = setImpediment(store, key, reason);
    return [card, `${card.key}: mark as impeded`];
  },
  resolve: (store, [key]) => {
    const card = setImpediment(store, key, null);
    return [card, `${card.key}: resolve impediment`];
  },
  order: (store, [key], o) => {
    if (!key || [o.before, o.first, o.last].filter(Boolean).length !== 1) {
      throw new DandoriError('Usage: dandori order KEY --before KEY | --first | --last');
    }
    const { status } = store.card(key);
    if (status === store.doneStatus) throw new DandoriError('Finished cards are always sorted by date');
    const others = columnCards(store, status).filter((card) => card !== store.card(key));
    const before = o.before || (o.first && others[0]?.key) || null;
    const card = moveCard(store, key, status, { before });
    return [card, `${card.key}: reorder`];
  },
  remove: (store, [key]) => {
    if (!key) throw new DandoriError('Usage: dandori remove KEY');
    const card = removeCard(store, key);
    return [card, `${card.key}: delete`];
  },
};

function init(target) {
  if (!target) throw new DandoriError('Usage: dandori init DIR');
  const dir = resolve(target);
  if (existsSync(dir) && readdirSync(dir).some((name) => name !== '.git')) {
    throw new DandoriError(`${dir} is not empty`);
  }
  mkdirSync(dir, { recursive: true });
  cpSync(fileURLToPath(new URL('../example', import.meta.url)), dir, { recursive: true });
  return `Board created in ${dir}. Run "dandori use ${dir}" to make it the default.`;
}

// A new card gets another number when someone else used the same one first.
function current(dir, card) {
  const store = new Store(dir);
  const project = store.project(card.key.split('-')[0]);
  const cards = store.cards(project, { open: true, done: true });
  return cards.find((c) => c.createdAt === card.createdAt && c.title === card.title) || store.card(card.key);
}

function write(dir, command, args, options) {
  const git = new Git(dir);
  const sync = !options['no-sync'];
  if (sync) {
    git.assertIdentity();
    git.pull();
  }
  const store = new Store(dir);
  const [card, message] = WRITES[command](store, args, options);
  store.save();
  if (sync) {
    git.commit(message);
    git.push();
  }
  if (command === 'remove') return `${card.key} deleted`;
  const saved = current(dir, card);
  return options.json ? JSON.stringify(saved, null, 2) : line(new Store(dir), saved);
}

export function run(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (error) {
    throw new DandoriError(error.message);
  }
  const { values: options, positionals } = parsed;
  const [command, ...args] = positionals;
  if (!command || options.help) return HELP;
  if (command === 'init') return init(args[0]);
  if (Object.hasOwn(WRITES, command)) {
    const dir = findDataDir(options.data);
    return withLockSync(dir, () => write(dir, command, args, options));
  }

  if (command === 'use') {
    const dir = findDataDir(args[0]);
    saveDataDir(dir);
    return `Default board: ${dir}`;
  }
  const dir = findDataDir(options.data);
  if (command === 'sync') {
    withLockSync(dir, () => {
      const git = new Git(dir);
      git.assertIdentity();
      git.commit('Save pending changes');
      git.pull();
      git.push();
    });
    return 'Synced';
  }
  if (command === 'open') {
    const port = Number(options.port ?? 4720);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new DandoriError(`Invalid port "${options.port}"`);
    return open(dir, {
      port,
      browser: !options['no-browser'],
      stopWhenIdle: options['stop-when-idle'],
      sync: !options['no-sync'],
    });
  }
  const store = new Store(dir);
  if (command === 'projects') {
    return store.board.projects.map((p) => `${p.key}  ${p.id}  ${p.name}  ${store.cards(p).length} open`).join('\n');
  }
  if (command === 'list') {
    const cards = list(store, args, options);
    if (options.json) return JSON.stringify(cards.map(({ log, notes, ...card }) => card), null, 2);
    return cards.map((card) => line(store, card)).join('\n') || 'No cards';
  }
  if (command === 'show') {
    if (!args[0]) throw new DandoriError('Usage: dandori show KEY');
    const card = store.card(args[0]);
    return options.json ? JSON.stringify(card, null, 2) : show(store, card, options.full);
  }
  if (command === 'check') {
    const problems = check(store);
    if (problems.length) throw new DandoriError(problems.join('\n'));
    return 'No problems found';
  }
  throw new DandoriError(`Unknown command "${command}". Run "dandori --help".`);
}
