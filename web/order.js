const STEP = 1000;

const level = (card, priorities) => {
  const index = priorities.indexOf(card.priority);
  return index < 0 ? priorities.length : index;
};

// Cards that were dragged keep their place. The others enter by priority, after the ones that matter as much as they do.
export function arrange(cards, priorities) {
  const list = cards.filter((card) => card.rank !== undefined).sort((a, b) => a.rank - b.rank);
  const free = cards.filter((card) => card.rank === undefined).sort((a, b) => level(a, priorities) - level(b, priorities));
  for (const card of free) {
    const index = list.findIndex((other) => level(other, priorities) > level(card, priorities));
    if (index < 0) list.push(card);
    else list.splice(index, 0, card);
  }
  return list;
}

// Returns only the ranks that change, so most moves touch a single card.
export function place(cards, card, before) {
  const list = cards.filter((other) => other !== card);
  const index = before ? list.indexOf(before) : list.length;
  const [previous, next] = [list[index - 1], list[index]];
  const ranked = (other) => other === undefined || other.rank !== undefined;
  if (ranked(previous) && ranked(next)) {
    const low = previous ? previous.rank : (next?.rank ?? STEP * 2) - STEP * 2;
    const high = next ? next.rank : low + STEP * 2;
    const rank = (low + high) / 2;
    if (rank > low && rank < high) return new Map([[card, rank]]);
  }
  list.splice(index, 0, card);
  return new Map(list.map((other, position) => [other, (position + 1) * STEP]).filter(([other, rank]) => other.rank !== rank));
}
