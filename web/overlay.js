import { PATHS, h, icon, priorityIcon, projectLogo } from './dom.js';
import { priorityName, t } from './i18n.js';
import { activeProjects, columnCards, doneStatus, findCard, move, notify, project, remove, select, setFields, setImpediment, shift, state, toast } from './state.js';

const root = () => document.getElementById('overlay');
let returnFocus;

export const overlayOpen = () => root().childElementCount > 0;

export function closeOverlay() {
  root().replaceChildren();
  returnFocus?.isConnected && returnFocus.focus();
  returnFocus = null;
}

function show(content) {
  returnFocus = document.activeElement;
  root().replaceChildren(h('div', { class: 'backdrop', onclick: closeOverlay }), content);
}

export async function copy(text) {
  await navigator.clipboard.writeText(text);
  toast(t('copied'));
}

export function openDialog(title, fields, { action = t('save'), danger = false, onsubmit }) {
  show(
    h(
      'form',
      {
        class: 'dialog',
        role: 'dialog',
        'aria-label': title,
        onsubmit: (event) => {
          event.preventDefault();
          if (onsubmit() !== false) closeOverlay();
        },
      },
      h('strong', {}, title),
      fields,
      h(
        'div',
        { class: 'dialog-buttons' },
        h('button', { type: 'button', class: 'button', onclick: closeOverlay }, t('cancel')),
        h('button', { class: danger ? 'button danger' : 'button primary' }, action),
      ),
    ),
  );
  root().querySelector('input, select, .dialog-buttons .button:last-child').focus();
}

export const confirmRemove = (card) =>
  openDialog(t('deleteQuestion', { key: card.key }), h('p', {}, card.title), { action: t('delete'), danger: true, onsubmit: () => void remove(card) });

export function askImpediment(card) {
  const input = h('input', { 'aria-label': t('impedeQuestion'), placeholder: t('impedeQuestion'), value: card.impediment || '' });
  show(
    h(
      'form',
      {
        class: 'dialog',
        role: 'dialog',
        'aria-label': t('impede'),
        onsubmit: (event) => {
          event.preventDefault();
          if (!input.value.trim()) return;
          closeOverlay();
          setImpediment(card.key, input.value);
        },
      },
      h('label', {}, `${card.key} · ${t('impedeQuestion')}`, input),
      h('button', { class: 'button primary' }, t('save')),
    ),
  );
  input.focus();
}

export const toggleImpediment = (card) => (card.impediment ? setImpediment(card.key, null) : askImpediment(card));

export const nextOwner = (card) => {
  const options = [...state.board.owners, ''];
  return setFields(card.key, { owner: options[(options.indexOf(card.owner || '') + 1) % options.length] });
};

export const nextPriority = (card) => {
  const { priorities } = state.board;
  return setFields(card.key, { priority: priorities[(priorities.indexOf(card.priority) + 1) % priorities.length] });
};

function arrowKeys(event) {
  const items = [...event.currentTarget.querySelectorAll('button')];
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  items.at((items.indexOf(document.activeElement) + step + items.length) % items.length).focus();
}

