import { PATHS, avatar, h, icon, priorityIcon, projectLogo, typeIcon } from './dom.js';
import { priorityName, t } from './i18n.js';
import { openMenu } from './overlay.js';
import { parseQuickAdd } from './quickadd.js';
import {
  activeProjects, api, change, columnCards, doneStatus, filtering, move, notify, project, remember, select, state, stopped, toast, visible, waitingFor,
} from './state.js';

const DAY = 86400000;
const RECENT = 10;
const OLD = 30;
const marker = h('div', { class: 'drop-marker', 'aria-hidden': 'true' });
const shows = (name) => !state.hiddenFields.includes(name);

export const epicsOf = (item) =>
  [...new Set([...state.cards, ...state.done].filter((card) => card.epic && (!item || project(card) === item)).map((card) => card.epic))];

const daysSince = (date) => Math.max(0, Math.floor((Date.now() - new Date(date)) / DAY));

export function stopReason(card) {
  if (card.impediment) return t('impeded', { text: card.impediment });
  return t('dependsOn', { text: waitingFor(card).join(', ') });
}

function cardView(card) {
  const { board } = state;
  const type = board.types.find((item) => item.id === card.type);
  const days = daysSince(card.updatedAt);
  return h(
    'article',
    {
      class: state.selected?.key === card.key ? 'card selected' : 'card',
      draggable: matchMedia('(pointer: fine)').matches && 'true',
      tabindex: '0',
      'data-key': card.key,
      'aria-label': `${card.key} ${card.title}`,
      onclick: () => select(card.key),
      ondragstart: (event) => {
        event.dataTransfer.setData('text/plain', card.key);
        event.dataTransfer.effectAllowed = 'move';
        event.currentTarget.classList.add('dragging');
        state.dragging = card.key;
      },
      ondragend: (event) => {
        event.currentTarget.classList.remove('dragging');
        state.dragging = null;
        marker.remove();
        document.querySelectorAll('.column.over').forEach((item) => item.classList.remove('over'));
      },
      oncontextmenu: (event) => {
        event.preventDefault();
        openMenu(card, event.clientX, event.clientY);
      },
    },
    h(
      'div',
      { class: 'card-top' },
      projectLogo(project(card)),
      h('span', { class: 'key' }, card.key),
      h('span', { class: 'end', title: card.priority && priorityName(card.priority) }, priorityIcon(board.priorities, card.priority)),
      h(
        'button',
        {
          type: 'button',
          class: 'ghost touch',
          'aria-label': t('cardMenu', { key: card.key }),
          onclick: (event) => {
            event.stopPropagation();
            openMenu(card, event.clientX, event.clientY);
          },
        },
        icon(PATHS.more),
      ),
    ),
    h('div', { class: 'card-title' }, card.title),
    stopped(card) && h('div', { class: 'stop' }, icon(PATHS.lock, { size: 12 }), h('span', {}, stopReason(card))),
    card.epic && shows('epic') && h('div', { class: 'epic' }, icon(PATHS.flag, { size: 12 }), card.epic),
    h(
      'div',
      { class: 'card-bottom' },
      shows('type') && [typeIcon(type), type?.name],
      (shows('age') || (card.status === doneStatus() && card.version)) && h(
        'span',
        { class: card.status !== doneStatus() && days >= (board.rules?.staleDays ?? OLD) ? 'end old' : 'end' },
        card.status === doneStatus() && card.version ? card.version : days ? t('days', { n: days }) : t('today'),
      ),
      card.owner && shows('owner') && avatar(board, card.owner, 20),
    ),
  );
}

export function openQuickAdd(status = state.board.columns[0].id) {
  state.view = 'board';
  state.quick = { status, text: state.quick?.text || '' };
  notify('view');
  const input = document.querySelector('.quick input');
  input?.scrollIntoView({ block: 'nearest', inline: 'center' });
  input?.focus();
}

