import { PATHS, avatar, h, icon, priorityIcon, projectLogo, typeIcon } from './dom.js';
import { priorityName, t } from './i18n.js';
import { epicsOf, stopReason } from './board.js';
import { confirmRemove, toggleImpediment } from './overlay.js';
import { api, change, column, doneStatus, findCard, move, project, select, setFields, state, stopped } from './state.js';

const when = (date) => new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));

function field(label, control) {
  return h('label', { class: 'field' }, h('span', {}, label), control);
}

function dropdown(card, name, options, { run, mark } = {}) {
  const current = card[name] || '';
  return h(
    'span',
    { class: 'control' },
    mark,
    h(
      'select',
      { 'aria-label': t(name), onchange: (event) => (run || ((value) => setFields(card.key, { [name]: value })))(event.target.value) },
      options.map(([value, text]) => h('option', { value, selected: value === current }, text)),
    ),
  );
}

function textInput(card, name, { multiline = false, label = t(name), format = (value) => value || '', ...props } = {}) {
  const saved = format(card[name]);
  const input = h(multiline ? 'textarea' : 'input', { 'aria-label': label, rows: multiline && 1, ...props, value: saved });
  const save = () => {
    const value = multiline ? input.value.trimEnd() : input.value.trim();
    if (value !== saved) setFields(card.key, { [name]: value });
  };
  input.addEventListener('blur', save);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      input.value = saved;
      input.blur();
    } else if (event.key === 'Enter' && (!multiline || name === 'title' || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      input.blur();
    }
  });
  return input;
}

const related = (title, cards) =>
  cards.length > 0 &&
  h(
    'section',
    {},
    h('h3', {}, title),
    cards.map((card) =>
      h(
        'button',
        { type: 'button', class: 'related', onclick: () => select(card.key) },
        h('span', { class: 'key' }, card.key),
        h('span', { class: 'label' }, card.title),
        h('span', { class: card.status === doneStatus() ? 'pill done' : 'pill' }, column(card.status).name),
      ),
    ),
  );

export function panelView() {
  const card = state.selected;
  const { board } = state;
  const everyCard = [...state.cards, ...state.done];
  const epics = epicsOf(project(card));
  const type = board.types.find((item) => item.id === card.type);
  const note = h('input', { 'aria-label': t('addNote'), placeholder: t('addNote') });
  return [
    h(
      'div',
      { class: 'panel-head' },
      projectLogo(project(card), 22),
      h('span', { class: 'key' }, `${project(card).name} · ${card.key}`),
      h('button', { type: 'button', class: 'ghost end', 'aria-label': t('close'), onclick: () => select(null) }, icon(PATHS.close, { size: 14 })),
    ),
    h(
      'div',
      { class: 'panel-body' },
      textInput(card, 'title', { multiline: true, class: 'title' }),
      stopped(card) &&
        h(
          'div',
          { class: 'stop' },
          icon(PATHS.lock, { size: 14 }),
          h('span', {}, stopReason(card)),
          card.impediment && h('button', { type: 'button', onclick: () => toggleImpediment(card) }, t('resolve')),
        ),
      h(
        'div',
        { class: 'fields' },
        field(t('status'), dropdown(card, 'status', board.columns.map((c) => [c.id, c.name]), { run: (value) => move(card.key, value) })),
        field(t('owner'), dropdown(card, 'owner', [['', t('none')], ...board.owners.map((owner) => [owner, owner])], { mark: card.owner && avatar(board, card.owner, 22) })),
        field(t('priority'), dropdown(card, 'priority', [...(card.priority ? [] : [['', t('none')]]), ...board.priorities.map((p) => [p, priorityName(p)])], { mark: priorityIcon(board.priorities, card.priority) })),
        field(t('type'), dropdown(card, 'type', [...(card.type ? [] : [['', t('none')]]), ...board.types.map((item) => [item.id, item.name])], { mark: typeIcon(type, 18) })),
        field(t('epic'), h('span', { class: 'control' }, textInput(card, 'epic', { list: 'epics' }), h('datalist', { id: 'epics' }, epics.map((epic) => h('option', { value: epic }))))),
        field(t('version'), textInput(card, 'version')),
        field(t('dependencies'), textInput(card, 'dependsOn', { label: t('dependencies'), placeholder: t('dependsHint'), format: (keys) => (keys || []).join(', ') })),
        field(t('link'), h('span', { class: 'control' }, textInput(card, 'link'), /^https?:/.test(card.link) && h('a', { href: card.link, target: '_blank', rel: 'noopener' }, t('openLink')))),
      ),
      related(t('dependencies'), (card.dependsOn || []).map(findCard).filter(Boolean)),
      related(t('frees'), everyCard.filter((c) => c.dependsOn?.includes(card.key))),
      h('section', {}, h('h3', {}, t('notes')), textInput(card, 'notes', { multiline: true, class: 'notes' })),
      h(
        'section',
        {},
        h('h3', {}, t('activity')),
        h(
          'form',
          {
            onsubmit: async (event) => {
              event.preventDefault();
              if (!note.value.trim()) return;
              const text = note.value;
              note.disabled = true;
              note.blur();
              if (!(await change(() => api.post(`cards/${card.key}/note`, { text })))) note.disabled = false;
            },
          },
          note,
        ),
        h(
          'ol',
          { class: 'log' },
          (card.log || []).toReversed().map((entry) => h('li', { class: entry.kind }, h('span', {}, entry.text), h('time', { datetime: entry.at }, when(entry.at)))),
        ),
      ),
    ),
    h(
      'div',
      { class: 'panel-foot' },
      h('span', { class: 'shortcuts' }, t('panelShortcuts', { n: board.columns.length })),
      h('button', { type: 'button', class: 'end remove', onclick: () => confirmRemove(card) }, icon(PATHS.trash, { size: 13 }), t('delete')),
    ),
  ];
}
