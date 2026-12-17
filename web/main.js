import { boardView, openQuickAdd } from './board.js';
import { PATHS, h, icon, projectLogo } from './dom.js';
import { doneView } from './done.js';
import { priorityName, setLanguage, t } from './i18n.js';
import { closeOverlay, nextOwner, nextPriority, openPalette, overlayOpen, toggleImpediment } from './overlay.js';
import { panelView } from './panel.js';
import { api, attempt, findCard, load, move, notify, onChange, project, remember, select, state, visible } from './state.js';

const POLL = 4000;
const $ = (id) => document.getElementById(id);

const setView = (view) => {
  state.view = view;
  notify('view');
};

function syncStatus() {
  const { status, message } = state.sync || {};
  const text = { saving: 'saving', saved: 'saved', off: 'local', offline: 'offline', error: 'syncError', gone: 'serverGone' }[status];
  return text ? h('div', { class: `sync ${status}`, title: message }, t(text), status === 'error' && h('small', {}, message)) : null;
}

function sidebar() {
  const { board, filters } = state;
  const open = (item) => state.cards.filter((card) => project(card) === item).length;
  const shown = board.projects.filter((item) => state.allProjects || state.view === 'done' || open(item) || filters.project === item.id);
  const areas = [...new Set(shown.map((item) => item.area))];
  const hidden = board.projects.length - shown.length;
  const link = (label, active, run, ...extra) =>
    h('button', { type: 'button', class: active ? 'link active' : 'link', 'aria-pressed': String(active), onclick: run }, ...extra, h('span', { class: 'label' }, label));
  const theme = (id) =>
    h('button', { type: 'button', 'aria-pressed': String(state.theme === id), onclick: () => { state.theme = id; remember('theme', id); notify('view'); } }, t(id));
  return [
    h('div', { class: 'brand' }, h('img', { src: '/logo.svg', alt: '', width: 28, height: 28 }), board.name),
    h('div', {}, link(t('board'), state.view === 'board', () => setView('board')), link(t('finished'), state.view === 'done', () => setView('done'))),
    h('div', {}, link(t('allProjects'), !filters.project, () => { filters.project = null; notify('view'); })),
    areas.map((area) =>
      h(
        'div',
        {},
        area && h('h3', {}, area),
        shown
          .filter((item) => item.area === area)
          .map((item) => {
            const active = filters.project === item.id;
            const button = link(item.name, active, () => { filters.project = active ? null : item.id; notify('view'); }, projectLogo(item));
            button.append(h('span', { class: 'key' }, state.view === 'done' ? state.done.filter((card) => project(card) === item).length : open(item)));
            return button;
          }),
      ),
    ),
    state.view === 'board' &&
      (hidden > 0 || state.allProjects) &&
      h('button', { type: 'button', class: 'link quiet', onclick: () => { state.allProjects = !state.allProjects; notify('view'); } }, state.allProjects ? t('hideProjects') : t('idleProjects', { n: hidden })),
    h('div', { class: 'bottom' }, syncStatus(), h('h3', {}, t('theme')), h('div', { class: 'segmented', role: 'group', 'aria-label': t('theme') }, theme('graphite'), theme('paper'))),
  ].flat(2).filter(Boolean);
}

function header() {
  const { board, filters } = state;
  const filter = (name, options) =>
    h(
      'select',
      { 'aria-label': t(name), class: filters[name] ? 'active' : '', onchange: (event) => { filters[name] = event.target.value || null; notify('view'); } },
      h('option', { value: '' }, t(name)),
      options.map(([value, text]) => h('option', { value, selected: filters[name] === value }, text)),
    );
  const search = h('input', {
    id: 'filter', type: 'search', 'aria-label': t('filter'), placeholder: `${t('filter')}  /`, value: filters.text,
    oninput: (event) => { filters.text = event.target.value; notify('filter'); },
  });
  return [
    h('h1', {}, board.projects.find((item) => item.id === filters.project)?.name || t('allProjects')),
    h('span', { class: 'quiet', id: 'count' }, state.view === 'board' && t('open', { n: visible(state.cards).length })),
    search,
    h('button', { type: 'button', class: 'button', onclick: () => openPalette({ newCard: openQuickAdd }) }, icon(PATHS.search, { size: 14 }), h('kbd', {}, 'Ctrl K')),
    h(
      'div',
      { class: 'end filters' },
      filter('type', board.types.map((type) => [type.id, type.name])),
      filter('priority', board.priorities.map((priority) => [priority, priorityName(priority)])),
      filter('owner', board.owners.map((owner) => [owner, owner])),
      state.view === 'board' && h('button', { type: 'button', class: filters.stopped ? 'button active' : 'button', 'aria-pressed': String(filters.stopped), onclick: () => { filters.stopped = !filters.stopped; notify('view'); } }, t('stopped')),
      h('button', { type: 'button', class: 'button primary', onclick: () => openQuickAdd() }, t('newCard'), h('kbd', {}, 'C')),
    ),
  ].filter(Boolean);
}

