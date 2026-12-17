'use strict';

(function () {
  const PAGE_SIZE = 20;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STATUS_OPTIONS = [
    { value: 'pendente', label: 'Pendente' },
    { value: 'em_analise', label: 'Em análise' },
    { value: 'resolvido', label: 'Resolvido' }
  ];

  const STATUS_LABELS = {
    pendente: 'Pendente',
    em_analise: 'Em análise',
    resolvido: 'Resolvido'
  };

  const TYPE_BADGE_CLASSES = {
    Elogio: 'is-elogio',
    'Reclamação': 'is-reclamacao',
    'Sugestão': 'is-sugestao',
    'Cardápio': 'is-produto'
  };

  let activeTypeFilter = 'all';
  let activeSourceFilter = 'all';
  let searchTerm = '';
  let historySearchTerm = '';
  let bonusFeedbackItem = null;
  let currentPage = 1;
  let unsubscribeStore = null;
  let searchDebounceTimer = null;

  const state = {
    cupons: [],
    historico: [],
    feedbacks: [],
    pagination: { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 },
    counts: { all: 0, Elogio: 0, 'Reclamação': 0, 'Sugestão': 0 }
  };

  // DOM — Toolbar e Tabela
  const filterTabs = document.querySelectorAll('.filter-tab');
  const countAllEl = document.getElementById('countAll');
  const countElogioEl = document.getElementById('countElogio');
  const countReclamacaoEl = document.getElementById('countReclamacao');
  const countSugestaoEl = document.getElementById('countSugestao');

  const btnOpenSourceFilter = document.getElementById('btnOpenSourceFilter');
  const sourceFilterPopover = document.getElementById('sourceFilterPopover');
  const searchInput = document.getElementById('feedbackSearchInput');
  const btnOpenHistoryDrawer = document.getElementById('btnOpenHistoryDrawer');
  const tableBody = document.getElementById('feedbackTableBody');
  const paginationInfo = document.getElementById('paginationInfo');
  const paginationControls = document.getElementById('paginationControls');

  // DOM — Modal Detalhes
  const detailModalBackdrop = document.getElementById('detailModalBackdrop');
  const detailModalTitle = document.getElementById('detailModalTitle');
  const detailDescBlock = document.getElementById('detailDescBlock');
  const detailProductBlock = document.getElementById('detailProductBlock');
  const fbProductImg = document.getElementById('fbProductImg');
  const fbProductNoImg = document.getElementById('fbProductNoImg');
  const fbProductName = document.getElementById('fbProductName');
  const fbProductCategory = document.getElementById('fbProductCategory');
  const fbProductPrice = document.getElementById('fbProductPrice');
  const fbProductDesc = document.getElementById('fbProductDesc');
  const fbProductClientFeedback = document.getElementById('fbProductClientFeedback');
  const btnCloseDetailModal = document.getElementById('btnCloseDetailModal');
  const btnDetailClose = document.getElementById('btnDetailClose');
  const btnDetailWhatsapp = document.getElementById('btnDetailWhatsapp');
  const detailNome = document.getElementById('detailNome');
  const detailCodigo = document.getElementById('detailCodigo');
  const detailData = document.getElementById('detailData');
  const detailTipo = document.getElementById('detailTipo');
  const detailFonteItem = document.getElementById('detailFonteItem');
  const detailFonte = document.getElementById('detailFonte');
  const detailProdutoCatItem = document.getElementById('detailProdutoCatItem');
  const detailProdutoCat = document.getElementById('detailProdutoCat');
  const detailProdutoItem = document.getElementById('detailProdutoItem');
  const detailProdutoNome = document.getElementById('detailProdutoNome');
  const detailAvaliacao = document.getElementById('detailAvaliacao');
  const detailContato = document.getElementById('detailContato');
  const detailStatus = document.getElementById('detailStatus');
  const detailDescricao = document.getElementById('detailDescricao');

  const mimoTrackingModalBackdrop = document.getElementById('mimoTrackingModalBackdrop');
  const btnCloseMimoTrackingModal = document.getElementById('btnCloseMimoTrackingModal');
  const mimoTrackingBody = document.getElementById('mimoTrackingBody');

  // DOM — Modal Enviar Mimo (Bônus)
  const bonusModalBackdrop = document.getElementById('bonusModalBackdrop');
  const btnCloseBonusModal = document.getElementById('btnCloseBonusModal');
  const btnCancelBonusModal = document.getElementById('btnCancelBonusModal');
  const btnSendBonusWa = document.getElementById('btnSendBonusWa');
  const btnCopyBonusGoogle = document.getElementById('btnCopyBonusGoogle');
  const bonusForm = document.getElementById('bonusForm');
  const bonusClientPreview = document.getElementById('bonusClientPreview');
  const bonusFeedbackMeta = document.getElementById('bonusFeedbackMeta');
  const bonusCupomSelect = document.getElementById('bonusCupomSelect');
  const bonusPhoneInput = document.getElementById('bonusPhoneInput');
  const bonusMessageText = document.getElementById('bonusMessageText');
  const bonusFormMsg = document.getElementById('bonusFormMsg');

  // DOM — Abas e Consumação dentro do Modal Enviar Mimo
  const bonusModalTabs = document.querySelectorAll('[data-bonus-tab]');
  const bonusTabConsumacao = document.getElementById('bonusTabConsumacao');
  const bonusConsumacaoForm = document.getElementById('bonusConsumacaoForm');
  const bonusConsNome = document.getElementById('bonusConsNome');
  const bonusConsContato = document.getElementById('bonusConsContato');
  const bonusConsEvento = document.getElementById('bonusConsEvento');
  const bonusConsModalidade = document.getElementById('bonusConsModalidade');
  const bonusConsValorField = document.getElementById('bonusConsValorField');
  const bonusConsValorTotal = document.getElementById('bonusConsValorTotal');
  const bonusConsProdutosField = document.getElementById('bonusConsProdutosField');
  const bonusConsProdutosSearch = document.getElementById('bonusConsProdutosSearch');
  const bonusConsProdutosList = document.getElementById('bonusConsProdutosList');
  const bonusConsLinkedWrap = document.getElementById('bonusConsLinkedWrap');
  const bonusConsLinkedList = document.getElementById('bonusConsLinkedList');
  const bonusConsValidade = document.getElementById('bonusConsValidade');
  const bonusConsDescricao = document.getElementById('bonusConsDescricao');
  const bonusConsFormMsg = document.getElementById('bonusConsFormMsg');
  const btnCancelBonusConsModal = document.getElementById('btnCancelBonusConsModal');
  const btnSubmitBonusConsModal = document.getElementById('btnSubmitBonusConsModal');
  const bonusConsumacaoResult = document.getElementById('bonusConsumacaoResult');
  const bonusConsResCode = document.getElementById('bonusConsResCode');
  const bonusConsResMessage = document.getElementById('bonusConsResMessage');
  const btnCopyBonusConsLink = document.getElementById('btnCopyBonusConsLink');
  const btnOpenBonusConsPage = document.getElementById('btnOpenBonusConsPage');
  const btnSendBonusConsWa = document.getElementById('btnSendBonusConsWa');

  // DOM — Drawer Lateral Direito (Histórico)
  const historyDrawerBackdrop = document.getElementById('historyDrawerBackdrop');
  const btnCloseHistoryDrawer = document.getElementById('btnCloseHistoryDrawer');
  const historySearchInput = document.getElementById('historySearchInput');
  const historyList = document.getElementById('historyList');

  // =========================================================================
  // Utilitários
  // =========================================================================

  function formatDisplayDate(dateKey) {
    if (!dateKey || !dateKey.includes('-')) return '--/--/----';
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
  }

  function onlyDigits(str) {
    return String(str || '').replace(/\D/g, '');
  }

  function buildWhatsAppUrl(phone, nome, codigo) {
    const digits = onlyDigits(phone);
    if (digits.length < 10) return '#';
    const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
    const msg = `Olá, ${nome}! Tudo bem? Aqui é da THE BOSS Burger sobre o seu feedback (#${codigo}).`;
    return `https://wa.me/${fullNumber}?text=${encodeURIComponent(msg)}`;
  }

  function getSentimentoLabel(estrelasNum) {
    if (estrelasNum >= 4) return 'Positivo';
    if (estrelasNum === 3) return 'Neutro';
    return 'Negativo';
  }

  function createSvgIcon(paths) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach((def) => {
      const el = document.createElementNS(SVG_NS, def.tag);
      Object.entries(def.attrs).forEach(([k, v]) => el.setAttribute(k, v));
      svg.appendChild(el);
    });
    return svg;
  }

  function createStarIcon() {
    return createSvgIcon([
      {
        tag: 'polygon',
        attrs: { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }
      }
    ]);
  }

  function createWhatsAppIcon() {
    return createSvgIcon([
      {
        tag: 'path',
        attrs: {
          d: 'M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-1.984 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3-1.297-4.953-4.328-5.109-4.531-.156-.203-1.219-1.625-1.219-3.094s.766-2.188 1.047-2.484c.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.453.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.703.813 2 .953.297.141.484.219.563.344.078.125.078.719-.172 1.422z'
        }
      }
    ]);
  }

  function createCheckIcon() {
    return createSvgIcon([
      { tag: 'polyline', attrs: { points: '20 6 9 17 4 12' } }
    ]);
  }

  function createCategoryIcon(tipoLabel) {
    if (tipoLabel === 'Elogio') {
      return createSvgIcon([
        {
          tag: 'path',
          attrs: { d: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z' }
        }
      ]);
    }
    if (tipoLabel === 'Reclamação') {
      return createSvgIcon([
        {
          tag: 'path',
          attrs: { d: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' }
        },
        { tag: 'line', attrs: { x1: '12', y1: '9', x2: '12', y2: '13' } },
        { tag: 'line', attrs: { x1: '12', y1: '17', x2: '12.01', y2: '17' } }
      ]);
    }
    if (tipoLabel === 'Sugestão') {
      return createSvgIcon([
        {
          tag: 'path',
          attrs: { d: 'M9 18h6' }
        },
        { tag: 'path', attrs: { d: 'M10 22h4' } },
        {
          tag: 'path',
          attrs: { d: 'M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14' }
        }
      ]);
    }
    if (tipoLabel === 'Atendimento') {
      return createSvgIcon([
        { tag: 'path', attrs: { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' } },
        { tag: 'circle', attrs: { cx: '9', cy: '7', r: '4' } },
        { tag: 'path', attrs: { d: 'M22 21v-2a4 4 0 0 0-3-3.87' } },
        { tag: 'path', attrs: { d: 'M16 3.13a4 4 0 0 1 0 7.75' } }
      ]);
    }
    return createSvgIcon([
      { tag: 'path', attrs: { d: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z' } },
      { tag: 'polyline', attrs: { points: '3.27 6.96 12 12.01 20.73 6.96' } },
      { tag: 'line', attrs: { x1: '12', y1: '22.08', x2: '12', y2: '12' } }
    ]);
  }

  function formatPhone(raw) {
    const digits = onlyDigits(raw).slice(0, 11);
    if (digits.length > 6) {
      return digits.length === 11
        ? `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
        : `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    if (digits.length > 2) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    return digits;
  }

  function formatNowTimestamp() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
  }

  function syncModalBackdropLock() {
    const anyOpen = Boolean(document.querySelector('.modal-backdrop.is-open, .drawer-backdrop.is-open'));
    document.documentElement.classList.toggle('has-modal-open', anyOpen);
    document.body.classList.toggle('has-modal-open', anyOpen);
    const shell = document.querySelector('.painel-shell');
    if (shell) {
      if (anyOpen) shell.setAttribute('inert', '');
      else shell.removeAttribute('inert');
    }
  }

  function normalizeTipo(tipo) {
    if (tipo === 'Qualidade do Pedido' || tipo === 'Produto') return 'Cardápio';
    if (tipo === 'Atendimento') return 'Elogio';
    return tipo;
  }

  function getTypeBadgeClass(tipo) {
    return TYPE_BADGE_CLASSES[normalizeTipo(tipo)] || '';
  }

  // =========================================================================
  // Filtros e Contagens
  // =========================================================================

  function syncToolbarContext() {
    const hasFilter = activeSourceFilter !== 'all';
    btnOpenSourceFilter.classList.toggle('is-active', hasFilter);
    btnOpenSourceFilter.title = 'Filtrar por fonte';
    btnOpenSourceFilter.setAttribute('aria-label', 'Filtrar por fonte');
  }

  function closeSourceFilterPopover() {
    sourceFilterPopover.classList.add('is-hidden');
    btnOpenSourceFilter.setAttribute('aria-expanded', 'false');
  }

  function openSourceFilterPopover() {
    if (!sourceFilterPopover.classList.contains('is-hidden')) {
      closeSourceFilterPopover();
      return;
    }

    const currentVal = activeSourceFilter;
    const options = [
      { value: 'all', label: 'Todos' },
      { value: 'Site', label: 'Site' },
      { value: 'Cardápio', label: 'Cardápio' },
      { value: 'Google', label: 'Google' },
      { value: 'Instagram', label: 'Instagram' },
      { value: 'Facebook', label: 'Facebook' },
      { value: 'WhatsApp', label: 'WhatsApp' }
    ];

    sourceFilterPopover.replaceChildren();

    options.forEach((opt) => {
      const optionBtn = document.createElement('button');
      optionBtn.type = 'button';
      optionBtn.className = `col-filter-option${opt.value === currentVal ? ' is-selected' : ''}`;
      optionBtn.setAttribute('role', 'menuitemradio');
      optionBtn.setAttribute('aria-checked', opt.value === currentVal ? 'true' : 'false');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = opt.label;
      optionBtn.appendChild(labelSpan);

      if (opt.value === currentVal) {
        optionBtn.appendChild(createCheckIcon());
      }

      optionBtn.addEventListener('click', () => {
        activeSourceFilter = opt.value;
        currentPage = 1;
        closeSourceFilterPopover();
        syncToolbarContext();
        loadFeedbacks();
      });

      sourceFilterPopover.appendChild(optionBtn);
    });

    sourceFilterPopover.classList.remove('is-hidden');
    const rect = btnOpenSourceFilter.getBoundingClientRect();
    const popWidth = sourceFilterPopover.offsetWidth || 180;
    const left = Math.min(rect.left, window.innerWidth - popWidth - 12);
    sourceFilterPopover.style.top = `${Math.round(rect.bottom + 6)}px`;
    sourceFilterPopover.style.left = `${Math.max(12, Math.round(left))}px`;
    btnOpenSourceFilter.setAttribute('aria-expanded', 'true');
  }

  function isCardapioFeedback(item) {
    return normalizeTipo(item.tipo) === 'Cardápio' || item.fonte === 'Cardápio' || Boolean(item.produtoNome || item.produtoId);
  }

  function getFilteredFeedbacks() {
    const query = searchTerm.trim().toLowerCase();
    return state.feedbacks
      .filter((item) => {
        const tipo = normalizeTipo(item.tipo);
        if (activeTypeFilter !== 'all' && tipo !== activeTypeFilter) {
          return false;
        }
        if (activeSourceFilter !== 'all' && item.fonte !== activeSourceFilter) {
          return false;
        }
        if (!query) return true;
        const haystack = [
          item.nome,
          item.codigo,
          item.contato,
          tipo,
          item.fonte,
          item.produtoCategoria,
          item.produtoNome,
          item.descricao
        ].join(' ').toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => b.data.localeCompare(a.data));
  }

  function updateTabCounts() {
    const counts = state.counts || {};
    countAllEl.textContent = String(counts.all || 0);
    countElogioEl.textContent = String(counts.Elogio || 0);
    countReclamacaoEl.textContent = String(counts['Reclamação'] || 0);
    countSugestaoEl.textContent = String(counts['Sugestão'] || 0);
  }

  // =========================================================================
  // Renderização da Tabela (20 linhas fixas por página)
  // =========================================================================

  function createEmptyRow(rowNumber) {
    const tr = document.createElement('tr');
    tr.className = 'is-empty-row';

    for (let i = 0; i < 11; i += 1) {
      const td = document.createElement('td');
      if (i === 0) {
        td.className = 'col-index tabular';
        td.textContent = String(rowNumber);
      } else {
        td.textContent = '—';
      }
      tr.appendChild(td);
    }
    return tr;
  }

  function renderTable() {
    updateTabCounts();

    const pageItems = state.feedbacks;
    const total = state.pagination.total || 0;
    const totalPages = Math.max(1, state.pagination.totalPages || Math.ceil(total / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = (currentPage - 1) * PAGE_SIZE;

    tableBody.replaceChildren();

    for (let i = 0; i < PAGE_SIZE; i += 1) {
      const rowNumber = startIndex + i + 1;
      const item = pageItems[i];
      if (!item) {
        tableBody.appendChild(createEmptyRow(rowNumber));
        continue;
      }

      const tr = document.createElement('tr');

      // #
      const tdIndex = document.createElement('td');
      tdIndex.className = 'col-index tabular';
      tdIndex.textContent = String(rowNumber);

      // Data
      const tdData = document.createElement('td');
      tdData.className = 'tabular';
      tdData.textContent = formatDisplayDate(item.data);

      // Código
      const tdCodigo = document.createElement('td');
      tdCodigo.className = 'col-code tabular';
      tdCodigo.textContent = item.codigo;

      const tipoLabel = normalizeTipo(item.tipo);

      // Coluna Tipo
      const tdCat = document.createElement('td');
      const typeBadge = document.createElement('span');
      typeBadge.className = `feedback-type-badge ${getTypeBadgeClass(tipoLabel)}`;
      typeBadge.textContent = tipoLabel;
      tdCat.appendChild(typeBadge);

      // Coluna Fonte
      const tdFonteOrProduto = document.createElement('td');
      const sourceText = document.createElement('span');
      sourceText.className = 'feedback-source-text';
      sourceText.textContent = tipoLabel === 'Cardápio' ? 'Produto' : (item.fonte || 'Site');
      tdFonteOrProduto.appendChild(sourceText);

      // Avaliação (quantidade numérica X/5)
      const tdAvaliacao = document.createElement('td');
      tdAvaliacao.className = 'col-fb-stars';
      const starsWrap = document.createElement('span');
      const starsClass = item.estrelasNum <= 2 ? 'is-low' : (item.estrelasNum === 3 ? 'is-mid' : '');
      starsWrap.className = `feedback-stars tabular ${starsClass}`.trim();
      starsWrap.title = `${item.estrelasNum} de 5 (${getSentimentoLabel(item.estrelasNum)})`;
      starsWrap.textContent = `${item.estrelasNum}/5`;
      tdAvaliacao.appendChild(starsWrap);

      // Status (<select> estilizado)
      const tdStatus = document.createElement('td');
      const select = document.createElement('select');
      select.className = `status-select is-table-pill is-${item.status}`;
      select.setAttribute('aria-label', `Status do feedback ${item.codigo}`);
      STATUS_OPTIONS.forEach((opt) => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        if (opt.value === item.status) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener('change', async (e) => {
        const nextStatus = e.target.value;
        const prevStatus = item.status;
        if (nextStatus === prevStatus) return;

        select.className = `status-select is-table-pill is-${nextStatus}`;

        try {
          await window.BossStore.mutate('feedbacks:list:', {
            applyLocal: (cached) => {
              if (!cached || !Array.isArray(cached.items)) return cached;
              const target = cached.items.find((f) => f.id === item.id);
              if (target) target.status = nextStatus;
              return cached;
            },
            requestFn: async () => {
              const res = await fetch('/api/painel/feedbacks', {
                method: 'PATCH',
                keepalive: true,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: item.id, status: nextStatus })
              });
              const payload = await res.json().catch(() => ({}));
              if (!res.ok || !payload.success) {
                throw new Error(payload.message || 'Falha ao atualizar status.');
              }
              return payload;
            },
            onError: (err) => {
              window.BossConfirm.ask({
                title: 'Erro ao atualizar status',
                message: err.message || 'Não foi possível salvar o status no Supabase.',
                confirmLabel: 'OK',
                cancelLabel: 'Fechar'
              });
            }
          });
          if (window.BossToast) window.BossToast.success('Status do feedback atualizado.');
          recordFeedbackHistorico({
            feedback_id: item.id,
            codigo_feedback: item.codigo,
            acao: `Status alterado para ${STATUS_LABELS[nextStatus] || nextStatus}`,
            cliente: item.nome,
            telefone: item.contato || 'sem_contato',
            detalhe: STATUS_LABELS[nextStatus] || nextStatus
          });
        } catch {
          // Rollback já tratado pelo BossStore
        }
      });
      tdStatus.appendChild(select);

      // Nome
      const tdNome = document.createElement('td');
      tdNome.className = 'col-client';
      tdNome.title = item.nome;
      tdNome.textContent = item.nome;

      // Contato (telefone + botão WhatsApp ou sem_contato)
      const tdContato = document.createElement('td');
      tdContato.className = 'col-contact tabular';
      if (!item.contato || item.contato === 'sem_contato') {
        const googleLink = document.createElement('a');
        googleLink.className = 'feedback-contact-link';
        googleLink.href = 'https://www.google.com/search?q=theboss+burguer+jundiai&num=10&sca_esv=0c6d1e75bf77ebf8&sxsrf=AKL5yDg_TZ4WsoqtwI3N3k-9X6AqWG5XrQ%3A1797187601058&ei=Eegea4aIA_C-5OUP0468iQw&biw=1366&bih=599&uact=5&oq=theboss+burguer+jundiai&gs_lp=Egxnd3Mtd2l6LXNlcnAiF3RoZWJvc3MgYnVyZ3VlciBqdW5kaWFpSPsKUPkDWOwJcAF4AZABAJgBdaAB3QaqAQMwLji4AQPIAQD4AQGYAgOgApACwgIKEAAYRxjWBBiwA8ICFxAuGNwGGLgGGNoGGNgCGMgDGLAD2AEBwgIHECMYsAIYJ8ICBxAAGIAEGA3CAg0QLhiABBgNGMcBGK8BwgIGEAAYHhgNwgIIEAAYHhgNGArCAggQABgIGB4YDcICBRAAGO8FwgIIEAAYgAQYogSYAwCIBgGQBgm6BgQIARgZkgcDMS4yoAefGbIHAzAuMrgHgQLCBwMyLTPIBxOACAE&sclient=gws-wiz-serp#mpd=~10115441652858642902/customers/reviews?p%3DCg51cGRhdGV0aW1lZGVzYxIJdW5yZXBsaWVk';
        googleLink.target = '_blank';
        googleLink.rel = 'noopener noreferrer';
        googleLink.title = 'Ver avaliações no Google';
        googleLink.setAttribute('aria-label', 'Ver no Google');
        googleLink.textContent = 'Ver no Google';
        tdContato.appendChild(googleLink);
      } else {
        const waLink = document.createElement('a');
        waLink.className = 'feedback-contact-link';
        waLink.href = buildWhatsAppUrl(item.contato, item.nome, item.codigo);
        waLink.target = '_blank';
        waLink.rel = 'noopener noreferrer';
        waLink.title = `Conversar com ${item.nome} no WhatsApp`;
        waLink.setAttribute('aria-label', `WhatsApp de ${item.nome}`);
        waLink.textContent = item.contato;
        tdContato.appendChild(waLink);
      }

      // Descrição (clicável para abrir o modal de detalhes)
      const tdDesc = document.createElement('td');
      tdDesc.className = 'feedback-desc-cell';
      const btnDesc = document.createElement('button');
      btnDesc.type = 'button';
      btnDesc.className = 'feedback-desc-btn';
      btnDesc.title = 'Clique para ver os detalhes do feedback';
      btnDesc.setAttribute('aria-label', `Ver detalhes do feedback de ${item.nome}`);
      btnDesc.textContent = item.descricao;
      btnDesc.addEventListener('click', () => openDetailModal(item, { descOnly: true }));
      tdDesc.appendChild(btnDesc);

      // Bônus (botão WhatsApp + "Enviar mimo" + check sutil se já enviado)
      const tdBonus = document.createElement('td');
      const bonusWrap = document.createElement('div');
      bonusWrap.className = 'bonus-cell';

      const bonusBtn = document.createElement('button');
      bonusBtn.type = 'button';
      bonusBtn.className = 'btn-bonus-wa';
      bonusBtn.title = `Enviar mimo (cupom) para ${item.nome}`;
      bonusBtn.setAttribute('aria-label', `Enviar mimo para ${item.nome}`);
      bonusBtn.appendChild(createWhatsAppIcon());
      const bonusText = document.createElement('span');
      bonusText.textContent = 'Enviar mimo';
      bonusBtn.appendChild(bonusText);
      bonusBtn.addEventListener('click', () => openBonusModal(item));
      bonusWrap.appendChild(bonusBtn);

      if (item.mimoEnviado) {
        const historyBtn = document.createElement('button');
        historyBtn.type = 'button';
        historyBtn.className = 'btn-mimo-history';
        historyBtn.title = 'Ver histórico e rastreio do mimo';
        historyBtn.setAttribute('aria-label', 'Ver histórico e rastreio do mimo');
        historyBtn.appendChild(createHistoryIcon());
        historyBtn.addEventListener('click', () => openMimoTrackingModal(item));
        bonusWrap.appendChild(historyBtn);
      }

      tdBonus.appendChild(bonusWrap);

      tr.append(
        tdIndex,
        tdData,
        tdCodigo,
        tdCat,
        tdFonteOrProduto,
        tdAvaliacao,
        tdStatus,
        tdNome,
        tdContato,
        tdDesc,
        tdBonus
      );
      tableBody.appendChild(tr);
    }

    renderPagination(total, totalPages, startIndex, pageItems.length);
  }

  function renderPagination(total, totalPages, startIndex, pageCount) {
    if (total === 0) {
      paginationInfo.textContent = 'Mostrando 0 de 0 registros';
    } else {
      const shownFrom = startIndex + 1;
      const shownTo = startIndex + pageCount;
      paginationInfo.textContent = `Mostrando ${shownFrom}–${shownTo} de ${total} registros`;
    }

    paginationControls.replaceChildren();

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pagination-btn';
    prevBtn.textContent = '<';
    prevBtn.disabled = currentPage <= 1;
    prevBtn.setAttribute('aria-label', 'Página anterior');
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage -= 1;
        loadFeedbacks();
      }
    });
    paginationControls.appendChild(prevBtn);

    for (let p = 1; p <= totalPages; p += 1) {
      const pageBtn = document.createElement('button');
      pageBtn.type = 'button';
      pageBtn.className = `pagination-btn tabular${p === currentPage ? ' is-active' : ''}`;
      pageBtn.textContent = String(p);
      pageBtn.setAttribute('aria-label', `Página ${p}`);
      if (p === currentPage) pageBtn.setAttribute('aria-current', 'page');
      pageBtn.addEventListener('click', () => {
        if (currentPage !== p) {
          currentPage = p;
          loadFeedbacks();
        }
      });
      paginationControls.appendChild(pageBtn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pagination-btn';
    nextBtn.textContent = '>';
    nextBtn.disabled = currentPage >= totalPages;
    nextBtn.setAttribute('aria-label', 'Próxima página');
    nextBtn.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage += 1;
        loadFeedbacks();
      }
    });
    paginationControls.appendChild(nextBtn);
  }

  // =========================================================================
  // Modal de Detalhes e Exclusão
  // =========================================================================

  async function openDetailModal(item, options = {}) {
    const descOnly = Boolean(options && options.descOnly);
    const isProductOnly = descOnly && isCardapioFeedback(item);
    const modalBox = detailModalBackdrop.querySelector('.modal-box');
    if (modalBox) {
      modalBox.classList.toggle('is-desc-only', descOnly && !isProductOnly);
      modalBox.classList.toggle('fb-product-modal', isProductOnly);
    }

    const detailGrid = detailModalBackdrop.querySelector('.consumacao-detail-grid');
    if (detailGrid) detailGrid.classList.toggle('is-hidden', descOnly);
    if (detailDescBlock) detailDescBlock.classList.toggle('is-hidden', isProductOnly);
    if (detailProductBlock) detailProductBlock.classList.toggle('is-hidden', !isProductOnly);

    if (isProductOnly) {
      if (detailModalTitle) detailModalTitle.textContent = 'Feedback do Cardápio';
      if (fbProductName) fbProductName.textContent = item.produtoNome || 'Produto';
      const catParts = [item.produtoCategoria, item.produtoSubcategoria].filter(Boolean);
      fbProductCategory.textContent = catParts.join(' • ') || 'Cardápio';
      fbProductImg.hidden = true;
      fbProductImg.removeAttribute('src');
      if (fbProductNoImg) {
        fbProductNoImg.textContent = 'Carregando...';
        fbProductNoImg.hidden = false;
      }
      fbProductPrice.textContent = '--';
      fbProductDesc.textContent = 'Carregando informações do produto...';
      if (fbProductClientFeedback) {
        fbProductClientFeedback.textContent = item.descricao || 'Sem comentário do cliente.';
      }
      btnDetailWhatsapp.href = '#';
      btnDetailWhatsapp.classList.add('is-hidden');

      detailModalBackdrop.classList.add('is-open');
      syncModalBackdropLock();
      btnCloseDetailModal.focus();

      const produtos = await ensureMenuProductsLoaded();
      const matched = produtos.find((p) =>
        (item.produtoId && p.id === item.produtoId) ||
        (item.produtoNome && String(p.nome || '').toLowerCase() === String(item.produtoNome).toLowerCase())
      );

      if (matched) {
        if (fbProductName) fbProductName.textContent = matched.nome || item.produtoNome || 'Produto';
        const subParts = [matched.categoria || item.produtoCategoria, matched.subcategoria || item.produtoSubcategoria].filter(Boolean);
        fbProductCategory.textContent = subParts.join(' • ') || 'Cardápio';
        fbProductPrice.textContent = formatProductPrice(matched.preco);
        fbProductDesc.textContent = matched.descricao || 'Sem descrição cadastrada.';
        const imgs = Array.isArray(matched.imagens) ? matched.imagens.filter(Boolean) : [];
        if (imgs.length > 0) {
          fbProductImg.src = imgs[0];
          fbProductImg.alt = matched.nome || 'Produto';
          fbProductImg.hidden = false;
          if (fbProductNoImg) fbProductNoImg.hidden = true;
        } else if (fbProductNoImg) {
          fbProductNoImg.textContent = 'Sem imagem';
          fbProductNoImg.hidden = false;
        }
      } else {
        fbProductPrice.textContent = 'Indisponível';
        fbProductDesc.textContent = 'Produto não encontrado no cardápio ativo.';
        if (fbProductNoImg) {
          fbProductNoImg.textContent = 'Sem imagem';
          fbProductNoImg.hidden = false;
        }
      }
      return;
    }

    if (detailModalTitle) detailModalTitle.textContent = 'Detalhes do Feedback';
    detailNome.textContent = descOnly ? 'Descrição' : item.nome;
    detailCodigo.textContent = `#${item.codigo}`;
    detailData.textContent = formatDisplayDate(item.data);

    const tipoLabel = normalizeTipo(item.tipo);
    detailTipo.className = `feedback-type-badge ${getTypeBadgeClass(tipoLabel)}`;
    detailTipo.textContent = tipoLabel;

    const hasLinkedProduct = (tipoLabel === 'Cardápio' || item.fonte === 'Cardápio') && Boolean(item.produtoNome);
    detailFonteItem.classList.toggle('is-hidden', hasLinkedProduct);
    detailProdutoCatItem.classList.toggle('is-hidden', !hasLinkedProduct);
    detailProdutoItem.classList.toggle('is-hidden', !hasLinkedProduct);

    if (hasLinkedProduct) {
      detailProdutoCat.textContent = item.produtoCategoria || 'Geral';
      detailProdutoNome.textContent = item.produtoNome;
    } else {
      detailFonte.textContent = item.fonte || 'Site';
    }

    detailAvaliacao.textContent = `${item.estrelasNum}/5 (${getSentimentoLabel(item.estrelasNum)})`;
    detailContato.textContent = item.contato || 'sem_contato';

    detailStatus.className = `consumacao-detail-value is-${item.status}`;
    detailStatus.textContent = STATUS_LABELS[item.status] || item.status;

    detailDescricao.textContent = item.descricao;

    if (item.contato && item.contato !== 'sem_contato') {
      btnDetailWhatsapp.href = buildWhatsAppUrl(item.contato, item.nome, item.codigo);
      btnDetailWhatsapp.classList.remove('is-hidden');
    } else {
      btnDetailWhatsapp.href = '#';
      btnDetailWhatsapp.classList.add('is-hidden');
    }

    detailModalBackdrop.classList.add('is-open');
    syncModalBackdropLock();
    btnCloseDetailModal.focus();
  }

  function closeDetailModal() {
    detailModalBackdrop.classList.remove('is-open');
    syncModalBackdropLock();
  }

  function formatProductPrice(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 'R$ 0,00';
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  async function ensureMenuProductsLoaded() {
    if (Array.isArray(state.menuProducts)) return state.menuProducts;
    try {
      const res = await fetch('/api/public-consultas?resource=menu', {
        headers: { Accept: 'application/json' }
      });
      const data = await res.json().catch(() => null);
      state.menuProducts = data && Array.isArray(data.itens) ? data.itens : [];
    } catch {
      state.menuProducts = [];
    }
    return state.menuProducts;
  }

  // =========================================================================
  // Modal Enviar Mimo (Cupom via WhatsApp)
  // =========================================================================

  function createHistoryIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path1.setAttribute('d', 'M3 12a9 9 0 1 0 3-6.7L3 8');
    const path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path2.setAttribute('d', 'M3 3v5h5');
    const path3 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path3.setAttribute('d', 'M12 7v5l4 2');
    svg.append(path1, path2, path3);
    return svg;
  }

  let cuponsLoadedPromise = null;

  async function ensureBonusCuponsLoaded() {
    if (state.cupons.length > 0) return state.cupons;
    if (cuponsLoadedPromise) return cuponsLoadedPromise;

    cuponsLoadedPromise = (async () => {
      try {
        const res = await fetch('/api/painel/cupons?limit=50', {
          method: 'GET',
          credentials: 'same-origin'
        });
        const payload = await res.json().catch(() => null);
        if (res.ok && payload && payload.success && Array.isArray(payload.items)) {
          state.cupons = payload.items
            .filter((c) => c && c.ativo !== false)
            .map((c) => ({
              id: c.id,
              titulo: c.titulo || c.codigo || 'Cupom',
              codigo: c.codigo || '',
              codigoLink: c.codigo_link || c.codigoLink || `${window.location.origin}/cupom/${c.codigo || ''}`
            }));
        }
      } catch {
        // mantém lista atual em caso de falha transitória
      } finally {
        cuponsLoadedPromise = null;
      }
      return state.cupons;
    })();

    return cuponsLoadedPromise;
  }

  function formatDateTimeBr(isoStr) {
    if (!isoStr) return '—';
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return '—';
    return dt.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async function openMimoTrackingModal(item) {
    if (!mimoTrackingModalBackdrop || !mimoTrackingBody) return;
    mimoTrackingBody.replaceChildren();

    if (state.historico.length === 0) {
      try {
        const res = await fetch('/api/painel/feedbacks?resource=historico', {
          method: 'GET',
          credentials: 'same-origin'
        });
        const payload = await res.json().catch(() => null);
        if (res.ok && payload && payload.success && Array.isArray(payload.items)) {
          state.historico = payload.items;
        }
      } catch {
        // mantém lista atual em caso de falha transitória
      }
    }

    const mimos = Array.isArray(item.mimos) ? item.mimos : [];
    if (mimos.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'fb-mimo-empty';
      empty.textContent = 'Nenhum mimo registrado para este feedback.';
      mimoTrackingBody.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'fb-mimo-tracking-list';

      mimos.forEach((m) => {
        const card = document.createElement('div');
        card.className = 'fb-mimo-tracking-card';

        const header = document.createElement('div');
        header.className = 'fb-mimo-tracking-header';
        const badge = document.createElement('span');
        badge.className = 'fb-mimo-type-badge';
        badge.textContent = m.tipo === 'consumacao' ? 'Voucher / Consumação' : 'Cupom';
        const codeEl = document.createElement('strong');
        codeEl.className = 'tabular';
        codeEl.textContent = m.tipo === 'consumacao'
          ? (m.voucher_codigo ? `#${m.voucher_codigo}` : '—')
          : (m.cupom_codigo || 'Cupom');
        header.append(badge, codeEl);

        const rowSent = document.createElement('div');
        rowSent.className = 'fb-mimo-tracking-row';
        const lblSent = document.createElement('span');
        lblSent.textContent = 'Enviado em:';
        const valSent = document.createElement('strong');
        valSent.className = 'tabular';
        valSent.textContent = formatDateTimeBr(m.enviado_em);
        rowSent.append(lblSent, valSent);

        card.append(header, rowSent);

        if (m.tipo === 'consumacao') {
          const isUsed = m.voucher_status === 'utilizado' || Boolean(m.utilizado_em);
          const rowLinked = document.createElement('div');
          rowLinked.className = 'fb-mimo-tracking-row';
          const lblLinked = document.createElement('span');
          lblLinked.textContent = 'Voucher vinculado:';
          const valLinked = document.createElement('strong');
          valLinked.className = 'tabular';
          if (m.voucher_codigo) {
            const link = document.createElement('a');
            link.href = `/consumacao/${m.voucher_codigo}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'feedback-contact-link';
            link.textContent = `Voucher #${m.voucher_codigo} criado`;
            valLinked.appendChild(link);
          } else {
            valLinked.textContent = 'Voucher criado';
          }
          rowLinked.append(lblLinked, valLinked);
          card.appendChild(rowLinked);

          const rowStatus = document.createElement('div');
          rowStatus.className = 'fb-mimo-tracking-row';
          const lblStatus = document.createElement('span');
          lblStatus.textContent = 'Status do voucher:';
          const valStatus = document.createElement('strong');
          valStatus.className = isUsed ? 'is-used' : 'is-pending';
          valStatus.textContent = isUsed ? 'Utilizado / Reserva confirmada' : 'Aguardando utilização';
          rowStatus.append(lblStatus, valStatus);
          card.appendChild(rowStatus);

          if (m.utilizado_em) {
            const rowUsed = document.createElement('div');
            rowUsed.className = 'fb-mimo-tracking-row';
            const lblUsed = document.createElement('span');
            lblUsed.textContent = 'Utilizado em:';
            const valUsed = document.createElement('strong');
            valUsed.className = 'tabular';
            valUsed.textContent = formatDateTimeBr(m.utilizado_em);
            rowUsed.append(lblUsed, valUsed);
            card.appendChild(rowUsed);
          }
        }

        list.appendChild(card);
      });

      mimoTrackingBody.appendChild(list);
    }

    const fbEvents = (Array.isArray(state.historico) ? state.historico : [])
      .filter((h) => h && (h.feedback_id === item.id || h.codigo_feedback === item.codigo));

    if (fbEvents.length > 0) {
      const histTitle = document.createElement('span');
      histTitle.className = 'consumacao-detail-label';
      histTitle.style.marginTop = '12px';
      histTitle.style.display = 'block';
      histTitle.textContent = 'Registro de ações';
      mimoTrackingBody.appendChild(histTitle);

      const histList = document.createElement('div');
      histList.className = 'fb-mimo-tracking-list';
      fbEvents.slice(0, 10).forEach((ev) => {
        const row = document.createElement('div');
        row.className = 'fb-mimo-tracking-card';
        const line = document.createElement('div');
        line.className = 'fb-mimo-tracking-row';
        const acaoEl = document.createElement('strong');
        acaoEl.textContent = ev.acao || 'Ação registrada';
        const dateEl = document.createElement('span');
        dateEl.className = 'tabular';
        dateEl.textContent = ev.criado_em ? formatDateTimeBr(ev.criado_em) : (ev.dataHora || '—');
        line.append(acaoEl, dateEl);
        row.appendChild(line);
        histList.appendChild(row);
      });
      mimoTrackingBody.appendChild(histList);
    }

    mimoTrackingModalBackdrop.classList.add('is-open');
    syncModalBackdropLock();
  }

  function closeMimoTrackingModal() {
    if (!mimoTrackingModalBackdrop) return;
    mimoTrackingModalBackdrop.classList.remove('is-open');
    syncModalBackdropLock();
  }

  async function recordFeedbackMimo(payload) {
    try {
      const res = await fetch('/api/painel/feedbacks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'send_mimo',
          ...payload
        })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.success && data.mimo) {
        return data.mimo;
      }
    } catch {
      // ignora erro de rede silenciosamente após envio
    }
    return null;
  }

  function populateBonusCoupons() {
    bonusCupomSelect.replaceChildren();
    if (state.cupons.length === 0) {
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = 'Carregando cupons...';
      bonusCupomSelect.appendChild(emptyOpt);
      return;
    }
    state.cupons.forEach((cupom) => {
      const option = document.createElement('option');
      option.value = cupom.id;
      option.textContent = `${cupom.titulo} — ${cupom.codigo}`;
      bonusCupomSelect.appendChild(option);
    });
  }

  function updateBonusMessage() {
    if (!bonusFeedbackItem) return;
    const cupom = state.cupons.find((c) => c.id === bonusCupomSelect.value) || state.cupons[0];
    if (!cupom) return;

    const primeiroNome = String(bonusFeedbackItem.nome || '').trim().split(/\s+/)[0] || 'Cliente';
    const linkCupom = cupom.codigoLink || `${window.location.origin}/cupom/${cupom.codigo}`;
    const tipo = normalizeTipo(bonusFeedbackItem.tipo);
    const sentimento = String(bonusFeedbackItem.sentimento || '').toLowerCase();
    const estrelas = Number(bonusFeedbackItem.estrelasNum) || 0;

    const isNegativo = sentimento === 'negativo' || tipo === 'Reclamação' || (estrelas > 0 && estrelas <= 2);
    const isPositivo = !isNegativo && (sentimento === 'positivo' || tipo === 'Elogio' || estrelas >= 4);

    if (isNegativo) {
      bonusMessageText.value =
        `Olá, ${primeiroNome}, tudo bem?\n` +
        `Meu nome é *Larissa* e sou gerente aqui na The Boss. Vimos o seu feedback e sentimos muito pela sua experiência. Pedimos desculpas pelo ocorrido.\n\n` +
        `Estamos trabalhando e fazendo o nosso melhor para entregar uma experiência à altura do que você merece.\n\n` +
        `Liberamos para você um cupom de *15% de desconto* no delivery. Sabemos que não é muito, mas é uma forma de mostrar que nos importamos e pensamos no seu lado.\n\n` +
        `Aproveite:\n` +
        `${linkCupom}`;
      return;
    }

    if (isPositivo) {
      bonusMessageText.value =
        `Olá, ${primeiroNome}, tudo bem?\n` +
        `Meu nome é *Larissa* e sou gerente aqui na The Boss. Vimos o seu feedback e ficamos muito felizes em saber que você teve uma boa experiência com a gente. Muito obrigada!\n\n` +
        `Comentários como o seu motivam toda a nossa equipe a continuar caprichando.\n\n` +
        `Como forma de agradecimento, liberamos para você um cupom de *15% de desconto* no delivery. Você merece!\n\n` +
        `Aproveite:\n` +
        `${linkCupom}`;
      return;
    }

    bonusMessageText.value =
      `Olá, ${primeiroNome}, tudo bem?\n` +
      `Meu nome é *Larissa* e sou gerente aqui na The Boss. Agradecemos muito pelo seu feedback e pela sua atenção em compartilhar sua opinião com a gente!\n\n` +
      `Liberamos para você um cupom especial (${cupom.titulo}) no delivery.\n\n` +
      `Aproveite:\n` +
      `${linkCupom}`;
  }

  function defaultValidade30Days() {
    const dt = new Date();
    dt.setDate(dt.getDate() + 30);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function switchBonusTab(tabName) {
    const isConsumacao = tabName === 'consumacao';
    bonusModalTabs.forEach((btn) => {
      const active = btn.dataset.bonusTab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    bonusForm.classList.toggle('is-hidden', isConsumacao);
    if (bonusTabConsumacao) bonusTabConsumacao.classList.toggle('is-hidden', !isConsumacao);
  }

  function formatBonusBeneficioText(regra) {
    if (!regra || typeof regra !== 'object' || regra.modalidade === 'livre') {
      return 'Benefício: Uso livre na casa';
    }
    if (regra.modalidade === 'valor') {
      const val = Number(regra.valor_total || 0);
      const formatted = val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      return `Benefício: Crédito de ${formatted} para consumo`;
    }
    if (regra.modalidade === 'produtos' && Array.isArray(regra.itens) && regra.itens.length > 0) {
      const nomes = regra.itens.map((i) => i.nome).filter(Boolean).join(', ');
      return nomes ? `Benefício: ${nomes}` : 'Benefício: Produtos selecionados do cardápio';
    }
    return 'Benefício: Uso livre na casa';
  }

  function buildConsumacaoFeedbackMessage(cons, publicLink) {
    const primeiroNome = String(cons.nome || '').trim().split(/\s+/)[0] || 'Cliente';
    const validadeBr = formatDisplayDate(cons.validade);
    const regra = cons.regra_beneficio || buildBonusRegraBeneficio();
    const beneficioLinha = formatBonusBeneficioText(regra);
    const fb = bonusFeedbackItem || {};
    const tipo = normalizeTipo(fb.tipo || '');
    const sentimento = String(fb.sentimento || '').toLowerCase();
    const estrelas = Number(fb.estrelasNum) || 0;
    const isNegativo = sentimento === 'negativo' || tipo === 'Reclamação' || (estrelas > 0 && estrelas <= 2);
    const isPositivo = !isNegativo && (sentimento === 'positivo' || tipo === 'Elogio' || estrelas >= 4);

    let intro = '';
    if (isNegativo) {
      intro =
        `Olá, ${primeiroNome}, tudo bem?\n` +
        `Meu nome é *Larissa* e sou gerente aqui na The Boss. Vimos o seu feedback e sentimos muito pela sua experiência. Pedimos desculpas pelo ocorrido.\n\n` +
        `Estamos trabalhando e fazendo o nosso melhor para entregar uma experiência à altura do que você merece.\n\n` +
        `Liberamos para você uma cortesia especial na casa:`;
    } else if (isPositivo) {
      intro =
        `Olá, ${primeiroNome}, tudo bem?\n` +
        `Meu nome é *Larissa* e sou gerente aqui na The Boss. Vimos o seu feedback e ficamos muito felizes em saber que você teve uma boa experiência com a gente. Muito obrigada!\n\n` +
        `Como forma de agradecimento, liberamos para você uma cortesia especial na casa:`;
    } else {
      intro =
        `Olá, ${primeiroNome}, tudo bem?\n` +
        `Meu nome é *Larissa* e sou gerente aqui na The Boss. Agradecemos muito pelo seu feedback e pela sua atenção em compartilhar sua opinião com a gente!\n\n` +
        `Liberamos para você uma cortesia especial na casa:`;
    }

    return (
      `${intro}\n\n` +
      `*${cons.descricao || 'Cortesia THE BOSS'}*\n` +
      `${beneficioLinha}\n` +
      `Código do voucher: *#${cons.codigo}* (válido até ${validadeBr})\n\n` +
      `Para utilizar, acesse o link abaixo e faça uma reserva selecionando a categoria *Cortesia* com o código *${cons.codigo}*:\n` +
      `${publicLink}`
    );
  }

  function renderCreatedConsumacaoInModal(cons) {
    if (!bonusConsumacaoResult) return;
    const publicLink = `${window.location.origin}/consumacao/${cons.codigo}`;
    if (bonusConsResCode) {
      bonusConsResCode.textContent = `#${cons.codigo} • ${cons.nome || 'Cliente'} • Válido até ${formatDisplayDate(cons.validade)}`;
    }
    if (btnOpenBonusConsPage) btnOpenBonusConsPage.href = publicLink;

    const msg = buildConsumacaoFeedbackMessage(cons, publicLink);
    if (bonusConsResMessage) bonusConsResMessage.value = msg;

    if (btnSendBonusConsWa) {
      const digits = onlyDigits(cons.contato);
      const hasPhone = digits.length >= 10;
      btnSendBonusConsWa.classList.toggle('is-hidden', !hasPhone);
      if (hasPhone) {
        btnSendBonusConsWa.href = `https://wa.me/${digits.startsWith('55') ? digits : `55${digits}`}?text=${encodeURIComponent(msg)}`;
      }
    }

    if (bonusConsumacaoForm) bonusConsumacaoForm.classList.add('is-hidden');
    bonusConsumacaoResult.classList.remove('is-hidden');
  }

  function syncBonusActionButtons() {
    const hasPhone = onlyDigits(bonusPhoneInput ? bonusPhoneInput.value : '').length >= 10;
    if (btnSendBonusWa) btnSendBonusWa.classList.toggle('is-hidden', !hasPhone);
    if (btnCopyBonusGoogle) btnCopyBonusGoogle.classList.toggle('is-hidden', hasPhone);
  }

  function renderBonusConsLinkedList(item) {
    if (!bonusConsLinkedWrap || !bonusConsLinkedList) return;
    bonusConsLinkedList.replaceChildren();
    const list = (Array.isArray(item && item.mimos) ? item.mimos : []).filter((m) => m.tipo === 'consumacao');
    if (list.length === 0) {
      bonusConsLinkedWrap.classList.add('is-hidden');
      return;
    }

    list.forEach((m) => {
      const row = document.createElement('div');
      row.className = 'fb-cons-linked-item';

      const link = document.createElement('a');
      link.href = m.voucher_codigo ? `/consumacao/${m.voucher_codigo}` : '#';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'feedback-contact-link tabular';
      link.textContent = m.voucher_codigo ? `Voucher #${m.voucher_codigo}` : 'Voucher';

      const isUsed = m.voucher_status === 'utilizado' || Boolean(m.utilizado_em);
      const statusBadge = document.createElement('span');
      statusBadge.className = `fb-cons-status-pill ${isUsed ? 'is-used' : 'is-pending'}`;
      statusBadge.textContent = isUsed ? 'Utilizado' : 'Pendente';

      row.append(link, statusBadge);
      bonusConsLinkedList.appendChild(row);
    });

    bonusConsLinkedWrap.classList.remove('is-hidden');
  }

  function openBonusModal(item) {
    renderBonusConsLinkedList(item);
    bonusFeedbackItem = item;
    populateBonusCoupons();
    switchBonusTab('cupons');

    const tipoLabel = normalizeTipo(item.tipo);
    bonusClientPreview.textContent = item.nome;
    bonusFeedbackMeta.textContent = `Feedback #${item.codigo} • ${tipoLabel}`;
    bonusPhoneInput.value = item.contato && item.contato !== 'sem_contato' ? item.contato : '';
    syncBonusActionButtons();
    bonusFormMsg.classList.add('is-hidden');
    bonusFormMsg.textContent = '';

    // Prepara aba Consumação
    const selectedBonusBeneficioProdutos = new Set();

  function renderBonusBeneficioProdutos() {
    if (!bonusConsProdutosList) return;
    const term = (bonusConsProdutosSearch ? bonusConsProdutosSearch.value : '').trim().toLowerCase();
    const list = Array.isArray(menuProductsCache) ? menuProductsCache : [];
    const filtered = term
      ? list.filter((p) => String(p.nome || '').toLowerCase().includes(term))
      : list;

    bonusConsProdutosList.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'fb-mimo-empty';
      empty.textContent = list.length === 0 ? 'Carregando cardápio...' : 'Nenhum item encontrado.';
      bonusConsProdutosList.appendChild(empty);
      return;
    }

    filtered.slice(0, 40).forEach((item) => {
      const label = document.createElement('label');
      label.className = 'cons-produto-check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedBonusBeneficioProdutos.has(item.id);
      cb.addEventListener('change', () => {
        if (cb.checked) selectedBonusBeneficioProdutos.add(item.id);
        else selectedBonusBeneficioProdutos.delete(item.id);
      });
      const span = document.createElement('span');
      span.textContent = item.nome || 'Item';
      label.append(cb, span);
      bonusConsProdutosList.appendChild(label);
    });
  }

  function syncBonusBeneficioUI() {
    const mod = bonusConsModalidade ? bonusConsModalidade.value : 'livre';
    if (bonusConsValorField) bonusConsValorField.classList.toggle('is-hidden', mod !== 'valor');
    if (bonusConsProdutosField) bonusConsProdutosField.classList.toggle('is-hidden', mod !== 'produtos');
    if (mod === 'produtos') {
      ensureMenuProductsLoaded().then(() => renderBonusBeneficioProdutos());
    }
  }

  function buildBonusRegraBeneficio() {
    const mod = bonusConsModalidade ? bonusConsModalidade.value : 'livre';
    if (mod === 'valor') {
      const raw = String(bonusConsValorTotal ? bonusConsValorTotal.value : '').replace(',', '.').replace(/[^\d.]/g, '');
      const valor = parseFloat(raw);
      return {
        modalidade: 'valor',
        valor_total: Number.isFinite(valor) && valor > 0 ? valor : 0
      };
    }
    if (mod === 'produtos') {
      const list = Array.isArray(menuProductsCache) ? menuProductsCache : [];
      const itens = list
        .filter((i) => selectedBonusBeneficioProdutos.has(i.id))
        .map((i) => ({ id: i.id, nome: i.nome, qtd: 1 }));
      return { modalidade: 'produtos', itens };
    }
    return { modalidade: 'livre' };
  }

  if (bonusConsModalidade) {
    bonusConsModalidade.addEventListener('change', syncBonusBeneficioUI);
  }
  if (bonusConsProdutosSearch) {
    bonusConsProdutosSearch.addEventListener('input', renderBonusBeneficioProdutos);
  }

  if (bonusConsumacaoForm) {
      bonusConsumacaoForm.classList.remove('is-hidden');
      bonusConsumacaoForm.reset();
    }
    if (bonusConsumacaoResult) bonusConsumacaoResult.classList.add('is-hidden');
    if (bonusConsFormMsg) {
      bonusConsFormMsg.classList.add('is-hidden');
      bonusConsFormMsg.textContent = '';
    }
    if (bonusConsNome) bonusConsNome.value = item.nome || '';
    if (bonusConsContato) {
      bonusConsContato.value = item.contato && item.contato !== 'sem_contato' ? item.contato : 'Google';
    }
    if (bonusConsEvento) {
      bonusConsEvento.value = `Feedback ${item.fonte || 'Site'} #${item.codigo}`;
    }
    selectedBonusBeneficioProdutos.clear();
    if (bonusConsModalidade) bonusConsModalidade.value = 'livre';
    if (bonusConsValorTotal) bonusConsValorTotal.value = '';
    if (bonusConsProdutosSearch) bonusConsProdutosSearch.value = '';
    syncBonusBeneficioUI();
    if (bonusConsValidade) bonusConsValidade.value = defaultValidade30Days();
    if (bonusConsDescricao) bonusConsDescricao.value = '';

    updateBonusMessage();
    ensureBonusCuponsLoaded().then(() => {
      populateBonusCoupons();
      updateBonusMessage();
    });

    bonusModalBackdrop.classList.add('is-open');
    syncModalBackdropLock();
    bonusCupomSelect.focus();
  }

  function closeBonusModal() {
    bonusModalBackdrop.classList.remove('is-open');
    bonusFeedbackItem = null;
    syncModalBackdropLock();
  }

  // =========================================================================
  // Drawer Lateral Direito (Histórico de Ações em Feedbacks)
  // =========================================================================

  function renderHistory() {
    const query = historySearchTerm.trim().toLowerCase();
    const items = state.historico.filter((entry) => {
      if (!query) return true;
      return [
        entry.acao,
        entry.cliente,
        entry.telefone,
        entry.codigoFeedback,
        entry.detalhe,
        entry.usuarioNome,
        entry.usuarioEmail
      ].join(' ').toLowerCase().includes(query);
    });

    historyList.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhuma ação registrada.';
      historyList.appendChild(empty);
      return;
    }

    items.forEach((entry) => {
      const card = document.createElement('div');
      card.className = 'history-item';

      const top = document.createElement('div');
      top.className = 'history-item-top';

      const title = document.createElement('span');
      title.className = 'history-cupom-name';
      const codePart = entry.codigoFeedback ? `#${entry.codigoFeedback}` : '';
      const titleText = codePart ? `${entry.acao} | ${codePart}` : entry.acao;
      title.title = titleText;
      title.textContent = titleText;

      const date = document.createElement('span');
      date.className = 'history-date tabular';
      date.textContent = entry.dataHora;

      top.append(title, date);

      const recipient = document.createElement('span');
      recipient.className = 'history-recipient tabular';
      const localLabel = entry.cliente || 'Feedback';
      recipient.textContent = entry.detalhe ? `${localLabel} | ${entry.detalhe}` : localLabel;

      const actorEl = document.createElement('span');
      actorEl.className = 'history-actor';
      const actor = entry.usuarioNome || entry.usuarioEmail || 'Sistema';
      actorEl.textContent = `Resp.: ${actor}`;

      card.append(top, recipient, actorEl);
      historyList.appendChild(card);
    });
  }

  function mapDbHistoricoToUi(row) {
    let dataHora = '--/--/---- --:--';
    if (row.criado_em) {
      const d = new Date(row.criado_em);
      if (!Number.isNaN(d.getTime())) {
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = d.getFullYear();
        const hh = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        dataHora = `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
      }
    }
    return {
      id: row.id,
      acao: row.acao || '',
      cliente: row.cliente || '',
      telefone: row.telefone || 'sem_contato',
      codigoFeedback: row.codigo_feedback || '',
      detalhe: row.detalhe || '',
      usuarioNome: row.usuario_nome || '',
      usuarioEmail: row.usuario_email || '',
      dataHora
    };
  }

  function loadHistorico() {
    const cacheKey = 'feedbacks:historico';
    const fetcher = async () => {
      const res = await fetch('/api/painel/feedbacks?resource=historico');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Erro ao carregar histórico.');
      }
      return data;
    };

    if (window.BossStore) {
      window.BossStore.subscribe(
        cacheKey,
        fetcher,
        (data) => {
          const rows = Array.isArray(data.items) ? data.items : [];
          state.historico = rows.map(mapDbHistoricoToUi);
          if (historyDrawerBackdrop.classList.contains('is-open')) {
            renderHistory();
          }
        },
        { staleTimeMs: 30000 }
      );
      return;
    }

    fetcher()
      .then((data) => {
        const rows = Array.isArray(data.items) ? data.items : [];
        state.historico = rows.map(mapDbHistoricoToUi);
        if (historyDrawerBackdrop.classList.contains('is-open')) {
          renderHistory();
        }
      })
      .catch(() => {});
  }

  function recordFeedbackHistorico(entry) {
    const localEntry = {
      id: `hist-${Date.now()}`,
      acao: entry.acao || '',
      cliente: entry.cliente || '',
      telefone: entry.telefone || 'sem_contato',
      codigoFeedback: entry.codigo_feedback || '',
      detalhe: entry.detalhe || '',
      dataHora: formatNowTimestamp()
    };
    state.historico.unshift(localEntry);

    fetch('/api/painel/feedbacks', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'log_historico',
        feedback_id: entry.feedback_id || null,
        codigo_feedback: entry.codigo_feedback || '',
        acao: entry.acao || '',
        cliente: entry.cliente || '',
        telefone: entry.telefone || 'sem_contato',
        detalhe: entry.detalhe || ''
      })
    })
      .then(() => {
        if (window.BossStore) window.BossStore.invalidate('feedbacks:historico', { silent: true });
      })
      .catch(() => {});
  }

  function openHistoryDrawer() {
    renderHistory();
    loadHistorico();
    historyDrawerBackdrop.classList.add('is-open');
    syncModalBackdropLock();
    historySearchInput.focus();
  }

  function closeHistoryDrawer() {
    historyDrawerBackdrop.classList.remove('is-open');
    syncModalBackdropLock();
  }

  // =========================================================================
  // Eventos
  // =========================================================================

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      filterTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      activeTypeFilter = tab.dataset.type || 'all';
      currentPage = 1;
      closeSourceFilterPopover();
      syncToolbarContext();
      loadFeedbacks();
    });
  });

  btnOpenSourceFilter.addEventListener('click', (e) => {
    e.stopPropagation();
    openSourceFilterPopover();
  });

  document.addEventListener('click', (e) => {
    if (
      !sourceFilterPopover.classList.contains('is-hidden') &&
      !sourceFilterPopover.contains(e.target) &&
      !btnOpenSourceFilter.contains(e.target)
    ) {
      closeSourceFilterPopover();
    }
  });

  searchInput.addEventListener('input', (e) => {
    searchTerm = e.target.value || '';
    currentPage = 1;
    if (searchDebounceTimer) window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = window.setTimeout(() => {
      loadFeedbacks();
    }, 220);
  });

  btnOpenHistoryDrawer.addEventListener('click', openHistoryDrawer);
  btnCloseHistoryDrawer.addEventListener('click', closeHistoryDrawer);
  historyDrawerBackdrop.addEventListener('click', (e) => {
    if (e.target === historyDrawerBackdrop) closeHistoryDrawer();
  });
  historySearchInput.addEventListener('input', (e) => {
    historySearchTerm = e.target.value || '';
    renderHistory();
  });

  bonusModalTabs.forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      switchBonusTab(tabBtn.dataset.bonusTab || 'cupons');
    });
  });

  if (btnCancelBonusConsModal) {
    btnCancelBonusConsModal.addEventListener('click', closeBonusModal);
  }

  const selectedBonusBeneficioProdutos = new Set();

  function renderBonusBeneficioProdutos() {
    if (!bonusConsProdutosList) return;
    const term = (bonusConsProdutosSearch ? bonusConsProdutosSearch.value : '').trim().toLowerCase();
    const list = Array.isArray(menuProductsCache) ? menuProductsCache : [];
    const filtered = term
      ? list.filter((p) => String(p.nome || '').toLowerCase().includes(term))
      : list;

    bonusConsProdutosList.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'fb-mimo-empty';
      empty.textContent = list.length === 0 ? 'Carregando cardápio...' : 'Nenhum item encontrado.';
      bonusConsProdutosList.appendChild(empty);
      return;
    }

    filtered.slice(0, 40).forEach((item) => {
      const label = document.createElement('label');
      label.className = 'cons-produto-check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedBonusBeneficioProdutos.has(item.id);
      cb.addEventListener('change', () => {
        if (cb.checked) selectedBonusBeneficioProdutos.add(item.id);
        else selectedBonusBeneficioProdutos.delete(item.id);
      });
      const span = document.createElement('span');
      span.textContent = item.nome || 'Item';
      label.append(cb, span);
      bonusConsProdutosList.appendChild(label);
    });
  }

  function syncBonusBeneficioUI() {
    const mod = bonusConsModalidade ? bonusConsModalidade.value : 'livre';
    if (bonusConsValorField) bonusConsValorField.classList.toggle('is-hidden', mod !== 'valor');
    if (bonusConsProdutosField) bonusConsProdutosField.classList.toggle('is-hidden', mod !== 'produtos');
    if (mod === 'produtos') {
      ensureMenuProductsLoaded().then(() => renderBonusBeneficioProdutos());
    }
  }

  function buildBonusRegraBeneficio() {
    const mod = bonusConsModalidade ? bonusConsModalidade.value : 'livre';
    if (mod === 'valor') {
      const raw = String(bonusConsValorTotal ? bonusConsValorTotal.value : '').replace(',', '.').replace(/[^\d.]/g, '');
      const valor = parseFloat(raw);
      return {
        modalidade: 'valor',
        valor_total: Number.isFinite(valor) && valor > 0 ? valor : 0
      };
    }
    if (mod === 'produtos') {
      const list = Array.isArray(menuProductsCache) ? menuProductsCache : [];
      const itens = list
        .filter((i) => selectedBonusBeneficioProdutos.has(i.id))
        .map((i) => ({ id: i.id, nome: i.nome, qtd: 1 }));
      return { modalidade: 'produtos', itens };
    }
    return { modalidade: 'livre' };
  }

  if (bonusConsModalidade) {
    bonusConsModalidade.addEventListener('change', syncBonusBeneficioUI);
  }
  if (bonusConsProdutosSearch) {
    bonusConsProdutosSearch.addEventListener('input', renderBonusBeneficioProdutos);
  }

  if (bonusConsumacaoForm) {
    bonusConsumacaoForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!bonusFeedbackItem) return;
      bonusConsFormMsg.classList.add('is-hidden');
      bonusConsFormMsg.textContent = '';

      const nome = bonusConsNome.value.trim();
      const contato = bonusConsContato.value.trim();
      const tipo = 'Voucher';
      const evento = bonusConsEvento.value.trim();
      const validade = bonusConsValidade.value;
      const descricao = bonusConsDescricao.value.trim();

      if (nome.length < 2) {
        bonusConsFormMsg.textContent = 'Informe o nome do beneficiário.';
        bonusConsFormMsg.classList.remove('is-hidden');
        bonusConsNome.focus();
        return;
      }
      if (!validade) {
        bonusConsFormMsg.textContent = 'Informe a data de validade.';
        bonusConsFormMsg.classList.remove('is-hidden');
        bonusConsValidade.focus();
        return;
      }
      if (descricao.length < 3) {
        bonusConsFormMsg.textContent = 'Descreva o benefício da cortesia.';
        bonusConsFormMsg.classList.remove('is-hidden');
        bonusConsDescricao.focus();
        return;
      }

      if (btnSubmitBonusConsModal) btnSubmitBonusConsModal.disabled = true;

      try {
        const res = await fetch('/api/painel/consumacoes', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nome,
            contato,
            tipo,
            evento,
            validade,
            status: 'pendente',
            descricao,
            regra_beneficio: buildBonusRegraBeneficio(),
            feedback_id: bonusFeedbackItem.id
          })
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload.success || !payload.consumacao) {
          throw new Error(payload.message || 'Não foi possível criar a consumação.');
        }

        bonusFeedbackItem.mimoEnviado = true;
        const savedMimo = await recordFeedbackMimo({
          feedback_id: bonusFeedbackItem.id,
          tipo: 'consumacao',
          consumacao_id: payload.consumacao.id || null,
          voucher_codigo: payload.consumacao.codigo || null
        });
        if (!Array.isArray(bonusFeedbackItem.mimos)) bonusFeedbackItem.mimos = [];
        bonusFeedbackItem.mimos.unshift(savedMimo || {
          tipo: 'consumacao',
          consumacao_id: payload.consumacao.id || null,
          voucher_codigo: payload.consumacao.codigo || null,
          enviado_em: new Date().toISOString(),
          voucher_status: 'ativo',
          utilizado_em: null
        });
        recordFeedbackHistorico({
          feedback_id: bonusFeedbackItem.id,
          codigo_feedback: bonusFeedbackItem.codigo,
          acao: `A consumação foi criada (#${payload.consumacao.codigo})`,
          cliente: payload.consumacao.nome,
          telefone: payload.consumacao.contato || 'sem_contato',
          detalhe: payload.consumacao.tipo
        });

        if (window.BossStore) {
          window.BossStore.invalidate('consumacoes:');
        }

        renderBonusConsLinkedList(bonusFeedbackItem);
        renderCreatedConsumacaoInModal(payload.consumacao);
        renderTable();
        if (window.BossToast) {
          window.BossToast.success(`Consumação #${payload.consumacao.codigo} salva com sucesso.`);
        }
      } catch (err) {
        bonusConsFormMsg.textContent = err.message || 'Erro ao salvar consumação no Supabase.';
        bonusConsFormMsg.classList.remove('is-hidden');
      } finally {
        if (btnSubmitBonusConsModal) btnSubmitBonusConsModal.disabled = false;
      }
    });
  }

  if (btnCopyBonusConsLink) {
    btnCopyBonusConsLink.addEventListener('click', async () => {
      if (!bonusConsResMessage || !bonusConsResMessage.value) return;
      try {
        await navigator.clipboard.writeText(bonusConsResMessage.value);
        btnCopyBonusConsLink.textContent = 'Copiado!';
        if (bonusFeedbackItem) {
          recordFeedbackHistorico({
            feedback_id: bonusFeedbackItem.id,
            codigo_feedback: bonusFeedbackItem.codigo,
            acao: 'A consumação foi copiada para envio',
            cliente: bonusFeedbackItem.nome,
            telefone: bonusFeedbackItem.contato || 'sem_contato',
            detalhe: 'Consumação'
          });
        }
        window.setTimeout(() => {
          btnCopyBonusConsLink.textContent = 'Copiar texto';
        }, 1800);
      } catch {
        bonusConsResMessage.select();
        document.execCommand('copy');
      }
    });
  }

  if (btnSendBonusConsWa) {
    btnSendBonusConsWa.addEventListener('click', () => {
      if (!bonusFeedbackItem) return;
      recordFeedbackHistorico({
        feedback_id: bonusFeedbackItem.id,
        codigo_feedback: bonusFeedbackItem.codigo,
        acao: 'A aba do WhatsApp foi aberta para envio (Consumação)',
        cliente: bonusFeedbackItem.nome,
        telefone: bonusFeedbackItem.contato || 'sem_contato',
        detalhe: 'Consumação'
      });
    });
  }

  bonusCupomSelect.addEventListener('change', updateBonusMessage);
  if (bonusPhoneInput) {
    bonusPhoneInput.addEventListener('input', syncBonusActionButtons);
  }
  if (btnCopyBonusGoogle) {
    btnCopyBonusGoogle.addEventListener('click', async () => {
      if (!bonusFeedbackItem) return;
      const message = bonusMessageText.value.trim();
      if (!message) {
        bonusFormMsg.textContent = 'Digite a mensagem antes de copiar.';
        bonusFormMsg.classList.remove('is-hidden');
        bonusMessageText.focus();
        return;
      }

      try {
        await navigator.clipboard.writeText(message);
      } catch {
        bonusMessageText.select();
        document.execCommand('copy');
      }

      const cupom = state.cupons.find((c) => c.id === bonusCupomSelect.value) || state.cupons[0];
      const cupomId = cupom ? cupom.id : null;
      const cupomCodigo = cupom ? cupom.codigo : 'Cupom';

      bonusFeedbackItem.mimoEnviado = true;
      recordFeedbackMimo({
        feedback_id: bonusFeedbackItem.id,
        tipo: 'cupom',
        cupom_id: cupomId,
        cupom_codigo: cupomCodigo
      }).then((savedMimo) => {
        if (!Array.isArray(bonusFeedbackItem.mimos)) bonusFeedbackItem.mimos = [];
        bonusFeedbackItem.mimos.unshift(savedMimo || {
          tipo: 'cupom',
          cupom_id: cupomId,
          cupom_codigo: cupomCodigo,
          enviado_em: new Date().toISOString()
        });
      });

      recordFeedbackHistorico({
        feedback_id: bonusFeedbackItem.id,
        codigo_feedback: bonusFeedbackItem.codigo,
        acao: `O cupom foi copiado (${cupom ? cupom.titulo : 'Cupom'})`,
        cliente: bonusFeedbackItem.nome,
        telefone: 'sem_contato',
        detalhe: cupomCodigo
      });

      if (window.BossToast) {
        window.BossToast.success('Mensagem copiada para responder no Google!');
      }
      closeBonusModal();
      renderTable();
    });
  }
  bonusPhoneInput.addEventListener('input', (e) => {
    e.target.value = formatPhone(e.target.value);
  });
  btnCloseBonusModal.addEventListener('click', closeBonusModal);
  btnCancelBonusModal.addEventListener('click', closeBonusModal);
  bonusModalBackdrop.addEventListener('click', (e) => {
    if (e.target === bonusModalBackdrop) closeBonusModal();
  });
  bonusForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!bonusFeedbackItem) return;

    const digits = onlyDigits(bonusPhoneInput.value);
    if (digits.length < 10 || digits.length > 11) {
      bonusFormMsg.textContent = 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos).';
      bonusFormMsg.classList.remove('is-hidden');
      bonusPhoneInput.focus();
      return;
    }

    const message = bonusMessageText.value.trim();
    if (!message) {
      bonusFormMsg.textContent = 'Digite a mensagem antes de enviar.';
      bonusFormMsg.classList.remove('is-hidden');
      bonusMessageText.focus();
      return;
    }

    const cupom = state.cupons.find((c) => c.id === bonusCupomSelect.value) || state.cupons[0];
    const waNumber = digits.startsWith('55') ? digits : `55${digits}`;
    const url = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

    bonusFeedbackItem.mimoEnviado = true;
    const cupomId = cupom ? cupom.id : null;
    const cupomCodigo = cupom ? cupom.codigo : 'Cupom';
    recordFeedbackMimo({
      feedback_id: bonusFeedbackItem.id,
      tipo: 'cupom',
      cupom_id: cupomId,
      cupom_codigo: cupomCodigo
    }).then((savedMimo) => {
      if (!Array.isArray(bonusFeedbackItem.mimos)) bonusFeedbackItem.mimos = [];
      bonusFeedbackItem.mimos.unshift(savedMimo || {
        tipo: 'cupom',
        cupom_id: cupomId,
        cupom_codigo: cupomCodigo,
        enviado_em: new Date().toISOString()
      });
    });

    recordFeedbackHistorico({
      feedback_id: bonusFeedbackItem.id,
      codigo_feedback: bonusFeedbackItem.codigo,
      acao: `A aba do WhatsApp foi aberta para envio (${cupom ? cupom.titulo : 'Cupom'})`,
      cliente: bonusFeedbackItem.nome,
      telefone: formatPhone(digits),
      detalhe: cupom ? cupom.codigo : 'Cupom'
    });

    window.open(url, '_blank', 'noopener,noreferrer');
    closeBonusModal();
    renderTable();
  });

  if (btnCloseMimoTrackingModal) {
    btnCloseMimoTrackingModal.addEventListener('click', closeMimoTrackingModal);
  }
  if (mimoTrackingModalBackdrop) {
    mimoTrackingModalBackdrop.addEventListener('click', (e) => {
      if (e.target === mimoTrackingModalBackdrop) closeMimoTrackingModal();
    });
  }

  btnCloseDetailModal.addEventListener('click', closeDetailModal);
  btnDetailClose.addEventListener('click', closeDetailModal);
  detailModalBackdrop.addEventListener('click', (e) => {
    if (e.target === detailModalBackdrop) closeDetailModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!sourceFilterPopover.classList.contains('is-hidden')) {
      closeSourceFilterPopover();
      return;
    }
    if (bonusModalBackdrop.classList.contains('is-open')) {
      closeBonusModal();
      return;
    }
    if (historyDrawerBackdrop.classList.contains('is-open')) {
      closeHistoryDrawer();
      return;
    }
    if (detailModalBackdrop.classList.contains('is-open')) {
      closeDetailModal();
    }
  });

  function parseStarsNum(rawStars) {
    if (typeof rawStars === 'number' && Number.isFinite(rawStars)) {
      return Math.min(5, Math.max(1, Math.round(rawStars)));
    }
    const match = String(rawStars || '').match(/\((\d)\s*\/\s*5\)/);
    if (match) return Math.min(5, Math.max(1, parseInt(match[1], 10)));
    const starCount = (String(rawStars || '').match(/⭐/g) || []).length;
    return starCount > 0 ? Math.min(5, starCount) : 5;
  }

  function normalizeDbStatus(rawStatus) {
    const clean = String(rawStatus || '').trim().toLowerCase();
    if (clean === 'em_analise' || clean === 'resolvido' || clean === 'pendente') return clean;
    return 'pendente';
  }

  function mapDbFeedbackToUi(row) {
    const fallbackDate = row.created_at ? String(row.created_at).slice(0, 10) : '';
    return {
      id: row.id,
      data: row.data || fallbackDate,
      codigo: row.codigo || '----',
      tipo: row.tipo || 'Elogio',
      fonte: row.origem || 'Site',
      estrelasNum: parseStarsNum(row.estrelas),
      status: normalizeDbStatus(row.status),
      nome: row.nome || 'Cliente',
      contato: row.contato || 'sem_contato',
      descricao: row.descricao || '',
      sentimento: row.sentimento || 'Neutro',
      produtoId: row.produto_id || null,
      produtoNome: row.produto_nome || '',
      produtoCategoria: row.produto_categoria || '',
      produtoSubcategoria: row.produto_subcategoria || '',
      mimos: Array.isArray(row.mimos) ? row.mimos : [],
      mimoEnviado: Array.isArray(row.mimos) && row.mimos.length > 0
    };
  }

  function buildFeedbackCacheKey() {
    const q = encodeURIComponent(searchTerm.trim());
    return `feedbacks:list:p=${currentPage}:t=${activeTypeFilter}:f=${activeSourceFilter}:q=${q}`;
  }

  function loadFeedbacks() {
    const q = searchTerm.trim();
    const key = buildFeedbackCacheKey();

    if (typeof unsubscribeStore === 'function') {
      unsubscribeStore();
      unsubscribeStore = null;
    }

    const fetcher = async () => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(PAGE_SIZE),
        tipo: activeTypeFilter,
        fonte: activeSourceFilter
      });
      if (q) params.set('q', q);

      const res = await fetch(`/api/painel/feedbacks?${params.toString()}`);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || 'Não foi possível carregar os feedbacks.');
      }
      return payload;
    };

    if (!window.BossStore || !window.BossStore.getCached(key)) {
      renderTable();
      paginationInfo.textContent = 'Carregando feedbacks...';
    }

    unsubscribeStore = window.BossStore.subscribe(
      key,
      fetcher,
      (payload) => {
        const rows = Array.isArray(payload.items) ? payload.items : [];
        state.feedbacks = rows.map(mapDbFeedbackToUi);
        if (payload.pagination) state.pagination = payload.pagination;
        if (payload.counts) state.counts = payload.counts;
        renderTable();
      },
      {
        staleTimeMs: 30000,
        onError: (err) => {
          state.feedbacks = [];
          renderTable();
          paginationInfo.textContent = err.message || 'Erro ao sincronizar feedbacks com o Supabase.';
        }
      }
    );
  }

  // Inicialização
  syncToolbarContext();
  loadFeedbacks();
  loadHistorico();
})();
