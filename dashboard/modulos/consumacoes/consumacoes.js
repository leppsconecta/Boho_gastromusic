'use strict';

(function () {
  const PAGE_SIZE = 20;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STATUS_OPTIONS = [
    { value: 'pendente', label: 'Pendente' },
    { value: 'utilizado', label: 'Consumido' },
    { value: 'expirado', label: 'Expirado' }
  ];

  const STATUS_LABELS = {
    pendente: 'Pendente',
    utilizado: 'Consumido',
    expirado: 'Expirado'
  };

  const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const WEEKDAY_FULL_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MONTH_SHORT_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const MONTH_FULL_NAMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const ConsumacoesService = window.ConsumacoesService;

  let activeFilter = 'all';
  let searchTerm = '';
  let currentPage = 1;
  let searchDebounceTimer = null;
  let unsubscribeStore = null;
  let ui = null;
  let modals = null;

  const state = {
    consumacoes: [],
    pagination: { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 },
    counts: { all: 0, pendente: 0, utilizado: 0, expirado: 0 },
    pesquisas: [],
    pesquisasLoaded: false,
    historico: [],
    historicoLoaded: false,
    reservas: [],
    reservasLoaded: false
  };

  function formatIsoToBrDateTime(isoStr) {
    if (!isoStr) return '--/--/---- --:--';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '--/--/---- --:--';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function mapDbConsumacaoToUi(row) {
    return {
      id: row.id,
      codigoConsumacao: row.codigo || '',
      criadoEm: formatIsoToBrDateTime(row.criado_em),
      criadoEmIso: row.criado_em || '',
      criadoPor: row.criado_por_nome || row.criado_por_email || '',
      nome: row.nome || '',
      codigo: row.contato || '',
      tipo: row.tipo || 'Cortesia',
      evento: row.evento || '',
      status: row.status || 'pendente',
      validade: row.validade || '',
      descricao: row.descricao || '',
      regraBeneficio: row.regra_beneficio && typeof row.regra_beneficio === 'object' ? row.regra_beneficio : null,
      recorrencia: row.recorrencia && typeof row.recorrencia === 'object' ? row.recorrencia : null,
      usosConsumidos: Array.isArray(row.usos_consumidos) ? row.usos_consumidos : []
    };
  }

  function buildConsumacoesCacheKey() {
    return ConsumacoesService.buildCacheKey({
      page: currentPage,
      status: activeFilter,
      q: searchTerm
    });
  }

  // DOM — Toolbar
  const filterTabs = document.querySelectorAll('.filter-tab');
  const searchInput = document.getElementById('consumacaoSearchInput');

  function renderAll() {
    if (ui) ui.renderAll();
  }

  // =========================================================================
  // Utilitários
  // =========================================================================

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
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
      return;
    }
    if (digits.length <= 6) {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
      return;
    }
    if (digits.length <= 10) {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
      return;
    }
    inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }

  function showMsg(el, text) {
    el.textContent = text;
    el.classList.remove('is-hidden');
  }

  function clearMsg(el) {
    el.textContent = '';
    el.classList.add('is-hidden');
  }

  function formatDisplayDate(dateKey) {
    if (!dateKey || !dateKey.includes('-')) return '--/--/----';
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatCreatedAtNow() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function generateUniqueCode() {
    const existing = new Set(state.consumacoes.map((c) => c.codigoConsumacao));
    for (let attempt = 0; attempt < 50; attempt++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!existing.has(code)) return code;
    }
    return String(Date.now()).slice(-4);
  }

  function getRecorrenciaSlots(rec) {
    if (!rec) return [];
    const slots = [];

    if (rec.modo === 'datas') {
      (rec.datas || []).forEach((d) => {
        const dateKey = typeof d === 'string' ? d : d.dateKey;
        slots.push({
          id: dateKey,
          label: `${formatShortDate(dateKey)} (${getWeekdayFromDateKey(dateKey)})`
        });
      });
      return slots;
    }

    if (rec.modo === 'mensal') {
      const ano = rec.ano || new Date().getFullYear();
      const meses = [...(rec.meses || [])].sort((a, b) => a - b);
      const qty = rec.livreQty || 1;
      meses.forEach((m) => {
        for (let i = 1; i <= qty; i++) {
          slots.push({
            id: `${ano}-${m}#${i}`,
            label: `${MONTH_SHORT_NAMES[m]}/${ano} • Uso ${i}`
          });
        }
      });
    }

    return slots;
  }

  function getStatusSelectClass(status) {
    if (status === 'pendente') return 'is-consumacao-pendente';
    if (status === 'utilizado') return 'is-utilizado';
    return 'is-expirado';
  }

  function formatRecorrenciaSummary(rec) {
    if (!rec) return 'Configure recorrências caso seja necessário.';
    if (rec.resumo) return rec.resumo;
    return 'Recorrência configurada.';
  }

  function toDateKeyLocal(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatShortDate(dateKey) {
    if (!dateKey || !dateKey.includes('-')) return '--/--';
    const [, m, d] = dateKey.split('-');
    return `${d}/${m}`;
  }

  function getWeekdayFromDateKey(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return WEEKDAY_LABELS[dt.getDay()];
  }

  function cloneRecorrencia(rec) {
    if (!rec) return null;
    return JSON.parse(JSON.stringify(rec));
  }

  async function handleDeleteConsumacao(item) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir consumação',
      message: `Deseja excluir a consumação "${item.codigo}" de ${item.nome}? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      cancelLabel: 'Cancelar',
      danger: true
    });

    if (!confirmed) return;

    const snapshot = {
      consumacoes: state.consumacoes.slice(),
      counts: { ...state.counts },
      pagination: { ...state.pagination }
    };

    const execute = () => ConsumacoesService.remove(item.id);

    const applyLocal = (cached) => {
      if (!cached || !Array.isArray(cached.items)) return cached;
      cached.items = cached.items.filter((c) => c.id !== item.id);
      if (cached.counts) {
        cached.counts.all = Math.max(0, (cached.counts.all || 0) - 1);
        if (Object.prototype.hasOwnProperty.call(cached.counts, item.status)) {
          cached.counts[item.status] = Math.max(0, (cached.counts[item.status] || 0) - 1);
        }
      }
      if (cached.pagination) {
        cached.pagination.total = Math.max(0, (cached.pagination.total || 0) - 1);
      }
      return cached;
    };

    if (ConsumacoesService.hasStore()) {
      ConsumacoesService.mutate({
        applyLocal,
        requestFn: execute,
        onError: () => {
          state.consumacoes = snapshot.consumacoes;
          state.counts = snapshot.counts;
          state.pagination = snapshot.pagination;
          renderAll();
        }
      })
        .then(() => {
          if (window.BossToast) window.BossToast.success('Consumação excluída.');
        })
        .catch((err) => {
          if (window.BossToast) window.BossToast.error(err?.message || 'Erro ao excluir consumação.');
        });
    } else {
      state.consumacoes = state.consumacoes.filter((c) => c.id !== item.id);
      renderAll();
      await execute()
        .then(() => {
          if (window.BossToast) window.BossToast.success('Consumação excluída.');
        })
        .catch(() => {
          state.consumacoes = snapshot.consumacoes;
          state.counts = snapshot.counts;
          state.pagination = snapshot.pagination;
          renderAll();
        });
    }
  }

  // =========================================================================
  // Impressão de Lista Operacional do Dia (Reservas e/ou Consumações)
  // =========================================================================

  function getConsumacoesForDate(dateKey) {
    const [y, m] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, Number(dateKey.split('-')[2]));
    const weekday = dt.getDay();
    const monthIndex = m - 1;

    return state.consumacoes.filter((item) => {
      if (item.status !== 'pendente') return false;

      if (!item.recorrencia) {
        return Boolean(item.validade && item.validade >= dateKey);
      }

      const rec = item.recorrencia;
      const usedIds = Array.isArray(item.usosConsumidos) ? item.usosConsumidos : [];

      if (rec.modo === 'datas') {
        const hasDate = (rec.datas || []).some((d) => (typeof d === 'string' ? d : d.dateKey) === dateKey);
        return hasDate && !usedIds.includes(dateKey);
      }

      if (rec.modo === 'mensal') {
        const ano = rec.ano || y;
        if (ano !== y) return false;
        if (!Array.isArray(rec.meses) || !rec.meses.includes(monthIndex)) return false;
        const statusMes = (rec.statusPorMes && rec.statusPorMes[`${ano}-${monthIndex}`]) || 'pendente';
        if (statusMes !== 'pendente') return false;
        const qtyMes = rec.livreQty || 1;
        let usedInMonth = 0;
        for (let i = 1; i <= qtyMes; i++) {
          if (usedIds.includes(`${ano}-${monthIndex}#${i}`)) usedInMonth += 1;
        }
        return usedInMonth < qtyMes;
      }

      return false;
    });
  }

  function getReservasForDate(dateKey) {
    return state.reservas
      .filter((r) => r.data === dateKey && r.status !== 'cancelado')
      .slice()
      .sort((a, b) => String(a.hora || '').localeCompare(String(b.hora || '')));
  }

  // =========================================================================
  // Eventos
  // =========================================================================

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.status || 'all';
      currentPage = 1;

      filterTabs.forEach((btn) => {
        const isActive = btn === tab;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
      });

      loadConsumacoes();
    });
  });

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    currentPage = 1;
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      loadConsumacoes();
    }, 250);
  });

  window.addEventListener('afterprint', () => {
    document.body.classList.remove('is-printing-receipt', 'is-printing-list');
  });
  function persistConsumacaoPatch(id, patchBody, applyLocalChanges, onRollbackExtra) {
    const snapshot = {
      consumacoes: state.consumacoes.map((c) => ({
        ...c,
        recorrencia: c.recorrencia ? cloneRecorrencia(c.recorrencia) : null,
        usosConsumidos: Array.isArray(c.usosConsumidos) ? c.usosConsumidos.slice() : []
      })),
      counts: { ...state.counts }
    };

    const applyLocal = (cached) => {
      if (!cached || !Array.isArray(cached.items)) return cached;
      const target = cached.items.find((c) => c.id === id);
      if (target) {
        const prevStatus = target.status;
        if (Object.prototype.hasOwnProperty.call(patchBody, 'status')) {
          target.status = patchBody.status;
          if (prevStatus !== patchBody.status && cached.counts) {
            if (Object.prototype.hasOwnProperty.call(cached.counts, prevStatus)) {
              cached.counts[prevStatus] = Math.max(0, (cached.counts[prevStatus] || 0) - 1);
            }
            if (Object.prototype.hasOwnProperty.call(cached.counts, patchBody.status)) {
              cached.counts[patchBody.status] = (cached.counts[patchBody.status] || 0) + 1;
            }
          }
        }
        if (Object.prototype.hasOwnProperty.call(patchBody, 'usos_consumidos')) {
          target.usos_consumidos = patchBody.usos_consumidos;
        }
        if (Object.prototype.hasOwnProperty.call(patchBody, 'recorrencia')) {
          target.recorrencia = patchBody.recorrencia;
        }
      }
      return cached;
    };

    const requestFn = () => ConsumacoesService.update({ id, ...patchBody });

    const onError = () => {
      state.consumacoes = snapshot.consumacoes;
      state.counts = snapshot.counts;
      if (typeof onRollbackExtra === 'function') onRollbackExtra();
      renderAll();
    };

    if (ConsumacoesService.hasStore()) {
      applyLocalChanges();
      renderAll();
      return ConsumacoesService.mutate({
        applyLocal,
        requestFn,
        reconcile: (cached, data) => {
          if (!cached || !Array.isArray(cached.items) || !data || !data.consumacao) return cached;
          const idx = cached.items.findIndex((c) => c.id === id);
          if (idx >= 0) cached.items[idx] = data.consumacao;
          return cached;
        },
        onError
      })
        .then(() => {
          if (window.BossToast) window.BossToast.success('Consumação atualizada.');
        })
        .catch((err) => {
          if (window.BossToast) window.BossToast.error(err?.message || 'Erro ao atualizar consumação.');
        });
    }

    applyLocalChanges();
    renderAll();
    return requestFn()
      .then(() => {
        if (window.BossToast) window.BossToast.success('Consumação atualizada.');
      })
      .catch(onError);
  }

  function mapFeedbacksComTelefone(items) {
    return (Array.isArray(items) ? items : [])
      .map((f) => {
        const digits = String(f.contato || '').replace(/\D/g, '');
        const dateKey = f.data || (f.created_at ? String(f.created_at).slice(0, 10) : '');
        return {
          id: f.id,
          codigo: f.codigo || '',
          nome: f.nome || 'Cliente',
          telefone: digits,
          tipo: f.tipo || 'Feedback',
          descricao: f.descricao || '',
          data: formatDisplayDate(dateKey)
        };
      })
      .filter((f) => f.telefone.length >= 10);
  }

  function loadPesquisas() {
    ConsumacoesService.subscribeFeedbacks({
      onData: (data) => {
        state.pesquisas = mapFeedbacksComTelefone(data.items);
        state.pesquisasLoaded = true;
        if (modals && modals.isForwardModalOpen()) {
          modals.renderForwardPeopleList();
        }
      },
      onError: () => {
        state.pesquisasLoaded = true;
        if (modals && modals.isForwardModalOpen()) {
          modals.renderForwardPeopleList();
        }
      }
    });
  }

  async function loadHistorico() {
    try {
      const items = await ConsumacoesService.fetchHistorico();
      if (Array.isArray(items)) {
        state.historico = items.map((h) => ({
          id: h.id,
          consumacaoCodigo: h.consumacao_codigo || '',
          consumacaoNome: h.consumacao_nome || '',
          tipo: h.tipo || 'Voucher',
          evento: h.evento || '',
          destinatario: h.destinatario || '',
          telefone: h.telefone || '',
          acao: h.acao || 'Enviado WhatsApp',
          detalhe: h.detalhe || '',
          usuarioNome: h.usuario_nome || '',
          usuarioEmail: h.usuario_email || '',
          enviadoEm: formatIsoToBrDateTime(h.enviado_em).replace(' ', ' • ')
        }));
        state.historicoLoaded = true;
        if (modals) modals.renderHistoryList();
      }
    } catch {
      // Silencioso
    }
  }

  async function loadReservasForPrint() {
    try {
      const items = await ConsumacoesService.fetchReservasForPrint();
      if (Array.isArray(items)) {
        state.reservas = items;
        state.reservasLoaded = true;
      }
    } catch {
      // Silencioso
    }
  }

  function loadConsumacoes() {
    const q = searchTerm.trim();
    const key = buildConsumacoesCacheKey();

    if (typeof unsubscribeStore === 'function') {
      unsubscribeStore();
      unsubscribeStore = null;
    }

    const sub = ConsumacoesService.subscribeList({
      key,
      params: {
        page: currentPage,
        limit: PAGE_SIZE,
        status: activeFilter,
        q
      },
      onData: (payload) => {
        const rows = Array.isArray(payload.items) ? payload.items : [];
        state.consumacoes = rows.map(mapDbConsumacaoToUi);
        if (payload.pagination) state.pagination = payload.pagination;
        if (payload.counts) state.counts = payload.counts;
        renderAll();
      },
      onError: (err) => {
        state.consumacoes = [];
        renderAll();
        if (ui) {
          ui.setPaginationStatusText((err && err.message) || 'Erro ao sincronizar consumações com o Supabase.');
        }
      }
    });

    unsubscribeStore = sub.unsubscribe;
    if (!sub.hasCache) {
      renderAll();
      if (ui) ui.setPaginationStatusText('Carregando consumações...');
    }
  }

  ui = window.ConsumacoesUI.init({
    state,
    constants: {
      PAGE_SIZE,
      SVG_NS,
      STATUS_OPTIONS,
      STATUS_LABELS,
      MONTH_SHORT_NAMES
    },
    helpers: {
      formatDisplayDate,
      formatCreatedAtNow,
      getRecorrenciaSlots,
      getStatusSelectClass
    },
    callbacks: {
      getCurrentPage: () => currentPage,
      setCurrentPage: (page) => {
        currentPage = page;
      },
      getModals: () => modals,
      loadConsumacoes,
      persistConsumacaoPatch,
      handleDeleteConsumacao
    }
  });

  modals = window.ConsumacoesModal.init({
    state,
    service: ConsumacoesService,
    constants: {
      STATUS_OPTIONS,
      STATUS_LABELS,
      MONTH_SHORT_NAMES,
      MONTH_FULL_NAMES
    },
    helpers: {
      mapDbConsumacaoToUi,
      toDateKeyLocal,
      formatShortDate,
      getWeekdayFromDateKey,
      formatDisplayDate,
      normalizeText,
      cloneRecorrencia,
      getRecorrenciaSlots,
      getStatusSelectClass,
      formatRecorrenciaSummary,
      formatPhone,
      applyPhoneMask,
      generateUniqueCode,
      showMsg,
      clearMsg
    },
    callbacks: {
      renderAll,
      persistConsumacaoPatch,
      loadPesquisas,
      loadHistorico,
      loadReservasForPrint,
      setPageOne: () => {
        currentPage = 1;
      },
      buildPrintDevFooterText: ui.buildPrintDevFooterText,
      getReservasForDate,
      getConsumacoesForDate,
      buildPrintReservasSection: ui.buildPrintReservasSection,
      buildPrintConsumacoesSection: ui.buildPrintConsumacoesSection
    }
  });

  loadConsumacoes();
  loadPesquisas();
})();