function content() {
  const focused = document.activeElement?.closest?.('.card')?.dataset.key;
  const box = $('content');
  const sameView = box.className === state.view;
  const positions = [box, ...box.querySelectorAll('.column')].map((item) => [item.dataset.column, item.scrollLeft, item.scrollTop]);
  const opened = [...document.querySelectorAll('details')].map((item) => item.open);
  box.className = state.view;
  box.replaceChildren(...(state.view === 'board' ? boardView() : doneView()));
  const details = [...document.querySelectorAll('details')];
  if (opened.length === details.length) details.forEach((item, index) => (item.open = opened[index]));
  for (const [id, left, top] of positions) {
    const item = id ? box.querySelector(`[data-column="${id}"]`) : box;
    item?.scrollTo(sameView ? left : 0, sameView ? top : 0);
  }
  if (focused) document.querySelector(`.card[data-key="${focused}"]`)?.focus();
}

function panel() {
  const box = $('panel');
  const scroll = box.querySelector('.panel-body')?.scrollTop;
  const same = box.dataset.key === state.selected?.key;
  box.hidden = !state.selected;
  box.dataset.key = state.selected?.key || '';
  box.replaceChildren(...(state.selected ? panelView() : []));
  if (same && scroll) box.querySelector('.panel-body').scrollTop = scroll;
}

const typing = () => document.activeElement?.matches('input, textarea, select');

onChange((reason) => {
  document.documentElement.dataset.theme = state.theme;
  if (reason === 'sync') {
    document.querySelector('.sync')?.remove();
    const status = syncStatus();
    if (status) document.querySelector('.bottom')?.prepend(status);
    return;
  }
  if (reason !== 'filter') $('sidebar').replaceChildren(...sidebar());
  if (reason === 'filter') $('count').textContent = t('open', { n: visible(state.cards).length });
  else if (reason !== 'selection' && document.activeElement?.id !== 'filter') $('header').replaceChildren(...header());
  if (!(reason === 'cards' && state.quick && document.activeElement?.closest('.quick'))) content();
  if (reason === 'selection' || (reason === 'cards' && !$('panel').contains(document.activeElement))) panel();
  else if (reason === 'cards' && state.selected && !document.activeElement.matches('#panel input, #panel textarea')) panel();
});

async function poll() {
  if (document.hidden) return;
  let next;
  try {
    next = await api.get('state');
  } catch {
    return;
  }
  const changedSync = JSON.stringify(next.sync) !== JSON.stringify(state.sync);
  state.sync = next.sync;
  if (next.revision !== state.revision && !state.dragging && !overlayOpen() && !typing()) {
    await load();
    const selected = state.selected && findCard(state.selected.key);
    if (selected && selected.updatedAt !== state.selected.updatedAt) state.selected = await api.get(`cards/${selected.key}`);
    notify('cards');
  } else if (changedSync) notify('sync');
}

function focusCard(event) {
  const columns = [...document.querySelectorAll('.column')].map((item) => [...item.querySelectorAll('.card')]).filter((items) => items.length);
  if (!columns.length) return;
  const column = columns.findIndex((items) => items.includes(document.activeElement));
  let target = columns[0][0];
  if (column >= 0) {
    const row = columns[column].indexOf(document.activeElement);
    const sideways = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const next = sideways ? columns[column + sideways] : columns[column];
    if (!next) return;
    target = next[Math.min(Math.max(row + ({ ArrowUp: -1, ArrowDown: 1 }[event.key] || 0), 0), next.length - 1)];
  }
  event.preventDefault();
  target.focus();
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

let goPressed = 0;
document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'k') {
    event.preventDefault();
    if (overlayOpen()) closeOverlay();
    else openPalette({ newCard: openQuickAdd });
    return;
  }
  if (event.key === 'Escape') {
    if (overlayOpen()) closeOverlay();
    else if (typing()) document.activeElement.blur();
    else if (state.selected) select(null);
    return;
  }
  if (overlayOpen() || typing() || event.ctrlKey || event.metaKey || event.altKey) return;
  if (Date.now() - goPressed < 1000) {
    goPressed = 0;
    const view = { b: 'board', d: 'done' }[key];
    if (view) setView(view);
    return;
  }
  if (key === 'g') goPressed = Date.now();
  else if (key === 'c') { event.preventDefault(); openQuickAdd(); }
  else if (key === '/') { event.preventDefault(); $('filter').focus(); }
  else if (key.startsWith('arrow')) { if (!$('panel').contains(document.activeElement)) focusCard(event); }
  else {
    const focused = document.activeElement?.closest('.card')?.dataset.key;
    const card = findCard(focused || state.selected?.key);
    if (!card) return;
    const status = state.board.columns[Number(key) - 1];
    if (status) move(card.key, status.id);
    else if (key === 'enter' && focused) select(card.key);
    else if (key === 'i') { event.preventDefault(); toggleImpediment(card); }
    else if (key === 'r') nextOwner(card);
    else if (key === 'p') nextPriority(card);
    else if (key === 'e' && state.selected) { event.preventDefault(); document.querySelector('#panel .title').focus(); }
  }
});

await attempt(async () => {
  await load();
  setLanguage(state.board.language);
  document.title = state.board.name;
  notify('view');
  setInterval(poll, POLL);
  document.addEventListener('visibilitychange', poll);
});