function quickAdd(status) {
  const { board, filters } = state;
  const parse = (text) =>
    parseQuickAdd(text, { ...board, projects: activeProjects() }, {
      project: board.projects.find((p) => p.id === filters.project),
      epic: filters.epic,
      epics: epicsOf(),
      priorityName,
    });
  const hint = h('div', { class: 'hint' });
  const input = h('input', { 'aria-label': t('newCard'), placeholder: t('quickPlaceholder'), value: state.quick.text });
  const close = () => {
    state.quick = null;
    notify('view');
  };
  const update = () => {
    state.quick.text = input.value;
    const found = parse(input.value);
    const target = board.projects.find((p) => p.id === found.project);
    const type = board.types.find((item) => item.id === found.type);
    hint.replaceChildren(
      ...(target
        ? [
            h('span', { class: 'chip' }, projectLogo(target, 14), target.name),
            found.priority && h('span', { class: 'chip' }, priorityIcon(board.priorities, found.priority, 12), priorityName(found.priority)),
            type && h('span', { class: 'chip' }, typeIcon(type, 12), type.name),
            found.owner && h('span', { class: 'chip' }, `@${found.owner}`),
            found.epic && h('span', { class: 'chip' }, `~${found.epic}`),
            found.dependsOn && h('span', { class: 'chip' }, t('dependsOn', { text: found.dependsOn })),
            h('span', {}, t('quickCreate')),
          ].filter(Boolean)
        : [t('quickProject', { example: activeProjects()[0]?.id })]),
    );
  };
  input.addEventListener('input', update);
  update();
  return h(
    'form',
    {
      class: 'quick',
      onsubmit: async (event) => {
        event.preventDefault();
        const found = parse(input.value);
        if (!found.project || !found.title) return;
        const card = await change(() => api.post('cards', { ...found, status }));
        if (!card) return;
        if (state.quick) state.quick.text = '';
        notify('view');
        document.querySelector('.quick input')?.focus();
        toast(t('created', { key: card.key }));
      },
      onkeydown: (event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        close();
      },
      onfocusout: (event) => {
        if (!input.value && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
      },
    },
    input,
    hint,
    h('div', { class: 'touch quick-buttons' }, h('button', { type: 'button', class: 'button', onclick: close }, t('cancel')), h('button', { class: 'button primary' }, t('create'))),
  );
}

function toggleColumn(id) {
  state.collapsed = state.collapsed.includes(id) ? state.collapsed.filter((item) => item !== id) : [...state.collapsed, id];
  remember('collapsed', state.collapsed);
  notify('view');
}

// Cards hidden by a filter keep their place: the end of what is on screen may not be the end of the column.
function droppedBefore(status, dragged) {
  const isCard = (item) => item.matches('.card:not(.dragging)');
  const cards = columnCards(status).filter((card) => card.key !== dragged);
  const around = [...marker.parentElement.children];
  const at = around.indexOf(marker);
  const below = around.slice(at).find(isCard);
  if (below) return below.dataset.key;
  const above = around.slice(0, at).findLast(isCard);
  return above ? (cards[cards.findIndex((card) => card.key === above.dataset.key) + 1]?.key ?? null) : null;
}

function columnView(column, cards) {
  const isDone = column.id === doneStatus();
  const shown = isDone ? cards.slice(0, RECENT) : cards;
  const over = column.limit > 0 && state.cards.filter((card) => card.status === column.id).length > column.limit;
  const drop = {
    'data-column': column.id,
    'aria-label': column.name,
    ondragover: (event) => {
      event.preventDefault();
      event.currentTarget.classList.add('over');
      if (isDone || state.collapsed.includes(column.id)) return;
      const below = [...event.currentTarget.querySelectorAll('.card:not(.dragging)')].find((item) => {
        const { top, height } = item.getBoundingClientRect();
        return event.clientY < top + height / 2;
      });
      if (below) below.before(marker);
      else event.currentTarget.append(marker);
    },
    ondragleave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        event.currentTarget.classList.remove('over');
        marker.remove();
      }
    },
    ondrop: (event) => {
      event.preventDefault();
      const key = event.dataTransfer.getData('text/plain');
      move(key, column.id, event.currentTarget.contains(marker) ? droppedBefore(column.id, key) : undefined);
    },
  };
  const count = h('span', { class: over ? 'count over-limit' : 'count' }, cards.length);
  if (state.collapsed.includes(column.id)) {
    return h(
      'section',
      { class: 'column collapsed', ...drop },
      h('button', { type: 'button', 'aria-label': t('expand', { name: column.name }), onclick: () => toggleColumn(column.id) }, count, h('span', { class: 'vertical' }, column.name)),
    );
  }
  return h(
    'section',
    { class: 'column', ...drop },
    h(
      'div',
      { class: 'column-head' },
      h('h2', {}, column.name),
      count,
      h('span', { class: 'end' }, column.limit > 0 && t('limit', { n: column.limit })),
      h('button', { type: 'button', class: 'ghost', 'aria-label': t('collapse', { name: column.name }), onclick: () => toggleColumn(column.id) }, icon(PATHS.left, { size: 12 })),
    ),
    !isDone &&
      (state.quick?.status === column.id
        ? quickAdd(column.id)
        : h('button', { type: 'button', class: 'add', onclick: () => openQuickAdd(column.id) }, icon(PATHS.plus, { size: 13 }), t('quickHint'))),
    shown.map(cardView),
    isDone &&
      cards.length > shown.length &&
      h('button', { type: 'button', class: 'more', onclick: () => { state.view = 'done'; notify('view'); } }, t('seeFinished', { n: cards.length })),
  );
}

export function boardView() {
  const { columns } = state.board;
  const open = visible(state.cards);
  const done = visible(state.done).toSorted((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const widths = columns.map((c) => (state.collapsed.includes(c.id) ? '48px' : 'minmax(216px, 1fr)')).join(' ');
  const phoneWidths = columns.map((c) => (state.collapsed.includes(c.id) ? '48px' : '86vw')).join(' ');
  const amount = (c) => (c.id === doneStatus() ? done : open.filter((card) => card.status === c.id)).length;
  return [
    h(
      'div',
      { class: 'column-tabs' },
      columns.map((c) =>
        h(
          'button',
          { type: 'button', class: 'button', onclick: () => document.querySelector(`[data-column="${c.id}"]`).scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) },
          c.name,
          h('span', { class: 'count' }, amount(c)),
        ),
      ),
    ),
    filtering() &&
      !open.length &&
      !done.length &&
      h('div', { class: 'empty-state' }, t('noCards'), h('button', { type: 'button', class: 'button', onclick: clearFilters }, t('clear'))),
    h(
      'div',
      { class: 'columns', style: { '--columns': widths, '--phone-columns': phoneWidths } },
      columns.map((column) => columnView(column, column.id === doneStatus() ? done : visible(columnCards(column.id)))),
    ),
  ].filter(Boolean);
}

export function clearFilters() {
  Object.assign(state.filters, { project: null, type: null, priority: null, owner: null, epic: null, stopped: false, text: '' });
  notify('view');
}
