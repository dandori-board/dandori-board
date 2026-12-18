import { DandoriError } from './store.js';

const ID = /^[a-z0-9][a-z0-9-]*$/i;
const KEY = /^[A-Z][A-Z0-9]{1,9}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const IMAGE = /^[a-z0-9][a-z0-9-]*\.png$/i;
const IMAGE_LIMIT = 300 * 1024;
const PNG_START = 'iVBORw0KGgo';

const fail = (message) => {
  throw new DandoriError(message);
};

function unique(label, values) {
  const seen = new Set();
  for (const value of values) {
    const key = String(value).toLowerCase();
    if (seen.has(key)) fail(`The ${label} "${value}" is repeated`);
    seen.add(key);
  }
}

function named(label, items) {
  if (!Array.isArray(items) || !items.length) fail(`There must be at least one ${label}`);
  for (const item of items) {
    if (!ID.test(item.id)) fail(`Invalid ${label} id "${item.id}"`);
    if (!item.name?.trim()) fail(`A ${label} needs a name`);
  }
  unique(label, items.map((item) => item.id));
  unique(label, items.map((item) => item.name));
}

const image = (value) => value === undefined || IMAGE.test(value) || fail(`Invalid image "${value}"`);

function validate(store, board) {
  if (!board.name?.trim()) fail('The board needs a name');
  named('column', board.columns);
  if (board.columns.length < 2) fail('There must be at least two columns');
  named('type', board.types);
  named('project', board.projects);
  for (const { limit } of board.columns) if (!Number.isInteger(limit) || limit < 0) fail('A limit must be zero or more');
  for (const { color, name } of board.types) if (!COLOR.test(color)) fail(`Invalid color for ${name}`);
  for (const { key, logo } of board.projects) {
    if (!KEY.test(key)) fail(`Invalid project key "${key}". Use 2 to 10 capital letters or numbers.`);
    image(logo);
  }
  unique('project key', board.projects.map((project) => project.key));
  if (!board.owners?.length || board.owners.some((owner) => !owner.trim())) fail('An owner needs a name');
  unique('owner', board.owners);
  const { staleDays = 1 } = board.rules || {};
  if (!Number.isInteger(staleDays) || staleDays < 1) fail('The number of days must be one or more');
  Object.values(board.avatars || {}).forEach(image);
  image(board.logo);

  if (board.columns.at(-1).id !== store.doneStatus) fail('The last column is always the finished one');
  const cards = store.allCards({ open: true, done: true });
  const used = (label, name, allowed) => {
    const lost = cards.find((card) => card[name] && !allowed.includes(card[name]));
    if (lost) fail(`The ${label} "${lost[name]}" is still used by ${lost.key}`);
  };
  used('column', 'status', board.columns.map((column) => column.id));
  used('type', 'type', board.types.map((type) => type.id));
  used('owner', 'owner', board.owners);
  used('priority', 'priority', board.priorities);
  for (const project of store.board.projects) {
    const next = board.projects.find((item) => item.id === project.id);
    if ((!next || next.key !== project.key) && store.cards(project, { open: true, done: true }).length) {
      fail(`${project.name} still has cards, so it cannot be removed or change its key`);
    }
  }
}

export function updateBoard(store, { previous, board }) {
  if (JSON.stringify(previous) !== JSON.stringify(store.board)) {
    fail('The settings changed somewhere else. They were reloaded, try again.');
  }
  validate(store, board);
  store.setBoard(board);
  return board;
}

export function renameOwner(store, from, to) {
  const { board } = store;
  if (!board.owners.includes(from)) fail(`Unknown owner "${from}"`);
  const name = to?.trim();
  if (!name) fail('An owner needs a name');
  const { [from]: avatar, ...avatars } = board.avatars || {};
  const next = { ...board, owners: board.owners.map((owner) => (owner === from ? name : owner)), avatars: avatar ? { ...avatars, [name]: avatar } : avatars };
  unique('owner', next.owners);
  for (const card of store.allCards({ open: true, done: true })) {
    if (card.owner !== from) continue;
    card.owner = name;
    store.update(card);
  }
  store.setBoard(next);
  return next;
}

export function saveImage(store, { target, id, data }) {
  if (typeof data !== 'string' || !data.startsWith(PNG_START)) fail('The image must be a PNG');
  if (data.length * 0.75 > IMAGE_LIMIT) fail('The image is too large');
  const { board } = store;
  // A new name on every change keeps browsers from showing the old picture.
  const name = `${target}-${String(id || 'board').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image'}-${Date.now().toString(36)}.png`;
  if (target === 'project') {
    const project = store.project(id);
    store.setBoard({ ...board, projects: board.projects.map((item) => (item === project ? { ...item, logo: name } : item)) });
  } else if (target === 'owner') {
    if (!board.owners.includes(id)) fail(`Unknown owner "${id}"`);
    store.setBoard({ ...board, avatars: { ...board.avatars, [id]: name } });
  } else if (target === 'board') store.setBoard({ ...board, logo: name });
  else fail(`Unknown image target "${target}"`);
  store.images.set(`assets/${name}`, data);
  return store.board;
}
