'use strict';

(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  const TYPE_LABELS = {
    feriado: 'Feriado',
    promoter: 'Promoter',
    sazonal: 'Sazonal',
    comemorativo: 'Comemorativo',
    promocional: 'Promocional'
  };

  const TYPE_COUNT_SINGULAR = {
    feriado: 'Feriado',
    promoter: 'Promoter',
    sazonal: 'Sazonal',
    comemorativo: 'Comemorativo',
    promocional: 'Promocional'
  };

  const TYPE_COUNT_PLURAL = {
    feriado: 'Feriados',
    promoter: 'Promoters',
    sazonal: 'Sazonais',
    comemorativo: 'Comemorativos',
    promocional: 'Promocionais'
  };

  const TYPE_ORDER = ['promoter', 'feriado', 'sazonal', 'comemorativo', 'promocional'];

  const DEFAULT_STATUS_OPTIONS = [
    { value: 'planejado', label: 'Planejado' },
    { value: 'confirmado', label: 'Confirmado' },
    { value: 'concluido', label: 'Concluído' },
    { value: 'cancelado', label: 'Cancelado' }
  ];

  const PROMOTER_STATUS_OPTIONS = [
    { value: 'agendado', label: 'Agendado' },
    { value: 'confirmado', label: 'Confirmado' },
    { value: 'compareceu', label: 'Compareceu' },
    { value: 'nao_compareceu', label: 'Não compareceu' },
    { value: 'cancelado', label: 'Cancelado' }
  ];

  const STATUS_LABELS = {
    planejado: 'Planejado',
    agendado: 'Agendado',
    confirmado: 'Confirmado',
    compareceu: 'Compareceu',
    nao_compareceu: 'Não compareceu',
    concluido: 'Concluído',
    cancelado: 'Cancelado'
  };

  const WA_SVG_PATH =
    'M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.3-1.65a11.88 11.88 0 0 0 5.76 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.87 9.87 0 0 1-1.51-5.25c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.44 9.9-9.9 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  let viewMode = 'monthly'; // 'monthly' | 'annual'
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let rightPanelDateKey = todayKey;
  let selectedDayKey = null;
  let editingEventId = null;

  let activeTypeFilter = 'all';
  let activeStatusFilter = 'all';
  let searchTerm = '';
  let nextCustomId = 1;

  const preloadedYears = new Set();
  const state = {
    events: []
  };

  // DOM
  const calendarTitleEl = document.getElementById('calendarTitle');
  const btnViewMonthly = document.getElementById('btnViewMonthly');
  const btnViewAnnual = document.getElementById('btnViewAnnual');
  const btnPrevPeriod = document.getElementById('btnPrevPeriod');
  const btnToday = document.getElementById('btnToday');
  const btnNextPeriod = document.getElementById('btnNextPeriod');
  const monthlyCalendarWrap = document.getElementById('monthlyCalendarWrap');
  const annualCalendarWrap = document.getElementById('annualCalendarWrap');
  const calendarGridEl = document.getElementById('calendarGrid');
  const annualCalendarGridEl = document.getElementById('annualCalendarGrid');

  const rightPanelTitleEl = document.getElementById('rightPanelTitle');
  const rightDayControlsEl = document.getElementById('rightDayControls');
  const btnRightPrevDay = document.getElementById('btnRightPrevDay');
  const btnRightToday = document.getElementById('btnRightToday');
  const btnRightNextDay = document.getElementById('btnRightNextDay');
  const btnAddEventRightDay = document.getElementById('btnAddEventRightDay');
  const weekSummaryPillEl = document.getElementById('weekSummaryPill');
  const weekFocusListEl = document.getElementById('weekFocusList');

  const filterTabs = document.querySelectorAll('.filter-tab');
  const countAllEl = document.getElementById('countAll');
  const countFeriadoEl = document.getElementById('countFeriado');
  const countPromoterEl = document.getElementById('countPromoter');
  const countSazonalEl = document.getElementById('countSazonal');
  const countComemorativoEl = document.getElementById('countComemorativo');
  const countPromocionalEl = document.getElementById('countPromocional');

  const filterStatusSelect = document.getElementById('filterStatusSelect');
  const searchInput = document.getElementById('eventSearchInput');
  const btnOpenNewEvent = document.getElementById('btnOpenNewEvent');

  // Modal do Dia
  const dayModalBackdrop = document.getElementById('dayModalBackdrop');
  const dayModalTitle = document.getElementById('dayModalTitle');
  const btnAddEventFromDay = document.getElementById('btnAddEventFromDay');
  const btnCloseDayModal = document.getElementById('btnCloseDayModal');
  const dayModalList = document.getElementById('dayModalList');

  // Modal Criar/Editar Evento
  const eventModalBackdrop = document.getElementById('eventModalBackdrop');
  const eventModalTitle = document.getElementById('eventModalTitle');
  const btnCloseEventModal = document.getElementById('btnCloseEventModal');
  const btnCancelEventModal = document.getElementById('btnCancelEventModal');
  const btnDeleteEvent = document.getElementById('btnDeleteEvent');
  const eventForm = document.getElementById('eventForm');
  const evtDataInput = document.getElementById('evtData');
  const evtTipoSelect = document.getElementById('evtTipo');
  const evtTituloInput = document.getElementById('evtTitulo');
  const evtAcaoInput = document.getElementById('evtAcao');
  const evtResponsavelField = document.getElementById('evtResponsavelField');
  const evtResponsavelInput = document.getElementById('evtResponsavel');
  const evtTelefoneField = document.getElementById('evtTelefoneField');
  const evtTelefoneInput = document.getElementById('evtTelefone');
  const evtInstagramField = document.getElementById('evtInstagramField');
  const evtInstagramInput = document.getElementById('evtInstagram');
  const evtPromoterAcordoField = document.getElementById('evtPromoterAcordoField');
  const evtPromoterAcordoSelect = document.getElementById('evtPromoterAcordo');
  const evtPromoterTemaField = document.getElementById('evtPromoterTemaField');
  const evtPromoterTemaInput = document.getElementById('evtPromoterTema');
  const evtPromoterConsumacaoField = document.getElementById('evtPromoterConsumacaoField');
  const evtPromoterConsumacaoSelect = document.getElementById('evtPromoterConsumacao');
  const evtPromoterValorInput = document.getElementById('evtPromoterValor');
  const evtPromoterItensField = document.getElementById('evtPromoterItensField');
  const evtPromoterItensInput = document.getElementById('evtPromoterItens');
  const evtStatusField = document.getElementById('evtStatusField');
  const evtStatusSelect = document.getElementById('evtStatus');
  const evtObsInput = document.getElementById('evtObs');
  const eventFormMsg = document.getElementById('eventFormMsg');

  // =========================================================================
  // Utilitários de Data & Formatação
  // =========================================================================

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateKey(year, month, day) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}`;
  }

  function parseDateKey(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysToDateKey(dateKey, deltaDays) {
    const dt = parseDateKey(dateKey);
    dt.setDate(dt.getDate() + deltaDays);
    return toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
  }

  function formatDisplayDate(dateKey) {
    if (!dateKey || !dateKey.includes('-')) return '--/--/----';
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatShortDate(dateKey) {
    if (!dateKey || !dateKey.includes('-')) return '--/--';
    const [, m, d] = dateKey.split('-');
    return `${d}/${m}`;
  }

  function formatPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return raw || '';
  }

  function applyPhoneMask(inputEl) {
    const digits = inputEl.value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) {
      inputEl.value = digits.length ? `(${digits}` : '';
    } else if (digits.length <= 6) {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    } else if (digits.length <= 10) {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    } else {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
  }

  function buildWhatsAppUrl(phone, titulo, dateKey) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '#';
    const full = digits.startsWith('55') ? digits : `55${digits}`;
    const msg = `Olá! Sobre a ação "${titulo}" na THE BOSS Burger em ${formatDisplayDate(dateKey)}, podemos alinhar os detalhes?`;
    return `https://wa.me/${full}?text=${encodeURIComponent(msg)}`;
  }

  function normalizeInstagramHandle(raw) {
    const clean = String(raw || '').trim().replace(/^@+/, '').replace(/\s+/g, '');
    return clean ? `@${clean}` : '';
  }

  function buildInstagramUrl(handle) {
    const clean = String(handle || '').trim().replace(/^@+/, '');
    return clean ? `https://instagram.com/${encodeURIComponent(clean)}` : '#';
  }

  // =========================================================================
  // Pré-carregamento de Feriados Nacionais, Jundiaí e Datas do Setor
  // =========================================================================

  function computeEasterDate(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month, day);
  }

  function getNthWeekdayOfMonth(year, month, weekday, nth) {
    const first = new Date(year, month, 1).getDay();
    const offset = (weekday - first + 7) % 7;
    const day = 1 + offset + (nth - 1) * 7;
    return toDateKey(year, month, day);
  }

  function getLastWeekdayOfMonth(year, month, weekday) {
    const lastDay = new Date(year, month + 1, 0);
    const diff = (lastDay.getDay() - weekday + 7) % 7;
    lastDay.setDate(lastDay.getDate() - diff);
    return toDateKey(year, month, lastDay.getDate());
  }

  function ensureYearPreloaded(year) {
    if (preloadedYears.has(year)) return;
    preloadedYears.add(year);

    const easter = computeEasterDate(year);
    const easterKey = toDateKey(easter.getFullYear(), easter.getMonth(), easter.getDate());
    const carnavalKey = addDaysToDateKey(easterKey, -47);
    const sextaSantaKey = addDaysToDateKey(easterKey, -2);
    const corpusChristiKey = addDaysToDateKey(easterKey, 60);

    const mothersDayKey = getNthWeekdayOfMonth(year, 4, 0, 2);
    const fathersDayKey = getNthWeekdayOfMonth(year, 7, 0, 2);
    const blackFridayKey = getLastWeekdayOfMonth(year, 10, 5);

    const presets = [
      { data: `${year}-01-01`, tipo: 'feriado', titulo: 'Confraternização Universal', acao: 'Divulgar horário especial de Ano Novo nos stories e Google.' },
      { data: carnavalKey, tipo: 'feriado', titulo: 'Carnaval', acao: 'Campanha temática de feriado prolongado e combos para grupos.' },
      { data: `${year}-03-08`, tipo: 'sazonal', titulo: 'Dia Internacional da Mulher', acao: 'Ação especial de boas-vindas ou brinde para clientes mulheres.' },
      { data: `${year}-03-15`, tipo: 'sazonal', titulo: 'Dia do Consumidor', acao: 'Cupom relâmpago nas redes sociais e disparo no WhatsApp.' },
      { data: sextaSantaKey, tipo: 'feriado', titulo: 'Sexta-feira Santa', acao: 'Confirmar operação de feriado e opção sem carne no cardápio.' },
      { data: `${year}-04-21`, tipo: 'feriado', titulo: 'Tiradentes', acao: 'Post de funcionamento no feriado e destaque para reservas.' },
      { data: `${year}-05-01`, tipo: 'feriado', titulo: 'Dia do Trabalho', acao: 'Post institucional valorizando a equipe THE BOSS Burger.' },
      { data: mothersDayKey, tipo: 'sazonal', titulo: 'Dia das Mães', acao: 'Sobremesa cortesia ou combo família com reserva antecipada.' },
      { data: `${year}-05-28`, tipo: 'sazonal', titulo: 'Dia Mundial do Hambúrguer', acao: 'Ação principal do ano: edição limitada, cobertura ao vivo e promo.' },
      { data: corpusChristiKey, tipo: 'feriado', titulo: 'Corpus Christi', acao: 'Reforçar agenda de reservas para o feriado prolongado.' },
      { data: `${year}-06-12`, tipo: 'sazonal', titulo: 'Dia dos Namorados', acao: 'Combo casal + ambientação especial e reservas antecipadas.' },
      { data: `${year}-07-13`, tipo: 'sazonal', titulo: 'Dia Mundial do Rock', acao: 'Playlist especial na casa e reels temático.' },
      { data: `${year}-07-20`, tipo: 'sazonal', titulo: 'Dia do Amigo', acao: 'Campanha "Traga seu amigo" para combos e chopps.' },
      { data: fathersDayKey, tipo: 'sazonal', titulo: 'Dia dos Pais', acao: 'Ação especial para pais + reservas para almoço/jantar.' },
      { data: `${year}-08-15`, tipo: 'feriado', titulo: 'Padroeira de Jundiaí (N. Sra. do Desterro)', acao: 'Feriado municipal em Jundiaí: divulgar horário de atendimento.' },
      { data: `${year}-09-07`, tipo: 'feriado', titulo: 'Independência do Brasil', acao: 'Informar horário de funcionamento no feriado.' },
      { data: `${year}-09-15`, tipo: 'sazonal', titulo: 'Dia do Cliente', acao: 'Benefício especial ou cupom de agradecimento para clientes.' },
      { data: `${year}-10-12`, tipo: 'feriado', titulo: 'N. Sra. Aparecida / Dia das Crianças', acao: 'Destaque para Burger Kids e famílias no feriado.' },
      { data: `${year}-10-31`, tipo: 'sazonal', titulo: 'Halloween', acao: 'Decoração temática discreta, stories e drink/burger especial.' },
      { data: `${year}-11-02`, tipo: 'feriado', titulo: 'Finados', acao: 'Comunicar horário de funcionamento no feriado.' },
      { data: `${year}-11-15`, tipo: 'feriado', titulo: 'Proclamação da República', acao: 'Campanha de fim de semana prolongado e reservas.' },
      { data: `${year}-11-20`, tipo: 'feriado', titulo: 'Dia da Consciência Negra', acao: 'Comunicar horário de atendimento no feriado.' },
      { data: blackFridayKey, tipo: 'sazonal', titulo: 'Black Friday THE BOSS', acao: 'Oferta agressiva em combo selecionado e cupom no site.' },
      { data: `${year}-12-14`, tipo: 'comemorativo', titulo: 'Aniversário de Jundiaí', acao: 'Marco da cidade: homenagem a Jundiaí e convite para jantar.' },
      { data: `${year}-12-25`, tipo: 'feriado', titulo: 'Natal', acao: 'Definir e comunicar recesso/horário especial de Natal.' },
      { data: `${year}-12-31`, tipo: 'sazonal', titulo: 'Réveillon', acao: 'Mensagem de fim de ano e comunicado de funcionamento.' }
    ];

    presets.forEach((item, idx) => {
      const status = item.data < todayKey ? 'concluido' : 'planejado';
      state.events.push({
        id: `pre-${year}-${idx + 1}`,
        data: item.data,
        tipo: item.tipo,
        titulo: item.titulo,
        acao: item.acao,
        responsavel: '',
        telefone: '',
        instagram: '',
        status,
        obs: 'Data pré-carregada automaticamente.'
      });
    });
  }

  function seedOperationalSamples() {
    const samples = [
      {
        data: addDaysToDateKey(todayKey, 1),
        tipo: 'promoter',
        titulo: 'Cobertura Reels & Bastidores da Chapa',
        acao: 'Gravar preparo dos burgers artesanais e depoimentos de clientes na casa.',
        responsavel: 'Lucas Mendes',
        telefone: '11988441122',
        instagram: '@lucasmendes.jundiai',
        acordo: 'Permuta',
        tema: 'Bastidores da chapa e experiência no salão',
        consumacaoTipo: 'valor',
        consumacaoValor: 150,
        consumacaoItens: '2 burgers + 2 bebidas + 1 porção',
        status: 'confirmado',
        obs: 'Chegar às 18h30 para alinhar iluminação.'
      },
      {
        data: addDaysToDateKey(todayKey, 5),
        tipo: 'promocional',
        titulo: 'Combo Duplo Chopp + Smash',
        acao: 'Campanha relâmpago de quinta-feira para salão e stories.',
        responsavel: '',
        telefone: '',
        instagram: '',
        status: 'confirmado',
        obs: 'Disparar nos stories às 16h.'
      },
      {
        data: addDaysToDateKey(todayKey, 6),
        tipo: 'promoter',
        titulo: 'Ação Influenciadores Jundiaí',
        acao: 'Receber 2 criadores locais para degustação do novo combo.',
        responsavel: 'Camila Andrade',
        telefone: '11976548899',
        instagram: '@camilaandrade',
        acordo: 'Pago + Permuta',
        tema: 'Degustação do novo combo e ambiente noturno',
        consumacaoTipo: 'livre',
        consumacaoValor: 0,
        consumacaoItens: 'Consumo livre para 2 pessoas',
        status: 'agendado',
        obs: 'Separar mesa reservada às 19h30.'
      }
    ];

    samples.forEach((s) => {
      state.events.push({
        id: `evt-sample-${nextCustomId++}`,
        ...s
      });
    });
  }

  // =========================================================================
  // Helpers de DOM (zero innerHTML dinâmico)
  // =========================================================================

  function createSvgIcon(paths, viewBox) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox || '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach((def) => {
      const el = document.createElementNS(SVG_NS, def.tag);
      Object.entries(def.attrs).forEach(([k, v]) => el.setAttribute(k, v));
      svg.appendChild(el);
    });
    return svg;
  }

  function createWaIconButton(phone, titulo, dateKey) {
    const link = document.createElement('a');
    link.className = 'btn-wa-inline';
    link.href = buildWhatsAppUrl(phone, titulo, dateKey);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = `Conversar com responsável no WhatsApp (${formatPhone(phone)})`;
    link.setAttribute('aria-label', `WhatsApp ${formatPhone(phone)}`);
    link.appendChild(createSvgIcon([{ tag: 'path', attrs: { d: WA_SVG_PATH } }], '0 0 24 24'));
    link.addEventListener('click', (e) => e.stopPropagation());
    return link;
  }

  function createTypeBadge(tipo) {
    const badge = document.createElement('span');
    badge.className = `mkt-type-badge is-${tipo}`;
    badge.textContent = TYPE_LABELS[tipo] || tipo;
    return badge;
  }

  function createStatusBadge(status) {
    const badge = document.createElement('span');
    badge.className = `status-badge is-${status}`;
    badge.textContent = STATUS_LABELS[status] || status;
    return badge;
  }

  function getStatusOptionsForType(tipo) {
    if (tipo === 'feriado') return [];
    if (tipo === 'promoter') return PROMOTER_STATUS_OPTIONS;
    return DEFAULT_STATUS_OPTIONS;
  }

  function createStatusSelect(evt, onChange) {
    const options = getStatusOptionsForType(evt.tipo);
    const select = document.createElement('select');
    select.className = `status-select is-${evt.status}`;
    select.setAttribute('aria-label', `Alterar status de ${evt.titulo}`);
    options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === evt.status) o.selected = true;
      select.appendChild(o);
    });
    select.addEventListener('click', (e) => e.stopPropagation());
    select.addEventListener('change', (e) => {
      e.stopPropagation();
      onChange(select.value);
    });
    return select;
  }

  // =========================================================================
  // Controle de Modais (100% inert + has-modal-open)
  // =========================================================================

  function syncGlobalModalLock() {
    const anyOpen = Boolean(document.querySelector('.modal-backdrop.is-open'));
    document.documentElement.classList.toggle('has-modal-open', anyOpen);
    document.body.classList.toggle('has-modal-open', anyOpen);
    const shell = document.querySelector('.painel-shell');
    if (shell) {
      if (anyOpen) shell.setAttribute('inert', '');
      else shell.removeAttribute('inert');
    }
  }

  function openDayModal(dateKey) {
    selectedDayKey = dateKey;
    dayModalTitle.textContent = `Eventos para ${formatDisplayDate(dateKey)}`;
    renderDayModalList();
    dayModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
  }

  function closeDayModal() {
    dayModalBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  function syncConsumacaoValorVisibility() {
    const isValor = evtPromoterConsumacaoSelect.value === 'valor';
    evtPromoterValorInput.classList.toggle('is-hidden', !isValor);
  }

  function populateModalStatusOptions(tipo, selectedStatus) {
    const options = getStatusOptionsForType(tipo);
    evtStatusSelect.replaceChildren();
    if (options.length === 0) {
      evtStatusField.classList.add('is-hidden');
      return;
    }
    evtStatusField.classList.remove('is-hidden');
    const fallback = options[0].value;
    const targetValue = options.some((o) => o.value === selectedStatus) ? selectedStatus : fallback;
    options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === targetValue) o.selected = true;
      evtStatusSelect.appendChild(o);
    });
    syncModalStatusSelectClass();
  }

  function syncModalFieldsForType(preservedStatus) {
    const tipo = evtTipoSelect.value;
    const isPromoter = tipo === 'promoter';
    evtResponsavelField.classList.toggle('is-hidden', !isPromoter);
    evtTelefoneField.classList.toggle('is-hidden', !isPromoter);
    evtInstagramField.classList.toggle('is-hidden', !isPromoter);
    evtPromoterAcordoField.classList.toggle('is-hidden', !isPromoter);
    evtPromoterTemaField.classList.toggle('is-hidden', !isPromoter);
    evtPromoterConsumacaoField.classList.toggle('is-hidden', !isPromoter);
    evtPromoterItensField.classList.toggle('is-hidden', !isPromoter);
    syncConsumacaoValorVisibility();
    populateModalStatusOptions(tipo, preservedStatus || evtStatusSelect.value);
  }

  function syncModalStatusSelectClass() {
    evtStatusSelect.className = `status-select is-${evtStatusSelect.value}`;
  }

  function openEventModal(options) {
    const opts = options || {};
    eventFormMsg.classList.add('is-hidden');
    eventFormMsg.textContent = '';

    let initialStatus = 'agendado';
    if (opts.event) {
      const evt = opts.event;
      editingEventId = evt.id;
      eventModalTitle.textContent = 'Editar Evento';
      evtDataInput.value = evt.data;
      evtTipoSelect.value = evt.tipo;
      evtTituloInput.value = evt.titulo;
      evtAcaoInput.value = evt.acao || '';
      evtResponsavelInput.value = evt.responsavel || '';
      evtTelefoneInput.value = formatPhone(evt.telefone || '');
      evtInstagramInput.value = evt.instagram || '';
      evtPromoterAcordoSelect.value = evt.acordo || 'Permuta';
      evtPromoterTemaInput.value = evt.tema || '';
      evtPromoterConsumacaoSelect.value = evt.consumacaoTipo || 'livre';
      evtPromoterValorInput.value = evt.consumacaoValor ? String(evt.consumacaoValor) : '';
      evtPromoterItensInput.value = evt.consumacaoItens || '';
      initialStatus = evt.status || (evt.tipo === 'promoter' ? 'agendado' : 'planejado');
      evtObsInput.value = evt.obs || '';
      btnDeleteEvent.classList.remove('is-hidden');
    } else {
      editingEventId = null;
      eventModalTitle.textContent = 'Novo Evento';
      evtDataInput.value = opts.defaultDate || todayKey;
      evtTipoSelect.value = 'promoter';
      evtTituloInput.value = '';
      evtAcaoInput.value = '';
      evtResponsavelInput.value = '';
      evtTelefoneInput.value = '';
      evtInstagramInput.value = '';
      evtPromoterAcordoSelect.value = 'Permuta';
      evtPromoterTemaInput.value = '';
      evtPromoterConsumacaoSelect.value = 'livre';
      evtPromoterValorInput.value = '';
      evtPromoterItensInput.value = '';
      initialStatus = 'agendado';
      evtObsInput.value = '';
      btnDeleteEvent.classList.add('is-hidden');
    }

    syncModalFieldsForType(initialStatus);
    eventModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    evtTituloInput.focus();
  }

  function closeEventModal() {
    eventModalBackdrop.classList.remove('is-open');
    editingEventId = null;
    syncGlobalModalLock();
  }

  // =========================================================================
  // Filtros & Renderização
  // =========================================================================

  function hasActiveFilter() {
    return (
      activeTypeFilter !== 'all' ||
      activeStatusFilter !== 'all' ||
      searchTerm.trim() !== ''
    );
  }

  function matchesFilters(evt) {
    if (activeTypeFilter !== 'all' && evt.tipo !== activeTypeFilter) return false;
    if (activeStatusFilter !== 'all' && evt.status !== activeStatusFilter) return false;
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      const haystack = [
        evt.titulo,
        evt.acao,
        evt.responsavel,
        evt.instagram,
        evt.obs,
        formatDisplayDate(evt.data),
        TYPE_LABELS[evt.tipo] || ''
      ].join(' ').toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  }

  function getEventsByDateMap(year, applyFilter) {
    const map = new Map();
    state.events.forEach((evt) => {
      if (year !== undefined && !evt.data.startsWith(`${year}-`)) return;
      if (applyFilter && !matchesFilters(evt)) return;
      if (!map.has(evt.data)) map.set(evt.data, []);
      map.get(evt.data).push(evt);
    });
    return map;
  }

  function renderAll() {
    ensureYearPreloaded(viewYear);
    renderToolbarCounts();
    renderCalendar();
    renderRightPanel();
    if (dayModalBackdrop.classList.contains('is-open') && selectedDayKey) {
      renderDayModalList();
    }
  }

  function renderToolbarCounts() {
    const yearEvents = state.events.filter((e) => e.data.startsWith(`${viewYear}-`));
    countAllEl.textContent = String(yearEvents.length);
    countFeriadoEl.textContent = String(yearEvents.filter((e) => e.tipo === 'feriado').length);
    countPromoterEl.textContent = String(yearEvents.filter((e) => e.tipo === 'promoter').length);
    countSazonalEl.textContent = String(yearEvents.filter((e) => e.tipo === 'sazonal').length);
    countComemorativoEl.textContent = String(yearEvents.filter((e) => e.tipo === 'comemorativo').length);
    countPromocionalEl.textContent = String(yearEvents.filter((e) => e.tipo === 'promocional').length);
  }

  function renderCalendar() {
    btnViewMonthly.classList.toggle('is-active', viewMode === 'monthly');
    btnViewMonthly.setAttribute('aria-pressed', String(viewMode === 'monthly'));
    btnViewAnnual.classList.toggle('is-active', viewMode === 'annual');
    btnViewAnnual.setAttribute('aria-pressed', String(viewMode === 'annual'));

    if (viewMode === 'monthly') {
      calendarTitleEl.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
      monthlyCalendarWrap.classList.remove('is-hidden');
      annualCalendarWrap.classList.add('is-hidden');
      renderMonthlyGrid();
    } else {
      calendarTitleEl.textContent = `Calendário Anual ${viewYear}`;
      monthlyCalendarWrap.classList.add('is-hidden');
      annualCalendarWrap.classList.remove('is-hidden');
      renderAnnualGrid();
    }
  }

  function renderMonthlyGrid() {
    calendarGridEl.replaceChildren();
    const eventsByDate = getEventsByDateMap(undefined, hasActiveFilter());

    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
      let cellYear = viewYear;
      let cellMonth = viewMonth;
      let cellDay;
      let isOutside = false;

      if (i < startWeekday) {
        isOutside = true;
        cellDay = prevMonthLastDay - startWeekday + i + 1;
        cellMonth = viewMonth - 1;
        if (cellMonth < 0) {
          cellMonth = 11;
          cellYear -= 1;
        }
      } else if (i >= startWeekday + daysInMonth) {
        isOutside = true;
        cellDay = i - (startWeekday + daysInMonth) + 1;
        cellMonth = viewMonth + 1;
        if (cellMonth > 11) {
          cellMonth = 0;
          cellYear += 1;
        }
      } else {
        cellDay = i - startWeekday + 1;
      }

      const dateKey = toDateKey(cellYear, cellMonth, cellDay);
      const dayEvents = eventsByDate.get(dateKey) || [];

      const cellBtn = document.createElement('button');
      cellBtn.type = 'button';
      cellBtn.className = 'mkt-cal-day';
      if (isOutside) cellBtn.classList.add('is-outside');
      if (dateKey === todayKey) cellBtn.classList.add('is-today');
      if (dateKey === rightPanelDateKey) cellBtn.classList.add('is-selected');
      cellBtn.setAttribute('aria-label', `${formatDisplayDate(dateKey)} (${dayEvents.length} eventos)`);

      const topRow = document.createElement('div');
      topRow.className = 'day-top';

      const numSpan = document.createElement('span');
      numSpan.className = 'day-num tabular';
      numSpan.textContent = String(cellDay);
      topRow.appendChild(numSpan);
      cellBtn.appendChild(topRow);

      if (dayEvents.length > 0) {
        const meta = document.createElement('div');
        meta.className = 'day-meta';

        const counts = new Map();
        dayEvents.forEach((evt) => {
          counts.set(evt.tipo, (counts.get(evt.tipo) || 0) + 1);
        });

        TYPE_ORDER.forEach((tipo) => {
          const qty = counts.get(tipo) || 0;
          if (!qty) return;
          const tag = document.createElement('span');
          tag.className = `day-tag is-${tipo} tabular`;
          const label = qty === 1 ? TYPE_COUNT_SINGULAR[tipo] : TYPE_COUNT_PLURAL[tipo];
          tag.textContent = `${qty} ${label}`;
          meta.appendChild(tag);
        });

        cellBtn.appendChild(meta);
      }

      cellBtn.addEventListener('click', () => selectCalendarDate(dateKey));
      calendarGridEl.appendChild(cellBtn);
    }
  }

  function renderAnnualGrid() {
    annualCalendarGridEl.replaceChildren();
    const filtering = hasActiveFilter();
    const eventsByDate = getEventsByDateMap(viewYear, filtering);

    for (let m = 0; m < 12; m++) {
      const card = document.createElement('div');
      card.className = 'mini-month-card';

      const head = document.createElement('div');
      head.className = 'mini-month-head';

      const monthBtn = document.createElement('button');
      monthBtn.type = 'button';
      monthBtn.className = 'mini-month-title';
      monthBtn.textContent = MONTH_NAMES[m];
      monthBtn.title = `Abrir ${MONTH_NAMES[m]} ${viewYear} na visão mensal`;
      monthBtn.addEventListener('click', () => {
        viewMonth = m;
        viewMode = 'monthly';
        renderCalendar();
      });

      const monthPrefix = `${viewYear}-${pad2(m + 1)}-`;
      const monthEventCount = state.events.filter((e) => {
        if (!e.data.startsWith(monthPrefix)) return false;
        return filtering ? matchesFilters(e) : true;
      }).length;

      const countSpan = document.createElement('span');
      countSpan.className = 'mini-month-count tabular';
      countSpan.textContent = `${monthEventCount}`;
      head.append(monthBtn, countSpan);

      const weekdays = document.createElement('div');
      weekdays.className = 'mini-month-weekdays';
      ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach((d) => {
        const w = document.createElement('span');
        w.textContent = d;
        weekdays.appendChild(w);
      });

      const grid = document.createElement('div');
      grid.className = 'mini-month-grid';

      const startWeekday = new Date(viewYear, m, 1).getDay();
      const daysInMonth = new Date(viewYear, m + 1, 0).getDate();

      for (let blank = 0; blank < startWeekday; blank++) {
        const emptyCell = document.createElement('span');
        emptyCell.className = 'mini-day is-outside';
        grid.appendChild(emptyCell);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateKey = toDateKey(viewYear, m, d);
        const dayEvents = eventsByDate.get(dateKey) || [];

        const dayBtn = document.createElement('button');
        dayBtn.type = 'button';
        dayBtn.className = 'mini-day tabular';
        if (dateKey === todayKey) dayBtn.classList.add('is-today');
        if (dateKey === rightPanelDateKey) dayBtn.classList.add('is-selected');

        const num = document.createElement('span');
        num.textContent = String(d);
        dayBtn.appendChild(num);

        if (dayEvents.length > 0) {
          dayBtn.title = dayEvents.map((e) => `${TYPE_LABELS[e.tipo]}: ${e.titulo}`).join('\n');
          const dots = document.createElement('span');
          dots.className = 'mini-day-dots';
          const uniqueTypes = [...new Set(dayEvents.map((e) => e.tipo))].slice(0, 3);
          uniqueTypes.forEach((t) => {
            const dot = document.createElement('span');
            dot.className = `mkt-dot is-${t}`;
            dots.appendChild(dot);
          });
          dayBtn.appendChild(dots);
        }

        dayBtn.addEventListener('click', () => selectCalendarDate(dateKey));
        grid.appendChild(dayBtn);
      }

      card.append(head, weekdays, grid);
      annualCalendarGridEl.appendChild(card);
    }
  }

  function selectCalendarDate(dateKey) {
    rightPanelDateKey = dateKey;
    const [y, m] = dateKey.split('-').map(Number);
    if (y && m) {
      viewYear = y;
      viewMonth = m - 1;
      ensureYearPreloaded(viewYear);
    }
    if (hasActiveFilter()) {
      activeTypeFilter = 'all';
      activeStatusFilter = 'all';
      searchTerm = '';
      filterTabs.forEach((t) => {
        const isAll = t.dataset.type === 'all';
        t.classList.toggle('is-active', isAll);
        t.setAttribute('aria-selected', String(isAll));
      });
      filterStatusSelect.value = 'all';
      filterStatusSelect.className = 'status-select';
      searchInput.value = '';
    }
    renderAll();
  }

  function formatPromoterSummary(evt) {
    const parts = [];
    if (evt.acordo) parts.push(evt.acordo);
    if (evt.consumacaoTipo === 'valor' && evt.consumacaoValor) {
      parts.push(`Até R$ ${evt.consumacaoValor}`);
    } else if (evt.consumacaoTipo === 'livre') {
      parts.push('Cons. Livre');
    }
    return parts.join(' • ');
  }

  function renderRightPanel() {
    weekFocusListEl.replaceChildren();
    const filtering = hasActiveFilter();

    let items;
    if (filtering) {
      rightPanelTitleEl.textContent = 'Eventos Filtrados';
      rightDayControlsEl.classList.add('is-hidden');
      items = state.events
        .filter((e) => e.data.startsWith(`${viewYear}-`) && matchesFilters(e))
        .sort((a, b) => a.data.localeCompare(b.data));
    } else {
      const rightYear = Number(rightPanelDateKey.split('-')[0]);
      if (rightYear) ensureYearPreloaded(rightYear);
      rightDayControlsEl.classList.remove('is-hidden');

      const dtPanel = parseDateKey(rightPanelDateKey);
      const tomorrowKey = addDaysToDateKey(todayKey, 1);
      if (rightPanelDateKey === todayKey) {
        rightPanelTitleEl.textContent = `Hoje • ${formatShortDate(rightPanelDateKey)}`;
      } else if (rightPanelDateKey === tomorrowKey) {
        rightPanelTitleEl.textContent = `Amanhã • ${formatShortDate(rightPanelDateKey)}`;
      } else {
        rightPanelTitleEl.textContent = `${WEEKDAY_SHORT[dtPanel.getDay()]} • ${formatDisplayDate(rightPanelDateKey)}`;
      }

      items = state.events.filter((e) => e.data === rightPanelDateKey);
    }

    weekSummaryPillEl.textContent = `${items.length} ${items.length === 1 ? 'ação' : 'ações'}`;

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = filtering
        ? 'Nenhum evento encontrado com os filtros selecionados.'
        : `Nenhum evento ou ação para ${formatDisplayDate(rightPanelDateKey)}.`;
      weekFocusListEl.appendChild(empty);
      return;
    }

    items.forEach((evt) => {
      const card = document.createElement('div');
      card.className = 'week-focus-item';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      if (evt.status === 'concluido' || evt.status === 'cancelado' || evt.status === 'nao_compareceu') {
        card.classList.add('is-done');
      }

      const dt = parseDateKey(evt.data);
      const dayLabel = evt.data === todayKey
        ? `Hoje • ${formatShortDate(evt.data)}`
        : `${WEEKDAY_SHORT[dt.getDay()]} ${formatShortDate(evt.data)}`;

      const info = document.createElement('div');
      info.className = 'week-focus-info';

      const top = document.createElement('div');
      top.className = 'week-focus-top';

      const datePill = document.createElement('span');
      datePill.className = 'week-focus-date tabular';
      datePill.textContent = dayLabel;

      const title = document.createElement('span');
      title.className = 'week-focus-title';
      title.textContent = evt.titulo;

      top.append(datePill, createTypeBadge(evt.tipo), title);
      info.appendChild(top);

      if (evt.tipo === 'promoter') {
        const summary = formatPromoterSummary(evt);
        if (evt.responsavel || evt.telefone || evt.instagram || summary) {
          const foot = document.createElement('div');
          foot.className = 'week-focus-foot';

          if (evt.responsavel) {
            const respName = document.createElement('span');
            respName.textContent = evt.responsavel;
            foot.appendChild(respName);
          }

          if (evt.telefone) {
            const waLink = document.createElement('a');
            waLink.className = 'week-focus-link is-wa tabular';
            waLink.href = buildWhatsAppUrl(evt.telefone, evt.titulo, evt.data);
            waLink.target = '_blank';
            waLink.rel = 'noopener noreferrer';
            waLink.textContent = formatPhone(evt.telefone);
            waLink.addEventListener('click', (e) => e.stopPropagation());
            foot.appendChild(waLink);
          }

          if (evt.instagram) {
            const igHandle = normalizeInstagramHandle(evt.instagram);
            const igLink = document.createElement('a');
            igLink.className = 'week-focus-link';
            igLink.href = buildInstagramUrl(igHandle);
            igLink.target = '_blank';
            igLink.rel = 'noopener noreferrer';
            igLink.textContent = igHandle;
            igLink.addEventListener('click', (e) => e.stopPropagation());
            foot.appendChild(igLink);
          }

          if (summary) {
            const sumSpan = document.createElement('span');
            sumSpan.textContent = summary;
            foot.appendChild(sumSpan);
          }

          info.appendChild(foot);
        }
      }

      card.append(info);
      if (evt.tipo !== 'feriado') {
        card.appendChild(
          createStatusSelect(evt, (newStatus) => {
            evt.status = newStatus;
            renderAll();
          })
        );
      }
      card.addEventListener('click', () => openEventModal({ event: evt }));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openEventModal({ event: evt });
        }
      });

      weekFocusListEl.appendChild(card);
    });
  }

  // =========================================================================
  // Modal do Dia
  // =========================================================================

  function renderDayModalList() {
    dayModalList.replaceChildren();
    const dayEvents = state.events.filter((e) => e.data === selectedDayKey);

    if (dayEvents.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhum evento ou data marcada para este dia.';
      dayModalList.appendChild(empty);
      return;
    }

    dayEvents.forEach((evt) => {
      const item = document.createElement('div');
      item.className = 'day-reserva-card';

      const info = document.createElement('div');
      info.className = 'day-reserva-info';

      const top = document.createElement('div');
      top.className = 'week-focus-meta';
      top.appendChild(createTypeBadge(evt.tipo));

      const title = document.createElement('strong');
      title.textContent = evt.titulo;
      top.appendChild(title);

      const actionDesc = document.createElement('p');
      actionDesc.className = 'day-reserva-meta';
      actionDesc.textContent = evt.acao || 'Sem ação descrita.';

      info.append(top, actionDesc);

      if (evt.tipo === 'promoter') {
        const summary = formatPromoterSummary(evt);
        if (evt.responsavel || evt.telefone || evt.instagram || summary) {
          const respLine = document.createElement('div');
          respLine.className = 'day-reserva-meta week-focus-foot';

          if (evt.responsavel) {
            const respLabel = document.createElement('span');
            respLabel.textContent = evt.responsavel;
            respLine.appendChild(respLabel);
          }

          if (evt.telefone) {
            const waLink = document.createElement('a');
            waLink.className = 'week-focus-link is-wa tabular';
            waLink.href = buildWhatsAppUrl(evt.telefone, evt.titulo, evt.data);
            waLink.target = '_blank';
            waLink.rel = 'noopener noreferrer';
            waLink.textContent = formatPhone(evt.telefone);
            respLine.appendChild(waLink);
          }

          if (evt.instagram) {
            const igHandle = normalizeInstagramHandle(evt.instagram);
            const igLink = document.createElement('a');
            igLink.className = 'week-focus-link';
            igLink.href = buildInstagramUrl(igHandle);
            igLink.target = '_blank';
            igLink.rel = 'noopener noreferrer';
            igLink.textContent = igHandle;
            respLine.appendChild(igLink);
          }

          if (summary) {
            const sumSpan = document.createElement('span');
            sumSpan.textContent = summary;
            respLine.appendChild(sumSpan);
          }

          info.appendChild(respLine);
        }

        if (evt.tema || evt.consumacaoItens) {
          const extraLine = document.createElement('p');
          extraLine.className = 'day-reserva-meta';
          const parts = [];
          if (evt.tema) parts.push(`Tema: ${evt.tema}`);
          if (evt.consumacaoItens) parts.push(`Consumo: ${evt.consumacaoItens}`);
          extraLine.textContent = parts.join(' • ');
          info.appendChild(extraLine);
        }
      }

      const controls = document.createElement('div');
      controls.className = 'day-reserva-actions';

      if (evt.tipo !== 'feriado') {
        controls.appendChild(
          createStatusSelect(evt, (newStatus) => {
            evt.status = newStatus;
            renderAll();
          })
        );
      }

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-flat';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => openEventModal({ event: evt }));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger-outline';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', () => confirmDeleteEvent(evt));

      controls.append(editBtn, delBtn);
      item.append(info, controls);
      dayModalList.appendChild(item);
    });
  }

  // =========================================================================
  // CRUD & Confirmação
  // =========================================================================

  async function confirmDeleteEvent(evt) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir evento',
      message: `Deseja excluir "${evt.titulo}" (${formatDisplayDate(evt.data)})?`,
      confirmLabel: 'Excluir',
      cancelLabel: 'Cancelar',
      danger: true
    });

    if (!confirmed) return;

    state.events = state.events.filter((item) => item.id !== evt.id);
    if (editingEventId === evt.id) {
      closeEventModal();
    }
    renderAll();
  }

  function handleSaveEvent(e) {
    e.preventDefault();
    const data = evtDataInput.value.trim();
    const tipo = evtTipoSelect.value;
    const titulo = evtTituloInput.value.trim();
    const acao = evtAcaoInput.value.trim();
    const isPromoter = tipo === 'promoter';
    const isFeriado = tipo === 'feriado';
    const responsavel = isPromoter ? evtResponsavelInput.value.trim() : '';
    const telefone = isPromoter ? evtTelefoneInput.value.replace(/\D/g, '').slice(0, 11) : '';
    const instagram = isPromoter ? normalizeInstagramHandle(evtInstagramInput.value) : '';
    const acordo = isPromoter ? evtPromoterAcordoSelect.value : '';
    const tema = isPromoter ? evtPromoterTemaInput.value.trim() : '';
    const consumacaoTipo = isPromoter ? evtPromoterConsumacaoSelect.value : '';
    const consumacaoValor = isPromoter && consumacaoTipo === 'valor' ? Number(evtPromoterValorInput.value || 0) : 0;
    const consumacaoItens = isPromoter ? evtPromoterItensInput.value.trim() : '';
    const status = isFeriado ? 'planejado' : evtStatusSelect.value;
    const obs = evtObsInput.value.trim();

    if (!data || !titulo) {
      eventFormMsg.textContent = 'Preencha a data e o título do evento.';
      eventFormMsg.classList.remove('is-hidden');
      return;
    }

    const evtYear = Number(data.split('-')[0]);
    if (evtYear) ensureYearPreloaded(evtYear);

    if (editingEventId) {
      const target = state.events.find((item) => item.id === editingEventId);
      if (target) {
        target.data = data;
        target.tipo = tipo;
        target.titulo = titulo;
        target.acao = acao;
        target.responsavel = responsavel;
        target.telefone = telefone;
        target.instagram = instagram;
        target.acordo = acordo;
        target.tema = tema;
        target.consumacaoTipo = consumacaoTipo;
        target.consumacaoValor = consumacaoValor;
        target.consumacaoItens = consumacaoItens;
        target.status = status;
        target.obs = obs;
      }
    } else {
      state.events.push({
        id: `evt-${Date.now()}-${nextCustomId++}`,
        data,
        tipo,
        titulo,
        acao,
        responsavel,
        telefone,
        instagram,
        acordo,
        tema,
        consumacaoTipo,
        consumacaoValor,
        consumacaoItens,
        status,
        obs
      });
    }

    closeEventModal();
    renderAll();
  }

  // =========================================================================
  // Listeners
  // =========================================================================

  btnViewMonthly.addEventListener('click', () => {
    viewMode = 'monthly';
    renderCalendar();
  });

  btnViewAnnual.addEventListener('click', () => {
    viewMode = 'annual';
    renderCalendar();
  });

  btnPrevPeriod.addEventListener('click', () => {
    if (viewMode === 'monthly') {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
    } else {
      viewYear -= 1;
    }
    renderAll();
  });

  btnNextPeriod.addEventListener('click', () => {
    if (viewMode === 'monthly') {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
    } else {
      viewYear += 1;
    }
    renderAll();
  });

  btnToday.addEventListener('click', () => {
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    renderAll();
  });

  btnRightPrevDay.addEventListener('click', () => {
    rightPanelDateKey = addDaysToDateKey(rightPanelDateKey, -1);
    renderCalendar();
    renderRightPanel();
  });

  btnRightToday.addEventListener('click', () => {
    rightPanelDateKey = todayKey;
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    renderAll();
  });

  btnRightNextDay.addEventListener('click', () => {
    rightPanelDateKey = addDaysToDateKey(rightPanelDateKey, 1);
    renderCalendar();
    renderRightPanel();
  });

  btnAddEventRightDay.addEventListener('click', () => {
    openEventModal({ defaultDate: rightPanelDateKey || todayKey });
  });

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      filterTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      activeTypeFilter = tab.dataset.type || 'all';
      renderCalendar();
      renderRightPanel();
    });
  });

  filterStatusSelect.addEventListener('change', () => {
    activeStatusFilter = filterStatusSelect.value || 'all';
    filterStatusSelect.className = activeStatusFilter === 'all'
      ? 'status-select'
      : `status-select is-${activeStatusFilter}`;
    renderCalendar();
    renderRightPanel();
  });

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    renderCalendar();
    renderRightPanel();
  });

  btnOpenNewEvent.addEventListener('click', () => openEventModal({ defaultDate: todayKey }));
  btnAddEventFromDay.addEventListener('click', () => openEventModal({ defaultDate: selectedDayKey || todayKey }));

  btnCloseDayModal.addEventListener('click', closeDayModal);
  dayModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dayModalBackdrop) closeDayModal();
  });

  btnCloseEventModal.addEventListener('click', closeEventModal);
  btnCancelEventModal.addEventListener('click', closeEventModal);
  eventModalBackdrop.addEventListener('click', (e) => {
    if (e.target === eventModalBackdrop) closeEventModal();
  });

  btnDeleteEvent.addEventListener('click', () => {
    const target = state.events.find((item) => item.id === editingEventId);
    if (target) confirmDeleteEvent(target);
  });

  evtTipoSelect.addEventListener('change', () => syncModalFieldsForType());
  evtPromoterConsumacaoSelect.addEventListener('change', syncConsumacaoValorVisibility);
  evtStatusSelect.addEventListener('change', syncModalStatusSelectClass);
  evtTelefoneInput.addEventListener('input', () => applyPhoneMask(evtTelefoneInput));
  eventForm.addEventListener('submit', handleSaveEvent);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (eventModalBackdrop.classList.contains('is-open')) {
      closeEventModal();
    } else if (dayModalBackdrop.classList.contains('is-open')) {
      closeDayModal();
    }
  });

  // Inicialização
  ensureYearPreloaded(viewYear);
  seedOperationalSamples();
  renderAll();
})();
