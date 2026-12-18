const SVG = 'http://www.w3.org/2000/svg';

function fill(element, props, children) {
  for (const [name, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2).toLowerCase(), value);
    else if (name === 'style') for (const [key, item] of Object.entries(value)) element.style.setProperty(key, item);
    else if (name === 'value') element.value = value;
    else element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children);

export const icon = (path, { size = 16, stroke = 2, color = 'currentColor', background } = {}) =>
  fill(document.createElementNS(SVG, 'svg'), { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'icon' }, [
    background && fill(document.createElementNS(SVG, 'rect'), { width: 24, height: 24, rx: 5, fill: background }, []),
    fill(
      document.createElementNS(SVG, 'path'),
      { d: path, fill: 'none', stroke: color, 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      [],
    ),
  ]);

export const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  close: 'M6 6l12 12M18 6L6 18',
  left: 'M14 6l-6 6 6 6',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  flag: 'M5 21V4h13l-3 4.500 3 4.500H5',
  plus: 'M12 5v14M5 12h14',
  more: 'M12 5.500v.01M12 12v.01M12 18.500v.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
  up: 'M6 14l6-6 6 6',
  down: 'M6 10l6 6 6-6',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
};

const TYPE_PATHS = {
  bug: 'M8.500 10a3.500 3.500 0 0 1 7 0v4a3.500 3.500 0 0 1-7 0zM9.500 7l-2-2.500M14.500 7l2-2.500M8.500 12h-4M15.500 12h4M8.800 15.500l-3.300 2.500M15.200 15.500l3.300 2.500',
  feature: 'M12 5.500v13M5.500 12h13',
  improvement: 'M12 18.500v-13M6.500 11L12 5.500l5.500 5.500',
  task: 'M5.500 12.500l4.300 4.300 8.700-9.300',
};
const PRIORITY_PATHS = ['M6 12l6-6 6 6M6 19l6-6 6 6', 'M5 9h14M5 15.500h14', 'M6 9l6 6 6-6'];

export const typeIcon = (type, size = 16) =>
  type ? icon(TYPE_PATHS[type.id] || 'M8 12h8', { size, stroke: 2.3, color: '#fff', background: type.color }) : null;

export function priorityIcon(priorities, priority, size = 16) {
  const index = priorities.indexOf(priority);
  if (index < 0) return null;
  const level = index === 0 ? 0 : index === priorities.length - 1 ? 2 : 1;
  return icon(PRIORITY_PATHS[level], { size, stroke: 3, color: `var(--priority-${level})` });
}

export const projectLogo = (project, size = 18) =>
  project.logo
    ? h('img', { class: 'logo', src: `/data/${project.logo}`, alt: '', width: size, height: size })
    : h('span', { class: 'logo empty', 'aria-hidden': 'true', style: { width: `${size}px`, height: `${size}px` } }, project.name[0].toUpperCase());

export const avatar = (board, owner, size = 20) => {
  const image = board.avatars?.[owner];
  const props = { class: 'avatar', title: owner, width: size, height: size };
  return image
    ? h('img', { ...props, src: `/data/${image}`, alt: owner })
    : h('span', { ...props, class: 'avatar letter', role: 'img', 'aria-label': owner }, owner[0].toUpperCase());
};
