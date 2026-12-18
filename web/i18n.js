export const LANGUAGES = { en: 'English', 'pt-BR': 'Português (Brasil)' };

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
    epics: 'Epics', settings: 'Settings', menu: 'Menu', cancel: 'Cancel', create: 'Create', delete: 'Delete card', deleteQuestion: 'Delete {key}?', deleted: '{key} deleted', cardMenu: 'Options for {key}',
    toTop: 'Move to the top', up: 'Move up', down: 'Move down', clearEpic: 'Clear epic {name}',
    newEpic: 'New epic', epicName: 'Epic name', epicRename: 'Rename epic', epicRenameHint: 'Leave it empty to remove the epic from its cards.', rename: 'Rename', seeOnBoard: 'See on the board', stage: 'Step {n}', epicFree: '{n} ready', epicDone: '{done} of {total} finished',
    noEpics: 'No epics yet', noEpicsHint: 'An epic groups the cards of one goal. Cards that depend on others go to the next step.', looseCards: 'Dependencies without an epic',
    general: 'General', appearance: 'Appearance', appearanceHint: 'Only on this device.', boardName: 'Board name', language: 'Language', logo: 'Logo', density: 'Density', comfortable: 'Comfortable', compact: 'Compact', cardShows: 'Cards show', age: 'Days without changes',
    columns: 'Columns', columnsHint: 'The number is the card limit, 0 means none. The last column is always the finished one.', columnLimit: 'Limit (0 is none)', types: 'Types', color: 'Color', owners: 'Owners', rules: 'Rules', staleDays: 'Highlight cards without changes after (days)', askVersion: 'Ask for the version when finishing a card',
    blockDependents: 'Do not finish cards that depend on open ones', area: 'Area', key: 'Key', archive: 'Archive', unarchive: 'Restore', archived: 'Archived', archiveHint: 'Archived projects and their open cards leave the board, but nothing is deleted.', add: 'Add', remove: 'Remove {name}', moveUp: 'Move {name} up', moveDown: 'Move {name} down', changeImage: 'Change the image of {name}',
    name: 'Name', newProject: 'New project', newColumn: 'New column', newType: 'New type', newOwner: 'New owner', badImage: 'This image could not be read',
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
    epics: 'Épicos', settings: 'Configurações', menu: 'Menu', cancel: 'Cancelar', create: 'Criar', delete: 'Excluir card', deleteQuestion: 'Excluir {key}?', deleted: '{key} excluído', cardMenu: 'Opções de {key}',
    toTop: 'Mover para o topo', up: 'Mover para cima', down: 'Mover para baixo', clearEpic: 'Limpar épico {name}',
    newEpic: 'Novo épico', epicName: 'Nome do épico', epicRename: 'Renomear épico', epicRenameHint: 'Deixe vazio para tirar o épico dos cards.', rename: 'Renomear', seeOnBoard: 'Ver no board', stage: 'Etapa {n}', epicFree: '{n} liberados', epicDone: '{done} de {total} concluídos',
    noEpics: 'Nenhum épico ainda', noEpicsHint: 'Um épico junta os cards de um mesmo objetivo. Cards que dependem de outros vão para a etapa seguinte.', looseCards: 'Dependências sem épico',
    general: 'Geral', appearance: 'Aparência', appearanceHint: 'Vale só neste aparelho.', boardName: 'Nome do board', language: 'Idioma', logo: 'Logo', density: 'Densidade', comfortable: 'Confortável', compact: 'Compacta', cardShows: 'Os cards mostram', age: 'Dias sem mudança',
    columns: 'Colunas', columnsHint: 'O número é o limite de cards, e 0 é sem limite. A última coluna é sempre a de concluídos.', columnLimit: 'Limite (0 é sem limite)', types: 'Tipos', color: 'Cor', owners: 'Responsáveis', rules: 'Regras', staleDays: 'Destacar cards sem mudança depois de (dias)', askVersion: 'Perguntar a versão ao concluir um card',
    blockDependents: 'Não concluir cards que dependem de outros abertos', area: 'Área', key: 'Chave', archive: 'Arquivar', unarchive: 'Restaurar', archived: 'Arquivado', archiveHint: 'Projetos arquivados e seus cards abertos saem do board, mas nada é apagado.', add: 'Adicionar', remove: 'Remover {name}', moveUp: 'Subir {name}', moveDown: 'Descer {name}', changeImage: 'Trocar a imagem de {name}',
    name: 'Nome', newProject: 'Novo projeto', newColumn: 'Nova coluna', newType: 'Novo tipo', newOwner: 'Novo responsável', badImage: 'Não consegui ler essa imagem',
  },
};

let messages = MESSAGES.en;

export function setLanguage(language) {
  messages = { ...MESSAGES.en, ...MESSAGES[language] };
  document.documentElement.lang = MESSAGES[language] ? language : 'en';
}

export const t = (key, values = {}) => (messages[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
export const priorityName = (priority) => messages[`priority.${priority}`] ?? priority;
