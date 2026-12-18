import { arrange } from './order.js';
import { h } from './dom.js';
import { t } from './i18n.js';

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(`dandori.${key}`)) ?? fallback;
  } catch {
    return fallback;
  }
};

export const remember = (key, value) => {
  try {
    localStorage.setItem(`dandori.${key}`, JSON.stringify(value));
  } catch {
    // Private windows may refuse storage. The board still works, it only forgets the preference.
  }
};

export const state = {
  board: null,
  cards: [],
  done: [],
  view: 'board',
  selected: null,
  filters: { project: null, type: null, priority: null, owner: null, epic: null, stopped: false, text: '' },
  theme: read('theme', 'graphite'),
  collapsed: read('collapsed', []),
  density: read('density', 'comfortable'),
  hiddenFields: read('hiddenFields', []),
  menuOpen: false,
  allProjects: false,
  quick: null,
};

const listeners = new Set();
export const onChange = (listener) => listeners.add(listener);
export const notify = (reason) => listeners.forEach((listener) => listener(reason));

async function request(method, path, data) {
  let response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: data && { 'content-type': 'application/json' },
      body: data && JSON.stringify(data),
    });
  } catch {
    state.sync = { status: 'gone' };
    notify('sync');
    throw new Error(t('serverGone'));
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, data = {}) => request('POST', path, data),
  patch: (path, data) => request('PATCH', path, data),
  put: (path, data) => request('PUT', path, data),
  delete: (path) => request('DELETE', path, {}),
};

export async function load() {
  Object.assign(state, await api.get('board'));
}

export async function reload() {
  await load();
  if (state.selected) {
    const found = findCard(state.selected.key);
    if (found) state.selected = await api.get(`cards/${found.key}`);
    else closePanel();
  }
  notify('cards');
}

export const project = (card) => state.board.projects.find((p) => card.key.startsWith(`${p.key}-`));
export const column = (id) => state.board.columns.find((c) => c.id === id);
export const doneStatus = () => state.board.columns.at(-1).id;
export const findCard = (key) => state.cards.find((c) => c.key === key) || state.done.find((c) => c.key === key);
export const waitingFor = (card) => (card.dependsOn || []).filter((key) => findCard(key)?.status !== doneStatus());
export const stopped = (card) => card.status !== doneStatus() && Boolean(card.impediment || waitingFor(card).length);

export const activeProjects = () => state.board.projects.filter((item) => !item.archived);
export const columnCards = (status) => arrange(state.cards.filter((card) => card.status === status), state.board.priorities);

export const filtering = () => Object.values(state.filters).some(Boolean);

export function visible(cards) {
  const { project: id, type, priority, owner, epic, stopped: onlyStopped, text } = state.filters;
  const wanted = text.trim().toLowerCase();
  return cards.filter(
    (card) =>
      (id ? project(card).id === id : !project(card).archived || card.status === doneStatus()) &&
      (!epic || card.epic === epic) &&
      (!type || card.type === type) &&
      (!priority || card.priority === priority) &&
      (!owner || card.owner === owner) &&
      (!onlyStopped || stopped(card)) &&
      (!wanted || `${card.key} ${card.title} ${card.epic || ''}`.toLowerCase().includes(wanted)),
  );
}

let toastTimer;
export function toast(text, { error = false, action, extra } = {}) {
  const box = document.getElementById('toast');
  clearTimeout(toastTimer);
  const hide = () => box.replaceChildren();
  box.replaceChildren(
    h(
      'div',
      { class: error ? 'toast error' : 'toast' },
      h('span', {}, text),
      extra && extra(hide),
      action && h('button', { type: 'button', onclick: () => { hide(); action.run(); } }, action.label),
    ),
  );
  const wait = () => {
    toastTimer = setTimeout(() => (box.contains(document.activeElement) ? wait() : hide()), error || extra ? 9000 : 5000);
  };
  wait();
}

