import { openQuickAdd, stopReason } from './board.js';
import { PATHS, h, icon, projectLogo, typeIcon } from './dom.js';
import { t } from './i18n.js';
import { openDialog } from './overlay.js';
import { activeProjects, api, changeMany, column, doneStatus, notify, project, select, state, stopped } from './state.js';

const isDone = (card) => card.status === doneStatus();

// A card goes one step after the last card of the group that it depends on.
export function steps(cards) {
  const group = new Map(cards.map((card) => [card.key, card]));
  const levels = new Map();
  const level = (card, path = new Set()) => {
    if (levels.has(card.key)) return levels.get(card.key);
    if (path.has(card.key)) return 0;
    path.add(card.key);
    const before = (card.dependsOn || []).filter((key) => group.has(key)).map((key) => level(group.get(key), path) + 1);
    const value = Math.max(0, ...before);
    levels.set(card.key, value);
    return value;
  };
  const result = [];
  for (const card of cards) (result[level(card)] ||= []).push(card);
  return result.filter(Boolean);
}

export function allEpics(projectId) {
  const cards = [...state.cards, ...state.done];
  return activeProjects()
    .filter((item) => !projectId || item.id === projectId)
    .flatMap((item) =>
      Object.entries(Object.groupBy(cards.filter((card) => card.epic && project(card) === item), (card) => card.epic)).map(([name, items]) => {
        const done = items.filter(isDone).length;
        return { name, project: item, cards: items, done, percent: Math.floor((done / items.length) * 100) };
      }),
    )
    .sort((a, b) => (a.percent === 100) - (b.percent === 100));
}

export const openEpics = (projectId) => allEpics(projectId).filter((epic) => epic.percent < 100);

const cardView = (card) =>
  h(
    'button',
    { type: 'button', class: isDone(card) ? 'step-card finished' : 'step-card', onclick: () => select(card.key) },
    h(
      'span',
      { class: 'card-top' },
      typeIcon(state.board.types.find((type) => type.id === card.type)),
      h('span', { class: 'key' }, card.key),
      h('span', { class: isDone(card) ? 'pill done end' : 'pill end' }, column(card.status).name),
    ),
    h('span', { class: 'card-title' }, card.title),
    stopped(card) && h('span', { class: 'stop' }, icon(PATHS.lock, { size: 12 }), h('span', {}, stopReason(card))),
  );

const flow = (cards) =>
  h(
    'div',
    { class: 'steps' },
    steps(cards).map((items, index) => h('div', { class: 'step' }, h('h3', {}, t('stage', { n: index + 1 })), items.map(cardView))),
  );

function openOnBoard({ project: item, name }, then) {
  Object.assign(state.filters, { project: item.id, epic: name });
  state.view = 'board';
  if (then) then();
  else notify('view');
}

function rename({ project: item, name }) {
  const input = h('input', { 'aria-label': t('epicName'), value: name });
  openDialog(t('epicRename'), [input, h('p', { class: 'quiet' }, t('epicRenameHint'))], {
    onsubmit: () => {
      if (input.value.trim() === name) return;
      if (state.filters.epic === name) state.filters.epic = null;
      changeMany(() => api.post('epics', { project: item.id, from: name, to: input.value }));
    },
  });
}

function create() {
  const projects = h('select', { 'aria-label': t('projects') }, activeProjects().map((item) => h('option', { value: item.id, selected: item.id === state.filters.project }, item.name)));
  const name = h('input', { 'aria-label': t('epicName'), placeholder: t('epicName') });
  openDialog(t('newEpic'), [projects, name], {
    action: t('create'),
    onsubmit: () => {
      if (!name.value.trim()) return false;
      const epic = { project: activeProjects().find((item) => item.id === projects.value), name: name.value.trim() };
      setTimeout(() => openOnBoard(epic, openQuickAdd));
      return true;
    },
  });
}

function epicView(epic) {
  const free = epic.cards.filter((card) => !isDone(card) && !stopped(card)).length;
  return h(
    'section',
    { class: 'epic-group', 'aria-label': epic.name },
    h(
      'div',
      { class: 'epic-head' },
      projectLogo(epic.project, 24),
      h('h2', {}, epic.name),
      h('span', { class: 'quiet' }, epic.project.name),
      h(
        'div',
        { class: 'end epic-buttons' },
        h('button', { type: 'button', class: 'button', onclick: () => rename(epic) }, t('rename')),
        h('button', { type: 'button', class: 'button', onclick: () => openOnBoard(epic) }, t('seeOnBoard')),
        h('button', { type: 'button', class: 'button', onclick: () => openOnBoard(epic, openQuickAdd) }, icon(PATHS.plus, { size: 13 }), t('newCard')),
      ),
    ),
    h(
      'div',
      { class: 'epic-progress' },
      h('progress', { max: epic.cards.length, value: epic.done, 'aria-label': epic.name }),
      h('span', {}, t('epicDone', { done: epic.done, total: epic.cards.length })),
      free > 0 && h('span', { class: 'free' }, t('epicFree', { n: free })),
    ),
    flow(epic.cards),
  );
}

function looseCards(projectId) {
  const loose = state.cards.filter((card) => !card.epic && !project(card).archived && (!projectId || project(card).id === projectId));
  const wanted = new Set(loose.flatMap((card) => card.dependsOn || []));
  return activeProjects()
    .map((item) => [item, loose.filter((card) => project(card) === item && (card.dependsOn || wanted.has(card.key)))])
    .filter(([, cards]) => cards.length);
}

export function epicsView() {
  const epics = allEpics(state.filters.project);
  const loose = looseCards(state.filters.project);
  const button = h('button', { type: 'button', class: 'button', onclick: create }, icon(PATHS.plus, { size: 13 }), t('newEpic'));
  return [
    epics.length
      ? h('div', { class: 'epics-top' }, button)
      : h('div', { class: 'empty-state column' }, h('strong', {}, t('noEpics')), h('span', {}, t('noEpicsHint')), button),
    ...epics.map(epicView),
    loose.length > 0 && h('h3', { class: 'loose' }, t('looseCards')),
    ...loose.map(([item, cards]) => h('section', { class: 'epic-group', 'aria-label': item.name }, h('div', { class: 'epic-head' }, projectLogo(item, 24), h('h2', {}, item.name)), flow(cards))),
  ].filter(Boolean);
}
