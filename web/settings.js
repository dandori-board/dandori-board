import { PATHS, avatar, h, icon, projectLogo } from './dom.js';
import { LANGUAGES, setLanguage, t } from './i18n.js';
import { openDialog } from './overlay.js';
import { api, attempt, notify, reload, remember, state } from './state.js';

const IMAGE_SIZE = 128;
const CARD_FIELDS = ['epic', 'type', 'age', 'owner'];

async function send(task) {
  const result = await attempt(task);
  if (result) Object.assign(state, { board: result.board, revision: result.revision, sync: result.sync });
  else await attempt(reload);
  setLanguage(state.board.language);
  notify('view');
}

const save = (changes) => send(() => api.put('board', { previous: state.board, board: { ...state.board, ...changes } }));

const slug = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function newId(name, items) {
  const base = slug(name) || 'item';
  let id = base;
  for (let n = 2; items.some((item) => item.id === id); n += 1) id = `${base}-${n}`;
  return id;
}

const replace = (list, item, changes) => list.map((other) => (other === item ? { ...item, ...changes } : other));
const without = (list, item) => list.filter((other) => other !== item);

function swap(list, index, step) {
  const next = [...list];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
}

async function readImage(file) {
  const image = new Image();
  const reader = new FileReader();
  const loaded = new Promise((done, fail) => {
    reader.onload = () => { image.src = reader.result; };
    reader.onerror = fail;
    image.onload = done;
    image.onerror = fail;
  });
  reader.readAsDataURL(file);
  await loaded.catch(() => { throw new Error(t('badImage')); });
  const canvas = h('canvas', { width: IMAGE_SIZE, height: IMAGE_SIZE });
  const [width, height] = [image.width || IMAGE_SIZE, image.height || IMAGE_SIZE];
  const side = Math.min(width, height);
  canvas.getContext('2d').drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
  return canvas.toDataURL('image/png').split(',')[1];
}

const picture = (name, content, target) =>
  h(
    'label',
    { class: 'picture', title: t('changeImage', { name }) },
    content,
    h('input', {
      type: 'file', accept: 'image/*', 'aria-label': t('changeImage', { name }),
      onchange: async (event) => {
        const [file] = event.target.files;
        const data = file && (await attempt(() => readImage(file)));
        if (data) await send(() => api.post('images', { ...target, data }));
      },
    }),
  );

const input = (label, value, onsave, props = {}) =>
  h('input', {
    'aria-label': label, placeholder: label, ...props, value,
    onchange: (event) => {
      const next = event.target.value.trim();
      if (next === String(value)) return;
      if (!next && !props.optional) event.target.value = value;
      else onsave(next);
    },
    onkeydown: (event) => event.key === 'Enter' && event.target.blur(),
  });

const check = (label, checked, onsave) =>
  h('label', { class: 'check' }, h('input', { type: 'checkbox', checked, onchange: (event) => onsave(event.target.checked) }), label);

const button = (label, path, run, disabled = false) =>
  h('button', { type: 'button', class: 'ghost', 'aria-label': label, title: label, disabled, onclick: run }, icon(path, { size: 14 }));

const orderButtons = (name, list, index, onsave, last = list.length - 1) => [
  button(t('moveUp', { name }), PATHS.up, () => onsave(swap(list, index, -1)), index === 0 || index > last),
  button(t('moveDown', { name }), PATHS.down, () => onsave(swap(list, index, 1)), index >= last),
];

const addButton = (label, run) => h('button', { type: 'button', class: 'button add-item', onclick: run }, icon(PATHS.plus, { size: 13 }), label);

function ask(title, onsave, extra = []) {
  const name = h('input', { 'aria-label': t('name'), placeholder: t('name') });
  openDialog(title, [name, ...extra], { action: t('add'), onsubmit: () => (name.value.trim() ? void onsave(name.value.trim()) : false) });
}

const section = (title, hint, ...content) =>
  h('section', { class: 'settings-section', 'aria-label': title }, h('h2', {}, title), hint && h('p', { class: 'quiet' }, hint), ...content);

const row = (...content) => h('div', { class: 'settings-row' }, ...content);
const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);

function general({ name, language, logo }) {
  return section(
    t('general'),
    null,
    row(picture(name, h('img', { src: logo ? `/data/${logo}` : '/logo.svg', alt: '', width: 36, height: 36 }), { target: 'board' }), input(t('boardName'), name, (value) => save({ name: value }))),
    field(
      t('language'),
      h('select', { 'aria-label': t('language'), onchange: (event) => save({ language: event.target.value }) }, Object.entries(LANGUAGES).map(([id, label]) => h('option', { value: id, selected: id === language }, label))),
    ),
  );
}

