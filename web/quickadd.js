const plain = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const match = (items, names, value) => items.find((item) => names(item).some((name) => plain(name) === plain(value)));

export function parseQuickAdd(text, board, { project: fallback, epic, epics = [], priorityName = (value) => value } = {}) {
  const prefix = text.match(/^\s*([\w-]+)\s*:\s*(.*)$/s);
  const named = prefix && match(board.projects, (p) => [p.id, p.key, p.name], prefix[1]);
  const project = named || fallback;
  const result = { project: project?.id };
  if (epic && project === fallback) result.epic = epic;
  const dependsOn = [];
  const words = (named ? prefix[2] : text).split(/\s+/).filter((word) => {
    const [mark, value] = [word[0], word.slice(1)];
    if (!value) return true;
    if (mark === '!') {
      const found = match(board.priorities, (p) => [p, priorityName(p)], value);
      if (found) result.priority = found;
      return !found;
    }
    if (mark === '#') {
      const found = match(board.types, (type) => [type.id, type.name], value);
      if (found) result.type = found.id;
      return !found;
    }
    if (mark === '@') {
      const found = match(board.owners, (owner) => [owner], value);
      if (found) result.owner = found;
      return !found;
    }
    if (mark === '~') {
      result.epic = epics.find((name) => plain(name).replace(/\s+/g, '-') === plain(value)) || value;
      return false;
    }
    if (mark === '>' && /^[a-z0-9]+-\d+$/i.test(value)) {
      dependsOn.push(value.toUpperCase());
      return false;
    }
    return true;
  });
  if (dependsOn.length) result.dependsOn = dependsOn.join(',');
  return { ...result, title: words.join(' ') };
}