export async function attempt(task) {
  try {
    return await task();
  } catch (error) {
    toast(error.message, { error: true });
    return null;
  }
}

// Keeps the full card that the server returned, so the screen never shows a change that was not saved.
function apply({ card, revision, sync }) {
  state.cards = state.cards.filter((c) => c.key !== card.key);
  state.done = state.done.filter((c) => c.key !== card.key);
  (card.status === doneStatus() ? state.done : state.cards).push(card);
  Object.assign(state, { revision, sync });
  if (state.selected?.key === card.key) state.selected = card;
  notify('cards');
  return card;
}

export const change = (task) => attempt(async () => apply(await task()));

// For operations that touch more than one card.
export const changeMany = (task) =>
  attempt(async () => {
    const result = await task();
    await reload();
    return result;
  });
export const setFields = (key, fields) => change(() => api.patch(`cards/${key}`, fields));

const nextKey = (card) => {
  const cards = columnCards(card.status);
  return cards[cards.indexOf(card) + 1]?.key ?? null;
};

// "before" is the key of the next card, null for the end of the column, or undefined to follow the priority.
export async function move(key, status, before) {
  const card = findCard(key);
  if (!card) return;
  if (card.status === status) {
    if (before === undefined || before === nextKey(card) || before === key) return;
    await changeMany(() => api.post(`cards/${key}/move`, { status, before }));
    return;
  }
  const previous = { status: card.status, before: card.rank === undefined ? undefined : nextKey(card) };
  const send = (target) => () => api.post(`cards/${key}/move`, target);
  const save = (target) => (target.before === undefined ? change(send(target)) : changeMany(send(target)));
  if (!(await save({ status, before }))) return;
  const moved = findCard(key);
  const askVersion = (hide) => {
    const input = h('input', { 'aria-label': t('version'), placeholder: t('versionQuestion'), value: moved.version || '' });
    return h(
      'form',
      {
        onsubmit: (event) => {
          event.preventDefault();
          if (input.value.trim() !== (moved.version || '')) setFields(key, { version: input.value.trim() });
          hide();
        },
      },
      input,
      h('button', {}, t('save')),
    );
  };
  toast(t('moved', { key, status: column(status).name }), {
    action: { label: t('undo'), run: () => save(previous) },
    extra: status === doneStatus() && state.board.rules?.askVersion !== false && askVersion,
  });
}

export function shift(card, step) {
  const cards = columnCards(card.status);
  const index = cards.indexOf(cards.find((item) => item.key === card.key));
  const target = step === 'first' ? 0 : index + step;
  if (index < 0 || target < 0 || target >= cards.length || target === index) return null;
  return move(card.key, card.status, (target > index ? cards[target + 1] : cards[target])?.key ?? null);
}

export async function remove(card) {
  const result = await changeMany(() => api.delete(`cards/${card.key}`));
  if (!result) return;
  toast(t('deleted', { key: card.key }), {
    action: { label: t('undo'), run: () => changeMany(() => api.post('restore', result.removed)) },
  });
}

export const setImpediment = (key, reason) => change(() => api.post(`cards/${key}/impediment`, { reason }));

function closePanel() {
  state.selected = null;
  history.replaceState(null, '', location.pathname);
}

async function show(key) {
  const card = key && (await attempt(() => api.get(`cards/${key}`)));
  state.selected = card || null;
  notify('selection');
}

// The open card is part of the address, so the back button of a phone closes it.
export async function select(key) {
  if (key) {
    const address = `#${key}`;
    if (state.selected) history.replaceState(history.state, '', address);
    else history.pushState({ opened: true }, '', address);
    await show(key);
  } else if (history.state?.opened) history.back();
  else {
    closePanel();
    notify('selection');
  }
}

const addressKey = () => (/^#[A-Z][A-Z0-9]+-\d+$/.test(location.hash) ? location.hash.slice(1) : null);
export const followAddress = () => show(addressKey());