export function openMenu(card, x, y) {
  const { board } = state;
  const item = (label, run, { hint, mark, current } = {}) =>
    h(
      'button',
      { type: 'button', role: 'menuitem', disabled: current, onclick: () => { closeOverlay(); run(); } },
      mark,
      label,
      hint && h('kbd', {}, hint),
    );
  const place = columnCards(card.status).findIndex((other) => other.key === card.key);
  const last = place === columnCards(card.status).length - 1;
  const menu = h(
    'div',
    { class: 'menu', role: 'menu', 'aria-label': card.key, onkeydown: arrowKeys },
    h('div', { class: 'menu-title' }, t('moveTo')),
    board.columns.map((column, index) => item(column.name, () => move(card.key, column.id), { hint: index + 1, current: column.id === card.status })),
    card.status !== doneStatus() && [
      h('hr'),
      item(t('toTop'), () => shift(card, 'first'), { current: place === 0 }),
      item(t('up'), () => shift(card, -1), { hint: 'Shift ↑', current: place === 0 }),
      item(t('down'), () => shift(card, 1), { hint: 'Shift ↓', current: last }),
    ],
    h('div', { class: 'menu-title' }, t('priority')),
    board.priorities.map((priority) =>
      item(priorityName(priority), () => setFields(card.key, { priority }), { mark: priorityIcon(board.priorities, priority, 14), current: priority === card.priority }),
    ),
    h('hr'),
    card.status !== doneStatus() && item(card.impediment ? t('resolve') : t('impede'), () => toggleImpediment(card), { hint: 'I' }),
    item(t('copyKey'), () => copy(card.key)),
    /^https?:/.test(card.link) && item(t('openLink'), () => window.open(card.link, '_blank', 'noopener')),
    h('hr'),
    item(t('delete'), () => confirmRemove(card), { mark: icon(PATHS.trash, { size: 14 }) }),
  );
  show(menu);
  const { width, height } = menu.getBoundingClientRect();
  menu.style.setProperty('left', `${Math.min(x, innerWidth - width - 8)}px`);
  menu.style.setProperty('top', `${Math.max(8, Math.min(y, innerHeight - height - 8))}px`);
  menu.querySelector('button:not(:disabled)').focus();
}

export function openPalette({ newCard }) {
  const { board } = state;
  const input = h('input', { 'aria-label': t('palette'), placeholder: t('palette'), role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'results' });
  const results = h('div', { id: 'results', role: 'listbox' });
  let options = [];
  let active = 0;

  const mark = () =>
    options.forEach(({ element }, index) => {
      element.setAttribute('aria-selected', index === active);
      if (index === active) element.scrollIntoView({ block: 'nearest' });
    });
  const choose = (index) => {
    const option = options[index];
    if (!option) return;
    closeOverlay();
    option.run();
  };
  const goTo = (view, id = null) => {
    state.view = view;
    state.filters.project = id;
    state.filters.epic = null;
    notify('view');
  };
  const search = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/);
    const found = (text) => words.every((word) => text.toLowerCase().includes(word));
    const cards = [...state.cards, ...state.done].filter((card) => input.value.trim() && found(`${card.key} ${card.title}`));
    const groups = [
      [t('projects'), activeProjects().filter((p) => found(`${p.key} ${p.name}`)).slice(0, 5).map((p) => ({ mark: projectLogo(p), label: t('goTo', { name: p.name }), run: () => goTo('board', p.id) }))],
      [t('cards'), cards.slice(0, 8).map((card) => ({ mark: projectLogo(project(card)), key: card.key, label: card.title, hint: findCard(card.key).status === doneStatus() && t('finished'), run: () => select(card.key) }))],
      [t('actions'), [
        { label: t('newCard'), hint: 'C', run: newCard },
        { label: t('goTo', { name: t('board') }), hint: 'G B', run: () => goTo('board') },
        { label: t('goTo', { name: t('finished') }), hint: 'G D', run: () => goTo('done') },
        { label: t('goTo', { name: t('epics') }), hint: 'G E', run: () => goTo('epics') },
        { label: t('goTo', { name: t('settings') }), hint: 'G C', run: () => goTo('settings') },
      ].filter(({ label }) => found(label))],
    ];
    options = [];
    active = 0;
    const content = groups.flatMap(([title, items]) =>
      items.length
        ? [
            h('div', { class: 'menu-title' }, title),
            ...items.map((option) => {
              const index = options.length;
              option.element = h(
                'div',
                { role: 'option', onclick: () => choose(index), onpointermove: () => { if (active !== index) { active = index; mark(); } } },
                option.mark,
                option.key && h('span', { class: 'key' }, option.key),
                h('span', { class: 'label' }, option.label),
                option.hint && h('kbd', {}, option.hint),
              );
              options.push(option);
              return option.element;
            }),
          ]
        : [],
    );
    results.replaceChildren(...(content.length ? content : [h('div', { class: 'menu-title' }, t('noResults'))]));
    mark();
  };
  input.addEventListener('input', search);
  input.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && options.length) {
      event.preventDefault();
      active = (active + step + options.length) % options.length;
      mark();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(active);
    }
  });
  show(h('div', { class: 'palette', role: 'dialog', 'aria-label': t('palette') }, input, results));
  search();
  input.focus();
}