function appearance() {
  const set = (name, value) => {
    state[name] = value;
    remember(name, value);
    notify('view');
  };
  const choice = (name, options) =>
    h('div', { class: 'segmented', role: 'group', 'aria-label': t(name) }, options.map((id) => h('button', { type: 'button', 'aria-pressed': String(state[name] === id), onclick: () => set(name, id) }, t(id))));
  return section(
    t('appearance'),
    t('appearanceHint'),
    h('div', { class: 'field' }, h('span', {}, t('theme')), choice('theme', ['graphite', 'paper'])),
    h('div', { class: 'field' }, h('span', {}, t('density')), choice('density', ['comfortable', 'compact'])),
    h(
      'div',
      { class: 'field' },
      h('span', {}, t('cardShows')),
      h('div', { class: 'checks' }, CARD_FIELDS.map((name) =>
        check(t(name), !state.hiddenFields.includes(name), (shown) => set('hiddenFields', shown ? without(state.hiddenFields, name) : [...state.hiddenFields, name])),
      )),
    ),
  );
}

function projects({ projects: list }) {
  const update = (projects) => save({ projects });
  return section(
    t('projects'),
    t('archiveHint'),
    list.map((item, index) =>
      row(
        picture(item.name, projectLogo(item, 32), { target: 'project', id: item.id }),
        input(t('name'), item.name, (name) => update(replace(list, item, { name }))),
        input(t('area'), item.area || '', (area) => update(replace(list, item, { area })), { optional: true, class: 'short' }),
        h('span', { class: 'key' }, item.key),
        orderButtons(item.name, list, index, update),
        h('button', { type: 'button', class: 'button', 'aria-label': `${t(item.archived ? 'unarchive' : 'archive')} ${item.name}`, onclick: () => update(replace(list, item, { archived: item.archived ? undefined : true })) }, t(item.archived ? 'unarchive' : 'archive')),
      ),
    ),
    addButton(t('newProject'), () => {
      const key = h('input', { 'aria-label': t('key'), placeholder: `${t('key')} (WEB)`, maxlength: 10 });
      const area = h('input', { 'aria-label': t('area'), placeholder: t('area') });
      ask(t('newProject'), (name) => {
        const project = { id: newId(name, list), name, key: (key.value.trim() || slug(name).replace(/-/g, '').slice(0, 3)).toUpperCase() };
        return update([...list, area.value.trim() ? { ...project, area: area.value.trim() } : project]);
      }, [key, area]);
    }),
  );
}

function columns({ columns: list }) {
  const update = (columns) => save({ columns });
  const last = list.length - 1;
  return section(
    t('columns'),
    t('columnsHint'),
    list.map((item, index) =>
      row(
        input(t('name'), item.name, (name) => update(replace(list, item, { name }))),
        index !== last && input(t('columnLimit'), item.limit, (limit) => update(replace(list, item, { limit: Number(limit) })), { type: 'number', min: 0, class: 'number', title: t('columnLimit') }),
        orderButtons(item.name, list, index, update, last - 1),
        button(t('remove', { name: item.name }), PATHS.trash, () => update(without(list, item)), index === last),
      ),
    ),
    addButton(t('newColumn'), () => ask(t('newColumn'), (name) => update(list.toSpliced(last, 0, { id: newId(name, list), name, limit: 0 })))),
  );
}

function types({ types: list }) {
  const update = (types) => save({ types });
  return section(
    t('types'),
    null,
    list.map((item, index) =>
      row(
        h('input', { type: 'color', class: 'color', 'aria-label': `${t('color')} ${item.name}`, value: item.color, onchange: (event) => update(replace(list, item, { color: event.target.value })) }),
        input(t('name'), item.name, (name) => update(replace(list, item, { name }))),
        orderButtons(item.name, list, index, update),
        button(t('remove', { name: item.name }), PATHS.trash, () => update(without(list, item)), list.length === 1),
      ),
    ),
    addButton(t('newType'), () => ask(t('newType'), (name) => update([...list, { id: newId(name, list), name, color: '#5f6b76' }]))),
  );
}

function owners(board) {
  const { owners: list, avatars = {} } = board;
  return section(
    t('owners'),
    null,
    list.map((owner) =>
      row(
        picture(owner, avatar(board, owner, 32), { target: 'owner', id: owner }),
        input(t('name'), owner, (to) => send(async () => {
          const result = await api.post('owners', { from: owner, to });
          await reload();
          return result;
        })),
        button(t('remove', { name: owner }), PATHS.trash, () => {
          const { [owner]: removed, ...others } = avatars;
          save({ owners: without(list, owner), avatars: others });
        }, list.length === 1),
      ),
    ),
    addButton(t('newOwner'), () => ask(t('newOwner'), (name) => save({ owners: [...list, name] }))),
  );
}

function rules({ rules: current = {} }) {
  const set = (changes) => save({ rules: { ...current, ...changes } });
  return section(
    t('rules'),
    null,
    h('div', { class: 'field wide' }, h('span', {}, t('staleDays')), input(t('staleDays'), current.staleDays ?? 30, (value) => set({ staleDays: Number(value) }), { type: 'number', min: 1, class: 'number' })),
    check(t('askVersion'), current.askVersion !== false, (askVersion) => set({ askVersion })),
    check(t('blockDependents'), Boolean(current.blockDependents), (blockDependents) => set({ blockDependents })),
  );
}

export const settingsView = () => [general(state.board), appearance(), projects(state.board), columns(state.board), types(state.board), owners(state.board), rules(state.board)];
