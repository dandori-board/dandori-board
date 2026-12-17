import { DandoriError } from './store.js';

export const openDependencies = (store, card) =>
  (card.dependsOn || []).filter((key) => store.card(key).status !== store.doneStatus);

const stamp = () => new Date().toISOString();

const record = (card, kind, text) => {
  const at = stamp();
  card.log = [...(card.log || []), { at, kind, text }];
  card.updatedAt = at;
};

const oneOf = (label, allowed, value) => {
  const found = allowed.find((item) => item.toLowerCase() === String(value).toLowerCase());
  if (!found) throw new DandoriError(`Unknown ${label} "${value}". Known: ${allowed.join(', ')}`);
  return found;
};

function dependencies(store, value, ownKey) {
  const keys = value ? String(value).split(',').map((key) => store.card(key.trim()).key) : [];
  const reaches = (key, seen = new Set()) => {
    if (key === ownKey) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return (store.card(key).dependsOn || []).some((next) => reaches(next, seen));
  };
  const cyclic = ownKey && keys.find((key) => reaches(key));
  if (cyclic) throw new DandoriError(`${ownKey} cannot depend on ${cyclic}: it would create a cycle`);
  return keys;
}

const FIELDS = {
  title: (store, value) => {
    if (!String(value).trim()) throw new DandoriError('The title cannot be empty');
    return String(value).trim();
  },
  type: (store, value) => oneOf('type', store.board.types.map((t) => t.id), value),
  priority: (store, value) => oneOf('priority', store.board.priorities, value),
  owner: (store, value) => (value ? oneOf('owner', store.board.owners, value) : undefined),
  epic: (store, value) => value || undefined,
  version: (store, value) => value || undefined,
  link: (store, value) => value || undefined,
  notes: (store, value) => value || undefined,
  dependsOn: (store, value, card) => {
    const keys = dependencies(store, value, card?.key);
    return keys.length ? keys : undefined;
  },
};

export const fieldNames = Object.keys(FIELDS);

export function addCard(store, projectRef, title, options = {}) {
  const project = store.project(projectRef);
  const now = stamp();
  const fields = { type: store.board.types[0].id, priority: 'medium', ...options, title };
  const status = store.status(options.status || store.board.columns[0].id);
  if (status === store.doneStatus) throw new DandoriError('A new card cannot start as done. Add it, then move it.');
  const values = Object.fromEntries(
    fieldNames.filter((name) => fields[name] !== undefined).map((name) => [name, FIELDS[name](store, fields[name])]),
  );
  const { title: cleanTitle, ...rest } = values;
  return store.add(project, {
    title: cleanTitle,
    status,
    ...rest,
    createdAt: now,
    updatedAt: now,
    log: [{ at: now, kind: 'create', text: `Created in ${status}` }],
  });
}

export function moveCard(store, key, statusRef, { version, note } = {}) {
  const card = store.card(key);
  const status = store.status(statusRef);
  if (status === card.status && !version && !note) throw new DandoriError(`${card.key} is already in ${status}`);
  if (note) record(card, 'note', note);
  if (version) card.version = version;
  if (status !== card.status) {
    record(card, 'move', `${card.status} → ${status}`);
    card.status = status;
    if (status === store.doneStatus) card.doneAt = card.updatedAt;
    else delete card.doneAt;
  }
  store.update(card);
  return card;
}

export function setFields(store, key, changes) {
  const card = store.card(key);
  const names = Object.keys(changes);
  if (!names.length) throw new DandoriError(`Nothing to set. Fields: ${fieldNames.join(', ')}`);
  for (const name of names) {
    if (!FIELDS[name]) throw new DandoriError(`Unknown field "${name}". Fields: ${fieldNames.join(', ')}`);
  }
  for (const name of names) {
    const value = FIELDS[name](store, changes[name], card);
    if (value === undefined) delete card[name];
    else card[name] = value;
  }
  record(card, 'edit', `Changed ${names.join(', ')}`);
  store.update(card);
  return card;
}

export function addNote(store, key, text) {
  if (!text?.trim()) throw new DandoriError('The note cannot be empty');
  const card = store.card(key);
  record(card, 'note', text.trim());
  store.update(card);
  return card;
}

export function setImpediment(store, key, reason) {
  const card = store.card(key);
  if (reason) card.impediment = reason;
  else delete card.impediment;
  record(card, 'impediment', reason ? `Impeded: ${reason}` : 'Impediment removed');
  store.update(card);
  return card;
}

export function check(store) {
  const problems = [];
  const seen = new Set();
  const statuses = new Set(store.board.columns.map((c) => c.id));
  for (const project of store.board.projects) {
    const { lastNumber } = store.file('projects', project).content;
    for (const card of store.cards(project, { open: true, done: true })) {
      if (seen.has(card.key)) problems.push(`${card.key}: duplicated key`);
      seen.add(card.key);
      if (!card.key.startsWith(`${project.key}-`)) problems.push(`${card.key}: wrong file for this key`);
      if (Number(card.key.split('-')[1]) > lastNumber) problems.push(`${card.key}: above lastNumber (${lastNumber})`);
      if (!statuses.has(card.status)) problems.push(`${card.key}: unknown status "${card.status}"`);
      for (const name of ['title', 'type', 'priority']) if (!card[name]) problems.push(`${card.key}: missing ${name}`);
    }
    for (const card of store.cards(project)) {
      if (card.status === store.doneStatus) problems.push(`${card.key}: done card in the open file`);
    }
  }
  for (const card of store.allCards({ open: true, done: true })) {
    for (const key of card.dependsOn || []) if (!seen.has(key)) problems.push(`${card.key}: depends on missing ${key}`);
  }
  return problems;
}
