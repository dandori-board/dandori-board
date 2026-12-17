const MESSAGES = {
  en: {
    board: 'Board', finished: 'Finished', allProjects: 'All projects', open: '{n} open', filter: 'Filter cards', palette: 'Search or go to…',
    type: 'Type', priority: 'Priority', owner: 'Owner', stopped: 'Stopped', newCard: 'New card', quickHint: 'project: title', limit: 'limit {n}',
    impeded: 'Impeded: {text}', dependsOn: 'Depends on {text}', theme: 'Theme', graphite: 'Graphite', paper: 'Paper', idleProjects: '+{n} projects without open cards',
    showProjects: 'Show all projects', hideProjects: 'Show fewer', collapse: 'Collapse {name}', expand: 'Expand {name}', seeFinished: 'See all {n} finished', status: 'Status', epic: 'Epic',
    version: 'Version', link: 'Link', none: '—', dependencies: 'Depends on', frees: 'Frees', notes: 'Description', activity: 'Activity', addNote: 'Add a note…', close: 'Close',
    title: 'Title', openLink: 'Open link', copyKey: 'Copy key', copied: 'Copied', moveTo: 'Move to', impede: 'Mark as impeded…', resolve: 'Remove impediment',
    impedeQuestion: 'What is it waiting for?', moved: '{key} → {status}', undo: 'Undo', versionQuestion: 'Version (optional)', save: 'Save', created: '{key} created',
    saving: 'Saving…', saved: 'Saved on GitHub', local: 'Saved on this computer', offline: 'Offline, will sync later', syncError: 'Not synced', serverGone: 'The board stopped. Run “dandori open” again.',
    noCards: 'No cards match the filters', clear: 'Clear filters', noVersion: 'No version', copyChangelog: 'Copy changelog', goTo: 'Go to {name}', projects: 'Projects', cards: 'Cards', actions: 'Actions',
    noResults: 'Nothing found', quickPlaceholder: 'project: title !high #bug @owner ~epic >WEB-1', quickProject: 'Start with a project, as in “{example}: title”', quickCreate: 'Enter creates and keeps the field open',
    days: '{n}d', today: 'today', shortcuts: 'C new · / filter · Ctrl K search · 1–{n} move', panelShortcuts: 'Esc closes · 1–{n} moves · I impediment · R owner · P priority', dependsHint: 'Keys, separated by commas',
    unknownCard: 'Card not found', 'priority.high': 'High', 'priority.medium': 'Medium', 'priority.low': 'Low', any: 'Any',
  },
  'pt-BR': {
    board: 'Board', finished: 'Concluídos', allProjects: 'Todos os projetos', open: '{n} abertos', filter: 'Filtrar cards', palette: 'Buscar ou ir para…',
    type: 'Tipo', priority: 'Prioridade', owner: 'Responsável', stopped: 'Parados', newCard: 'Novo card', quickHint: 'projeto: título', limit: 'limite {n}',
    impeded: 'Impedido: {text}', dependsOn: 'Depende de {text}', theme: 'Tema', graphite: 'Grafite', paper: 'Papel', idleProjects: '+{n} projetos sem cards abertos',
    showProjects: 'Mostrar todos os projetos', hideProjects: 'Mostrar menos', collapse: 'Recolher {name}', expand: 'Expandir {name}', seeFinished: 'Ver os {n} concluídos', status: 'Status', epic: 'Épico',
    version: 'Versão', link: 'Link', none: '—', dependencies: 'Depende de', frees: 'Libera', notes: 'Descrição', activity: 'Atividade', addNote: 'Adicionar nota…', close: 'Fechar',
    title: 'Título', openLink: 'Abrir link', copyKey: 'Copiar chave', copied: 'Copiado', moveTo: 'Mover para', impede: 'Marcar impedimento…', resolve: 'Remover impedimento',
    impedeQuestion: 'O que está faltando?', moved: '{key} → {status}', undo: 'Desfazer', versionQuestion: 'Versão (opcional)', save: 'Salvar', created: '{key} criado',
    saving: 'Salvando…', saved: 'Salvo no GitHub', local: 'Salvo neste computador', offline: 'Sem internet, sincroniza depois', syncError: 'Não sincronizado', serverGone: 'O board parou. Rode “dandori open” de novo.',
    noCards: 'Nenhum card com esses filtros', clear: 'Limpar filtros', noVersion: 'Sem versão', copyChangelog: 'Copiar changelog', goTo: 'Ir para {name}', projects: 'Projetos', cards: 'Cards', actions: 'Ações',
    noResults: 'Nada encontrado', quickPlaceholder: 'projeto: título !alta #bug @responsável ~épico >WEB-1', quickProject: 'Comece pelo projeto, como em “{example}: título”', quickCreate: 'Enter cria e mantém o campo aberto',
    days: '{n}d', today: 'hoje', shortcuts: 'C novo · / filtro · Ctrl K busca · 1–{n} move', panelShortcuts: 'Esc fecha · 1–{n} move · I impedimento · R responsável · P prioridade', dependsHint: 'Chaves separadas por vírgula',
    unknownCard: 'Card não encontrado', 'priority.high': 'Alta', 'priority.medium': 'Média', 'priority.low': 'Baixa', any: 'Qualquer',
  },
};

let messages = MESSAGES.en;

export function setLanguage(language) {
  messages = { ...MESSAGES.en, ...MESSAGES[language] };
  document.documentElement.lang = MESSAGES[language] ? language : 'en';
}

export const t = (key, values = {}) => (messages[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
export const priorityName = (priority) => messages[`priority.${priority}`] ?? priority;
