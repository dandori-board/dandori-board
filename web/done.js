import { h, projectLogo, typeIcon } from './dom.js';
import { t } from './i18n.js';
import { copy } from './overlay.js';
import { project, select, state, visible } from './state.js';

const day = (date) => (date ? new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium' }).format(new Date(date)) : '');
const latest = (cards) => cards.reduce((last, card) => ((card.doneAt || '') > last ? card.doneAt : last), '');

export function changelog(version, cards, types) {
  const sections = [...types, { name: '' }]
    .map((type) => [type.name, cards.filter((card) => (type.id ? card.type === type.id : !types.some((item) => item.id === card.type)))])
    .filter(([, items]) => items.length);
  return [`## ${version}`, ...sections.map(([name, items]) => [name && `### ${name}\n`, ...items.map((card) => `- ${card.title} (${card.key})`)].filter(Boolean).join('\n'))].join('\n\n');
}

export function doneView() {
  const cards = visible(state.done);
  if (!cards.length) return [h('div', { class: 'empty-state' }, t('noCards'))];
  return state.board.projects
    .map((item) => [item, cards.filter((card) => project(card) === item)])
    .filter(([, items]) => items.length)
    .map(([item, items]) => {
      const versions = Object.entries(Object.groupBy(items, (card) => card.version || '')).sort(
        ([a, first], [b, second]) => !a - !b || latest(second).localeCompare(latest(first)),
      );
      return h(
        'section',
        { class: 'release-project' },
        h('h2', {}, projectLogo(item, 24), item.name, h('span', { class: 'count' }, items.length)),
        versions.map(([version, group], index) =>
          h(
            'details',
            { class: 'release', open: index === 0 && Boolean(version) },
            h('summary', {}, h('strong', {}, version || t('noVersion')), h('span', { class: 'count' }, group.length), h('span', { class: 'end' }, version && day(latest(group)))),
            version && h('button', { type: 'button', class: 'button', onclick: () => copy(changelog(version, group, state.board.types)) }, t('copyChangelog')),
            group
              .toSorted((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''))
              .map((card) =>
                h(
                  'button',
                  { type: 'button', class: 'related', onclick: () => select(card.key) },
                  typeIcon(state.board.types.find((type) => type.id === card.type)),
                  h('span', { class: 'key' }, card.key),
                  h('span', { class: 'label' }, card.title),
                  h('span', { class: 'end' }, day(card.doneAt)),
                ),
              ),
          ),
        ),
      );
    });
}
