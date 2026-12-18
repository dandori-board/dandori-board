const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The position in a column is not a reason to bring back a card that was deleted.
const edited = ({ rank: before, ...old }, { rank: after, ...card }) => !same(old, card);
const byKey = (cards) => new Map(cards.map((card) => [card.key, card]));
const number = (key) => Number(key.split('-').at(-1));

function mergeLog(ours = [], theirs = []) {
  const entries = new Map([...theirs, ...ours].map((entry) => [JSON.stringify(entry), entry]));
  return [...entries.values()].sort((a, b) => a.at.localeCompare(b.at));
}

// When both sides changed the same field, the side being saved now wins. The log keeps both changes.
function mergeCard(base = {}, ours, theirs) {
  const merged = { ...theirs };
  for (const name of new Set([...Object.keys(base), ...Object.keys(ours)])) {
    if (same(base[name], ours[name])) continue;
    if (ours[name] === undefined) delete merged[name];
    else merged[name] = ours[name];
  }
  merged.updatedAt = [ours.updatedAt, theirs.updatedAt].sort().at(-1);
  merged.log = mergeLog(ours.log, theirs.log);
  return merged;
}

export function mergeProject(base, ours, theirs) {
  const [before, mine, other] = [base, ours, theirs].map((side) => byKey(side.cards));
  let lastNumber = Math.max(ours.lastNumber, theirs.lastNumber);
  const renamed = new Map();
  const added = [];
  for (const card of ours.cards) {
    if (before.has(card.key)) continue;
    if (other.has(card.key)) {
      lastNumber += 1;
      renamed.set(card.key, card.key.replace(/\d+$/, lastNumber));
    }
    added.push({ ...card, key: renamed.get(card.key) || card.key });
  }
  const cards = [];
  for (const card of theirs.cards) {
    const [old, current] = [before.get(card.key), mine.get(card.key)];
    if (!old) cards.push(card);
    else if (!current) {
      if (edited(old, card)) cards.push(card);
    } else if (same(old, current)) cards.push(card);
    else cards.push(same(old, card) ? current : mergeCard(old, current, card));
  }
  for (const card of ours.cards) {
    const old = before.get(card.key);
    if (old && !other.has(card.key) && edited(old, card)) cards.push(card);
  }
  const touched = (card) => {
    const source = mine.get(card.key);
    return source && !same(source.dependsOn, before.get(card.key)?.dependsOn);
  };
  const follow = (card, own) =>
    renamed.size && card.dependsOn && own ? { ...card, dependsOn: card.dependsOn.map((key) => renamed.get(key) || key) } : card;
  return {
    lastNumber: Math.max(lastNumber, ...cards.map((card) => number(card.key)), 0),
    cards: [...cards.map((card) => follow(card, touched(card))), ...added.map((card) => follow(card, true))],
  };
}
