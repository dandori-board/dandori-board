import { addCard, addNote, moveCard, removeCard, renameEpic, restoreCard, setFields, setImpediment } from './cards.js';
import { renameOwner, saveImage, updateBoard } from './settings.js';

const OPERATIONS = {
  'POST cards': (store, _, { project, title, ...options }) => {
    const card = addCard(store, project, title, options);
    return [{ card }, `${card.key}: add ${card.title}`];
  },
  'POST cards/move': (store, key, { status, ...options }) => {
    const before = store.card(key).status;
    const card = moveCard(store, key, status, options);
    return [{ card }, `${card.key}: ${before === card.status ? 'reorder' : `move to ${card.status}`}`];
  },
  'PATCH cards': (store, key, changes) => {
    const card = setFields(store, key, changes);
    return [{ card }, `${card.key}: set ${Object.keys(changes).join(', ')}`];
  },
  'DELETE cards': (store, key) => {
    const removed = removeCard(store, key);
    return [{ removed }, `${removed.key}: delete`];
  },
  'POST restore': (store, _, input) => {
    const card = restoreCard(store, input);
    return [{ card }, `${card.key}: restore`];
  },
  'POST cards/note': (store, key, { text }) => {
    const card = addNote(store, key, text);
    return [{ card }, `${card.key}: add note`];
  },
  'POST cards/impediment': (store, key, { reason }) => {
    const card = setImpediment(store, key, reason?.trim() || null);
    return [{ card }, `${card.key}: ${reason ? 'mark as impeded' : 'resolve impediment'}`];
  },
  'POST epics': (store, _, { project, from, to }) => [{ count: renameEpic(store, project, from, to) }, `${store.project(project).key}: rename epic`],
  'PUT board': (store, _, input) => [{ board: updateBoard(store, input) }, 'board: update settings'],
  'POST owners': (store, _, { from, to }) => [{ board: renameOwner(store, from, to) }, 'board: rename owner'],
  'POST images': (store, _, input) => [{ board: saveImage(store, input) }, 'board: update image'],
};

export function findOperation(method, [resource, key, action]) {
  const operation = OPERATIONS[`${method} ${[resource, action].filter(Boolean).join('/')}`];
  const needsKey = resource === 'cards' && (action || method !== 'POST');
  return operation && Boolean(key) === Boolean(needsKey) ? (store, input) => operation(store, key, input) : null;
}

const summary = ({ log, notes, ...card }) => ({ ...card, hasNotes: Boolean(notes) });

export const snapshot = (store) => ({
  board: store.board,
  cards: store.allCards().map(summary),
  done: store.allCards({ open: false, done: true }).map(summary),
});
