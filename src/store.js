import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export class DandoriError extends Error {}

const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new DandoriError(`Cannot read ${path}: ${error.message}`);
  }
};

const writeFile = (path, content) => {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, content);
  renameSync(temporary, path);
};

export const configPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'dandori', 'config.json');

export function findDataDir(option) {
  const candidate =
    option || process.env.DANDORI_DATA || (existsSync(configPath()) && readJson(configPath()).data) || process.cwd();
  const dir = resolve(candidate);
  if (!existsSync(join(dir, 'board.json'))) {
    throw new DandoriError(`No board.json in ${dir}. Run "dandori init <dir>" or "dandori use <dir>".`);
  }
  return dir;
}

export const saveDataDir = (dir) => writeFile(configPath(), toJson({ data: resolve(dir) }));

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.board = readJson(join(dir, 'board.json'));
    this.files = new Map();
    this.images = new Map();
    this.boardChanged = false;
  }

  project(ref) {
    const wanted = String(ref).toLowerCase();
    const found = this.board.projects.find((p) => p.id.toLowerCase() === wanted || p.key.toLowerCase() === wanted);
    if (!found) {
      throw new DandoriError(`Unknown project "${ref}". Known: ${this.board.projects.map((p) => p.id).join(', ')}`);
    }
    return found;
  }

  status(ref) {
    const wanted = String(ref).toLowerCase();
    const found = this.board.columns.find((c) => c.id.toLowerCase() === wanted || c.name.toLowerCase() === wanted);
    if (!found) {
      throw new DandoriError(`Unknown status "${ref}". Known: ${this.board.columns.map((c) => c.id).join(', ')}`);
    }
    return found.id;
  }

  get doneStatus() {
    return this.board.columns.at(-1).id;
  }

  file(folder, project) {
    const path = `${folder}/${project.id}.json`;
    if (!this.files.has(path)) {
      const empty = folder === 'projects' ? { lastNumber: 0, cards: [] } : { cards: [] };
      const full = join(this.dir, path);
      this.files.set(path, { content: existsSync(full) ? readJson(full) : empty, dirty: false });
    }
    return this.files.get(path);
  }

  cards(project, { open = true, done = false } = {}) {
    return [
      ...(open ? this.file('projects', project).content.cards : []),
      ...(done ? this.file('done', project).content.cards : []),
    ];
  }

  allCards(options) {
    return this.board.projects.flatMap((project) => this.cards(project, options));
  }

  find(key) {
    const wanted = String(key).toUpperCase();
    return this.cards(this.project(wanted.split('-')[0]), { open: true, done: true }).find((c) => c.key === wanted);
  }

  card(key) {
    const found = this.find(key);
    if (!found) throw new DandoriError(`Card ${String(key).toUpperCase()} does not exist`);
    return found;
  }

  add(project, fields) {
    const file = this.file('projects', project);
    file.content.lastNumber += 1;
    const card = { key: `${project.key}-${file.content.lastNumber}`, ...fields };
    file.content.cards.push(card);
    file.dirty = true;
    return card;
  }

  // Finished cards live in their own file so that reading open work stays cheap.
  update(card) {
    const project = this.project(card.key.split('-')[0]);
    const target = card.status === this.doneStatus ? 'done' : 'projects';
    for (const folder of ['projects', 'done']) {
      const file = this.file(folder, project);
      const index = file.content.cards.findIndex((c) => c.key === card.key);
      if (folder === target) {
        if (index < 0) file.content.cards.push(card);
        else file.content.cards[index] = card;
        file.dirty = true;
      } else if (index >= 0) {
        file.content.cards.splice(index, 1);
        file.dirty = true;
      }
    }
  }

  remove(card) {
    const project = this.project(card.key.split('-')[0]);
    for (const folder of ['projects', 'done']) {
      const file = this.file(folder, project);
      const index = file.content.cards.indexOf(card);
      if (index < 0) continue;
      file.content.cards.splice(index, 1);
      file.dirty = true;
    }
  }

  replace(project, { lastNumber, cards }) {
    const isDone = (card) => card.status === this.doneStatus;
    const write = (folder, content) => Object.assign(this.file(folder, project), { content, dirty: true });
    write('projects', { lastNumber, cards: cards.filter((card) => !isDone(card)) });
    write('done', { cards: cards.filter(isDone) });
  }

  setBoard(board) {
    this.board = board;
    this.boardChanged = true;
  }

  save() {
    for (const [path, data] of this.images) writeFile(join(this.dir, path), Buffer.from(data, 'base64'));
    if (this.boardChanged) writeFile(join(this.dir, 'board.json'), toJson(this.board));
    for (const [path, file] of this.files) {
      if (file.dirty) writeFile(join(this.dir, path), toJson(file.content));
      file.dirty = false;
    }
    this.boardChanged = false;
    this.images.clear();
  }
}
