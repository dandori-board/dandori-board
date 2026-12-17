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
  filters: { project: null, type: null, priority: null, owner: null, stopped: false, text: '' },
  theme: read('theme', 'graphite'),
  collapsed: read('collapsed', []),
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
};

export async function load() {
  Object.assign(state, await api.get('board'));
}

export const project = (card) => state.board.projects.find((p) => card.key.startsWith(`${p.key}-`));
export const column = (id) => state.board.columns.find((c) => c.id === id);
export const doneStatus = () => state.board.columns.at(-1).id;
export const findCard = (key) => state.cards.find((c) => c.key === key) || state.done.find((c) => c.key === key);
export const waitingFor = (card) => (card.dependsOn || []).filter((key) => findCard(key)?.status !== doneStatus());
export const stopped = (card) => card.status !== doneStatus() && Boolean(card.impediment || waitingFor(card).length);

export const filtering = () => Object.values(state.filters).some(Boolean);

export function visible(cards) {
  const { project: id, type, priority, owner, stopped: onlyStopped, text } = state.filters;
  const wanted = text.trim().toLowerCase();
  return cards.filter(
    (card) =>
      (!id || project(card).id === id) &&
      (!type || card.type === type) &&
      (!priority || card.priority === priority) &&
      (!owner || card.owner === owner) &&
      (!onlyStopped || stopped(card)) &&
      (!wanted || `${card.key} ${card.title} ${card.epic || ''}`.toLowerCase().includes(wanted)),
  );
}

export function byPriority(cards) {
  const { priorities } = state.board;
  const rank = (card) => (priorities.indexOf(card.priority) + priorities.length + 1) % (priorities.length + 1);
  return cards.toSorted((a, b) => rank(a) - rank(b));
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
export const setFields = (key, fields) => change(() => api.patch(`cards/${key}`, fields));

export async function move(key, status) {
  const card = findCard(key);
  if (!card || card.status === status) return;
  const previous = card.status;
  const moved = await change(() => api.post(`cards/${key}/move`, { status }));
  if (!moved) return;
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
    action: { label: t('undo'), run: () => change(() => api.post(`cards/${key}/move`, { status: previous })) },
    extra: status === doneStatus() && askVersion,
  });
}

export const setImpediment = (key, reason) => change(() => api.post(`cards/${key}/impediment`, { reason }));

export async function select(key) {
  if (!key) {
    state.selected = null;
    notify('selection');
    return;
  }
  const card = await attempt(() => api.get(`cards/${key}`));
  if (!card) return;
  state.selected = card;
  notify('selection');
}
