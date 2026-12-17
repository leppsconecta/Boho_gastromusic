(function initParceriasModule() {
  const state = {
    status: 'all',
    tipo: 'all',
    search: '',
    limit: 20,
    offset: 0,
    counts: { total: 0, pendente: 0, apto: 0, dispensado: 0 },
    hasLoadedOnce: false
  };

  const tbody = document.getElementById('parceriasTableBody');
  const statusTabs = document.querySelectorAll('.filter-tab[data-status]');
  const btnOpenTypeFilter = document.getElementById('btnOpenTypeFilter');
  const typeFilterPopover = document.getElementById('typeFilterPopover');
  const searchInput = document.getElementById('searchInput');

  let searchTimer = null;

  const STATUS_COUNT_KEY = {
    'Pendente': 'pendente',
    'Apto': 'apto',
    'Dispensado': 'dispensado'
  };

  function applyLocalCountDelta(prevStatus, nextStatus) {
    const prevKey = STATUS_COUNT_KEY[prevStatus];
    const nextKey = STATUS_COUNT_KEY[nextStatus];
    if (prevKey && state.counts[prevKey] > 0) state.counts[prevKey] -= 1;
    if (nextKey) state.counts[nextKey] = (state.counts[nextKey] || 0) + 1;
    window.ParceriasUI.updateCounts(state.counts);
  }

  async function loadParcerias({ showLoading = false } = {}) {
    if (!tbody) return;
    if (showLoading || !state.hasLoadedOnce) {
      window.ParceriasUI.renderLoadingRows(tbody);
    }
    try {
      const data = await window.ParceriasService.list(state);
      state.hasLoadedOnce = true;
      state.counts = data.counts || { total: 0, pendente: 0, apto: 0, dispensado: 0 };
      window.ParceriasUI.updateCounts(state.counts);
      window.ParceriasUI.renderTable(
        tbody,
        data.items,
        handleOpenDetails,
        state.offset,
        async (item, nextStatus, prevStatus, selectEl, slugMap) => {
          item.status = nextStatus;
          applyLocalCountDelta(prevStatus, nextStatus);

          try {
            await window.ParceriasService.updateStatus(item.id, nextStatus);
            if (window.BossToast) {
              window.BossToast.success('Status da parceria atualizado.');
            }
            if (state.status !== 'all' && state.status !== nextStatus) {
              await loadParcerias({ showLoading: false });
            }
          } catch (err) {
            item.status = prevStatus;
            selectEl.value = prevStatus;
            selectEl.className = `status-select is-table-pill is-${slugMap[prevStatus] || 'pendente'}`;
            applyLocalCountDelta(nextStatus, prevStatus);
            if (window.BossToast) {
              window.BossToast.error(err.message || 'Erro ao atualizar status da parceria.');
            }
          }
        }
      );
      window.ParceriasUI.updatePagination({
        totalFiltered: data.totalFiltered,
        limit: state.limit,
        offset: state.offset,
        currentCount: Array.isArray(data.items) ? data.items.length : 0,
        onPageChange: (nextOffset) => {
          state.offset = nextOffset;
          void loadParcerias({ showLoading: false });
        }
      });
    } catch (err) {
      window.ParceriasUI.renderEmptyRow(tbody, err.message || 'Erro ao carregar parcerias.');
    }
  }

  function handleOpenDetails(item) {
    window.ParceriasModal.open(item, {
      onSave: async (id, nextStatus) => {
        await window.ParceriasService.updateStatus(id, nextStatus);
        await loadParcerias();
      },
      onDelete: async (id) => {
        await window.ParceriasService.remove(id);
        await loadParcerias();
      }
    });
  }

  statusTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      statusTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      state.status = tab.dataset.status || 'all';
      state.offset = 0;
      void loadParcerias();
    });
  });

  const TYPE_OPTIONS = [
    { value: 'all', label: 'Todos os tipos' },
    { value: 'Influencers', label: 'Influencers' },
    { value: 'Música', label: 'Música' },
    { value: 'Serviço', label: 'Serviço' },
    { value: 'Produto', label: 'Produto' },
    { value: 'Outros', label: 'Outros' }
  ];

  function closeTypeFilterPopover() {
    if (!typeFilterPopover || !btnOpenTypeFilter) return;
    typeFilterPopover.classList.add('is-hidden');
    btnOpenTypeFilter.setAttribute('aria-expanded', 'false');
  }

  function toggleTypeFilterPopover() {
    if (!typeFilterPopover || !btnOpenTypeFilter) return;
    if (!typeFilterPopover.classList.contains('is-hidden')) {
      closeTypeFilterPopover();
      return;
    }

    typeFilterPopover.replaceChildren();
    TYPE_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `col-filter-option${opt.value === state.tipo ? ' is-selected' : ''}`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        state.tipo = opt.value;
        state.offset = 0;
        btnOpenTypeFilter.classList.toggle('is-active', state.tipo !== 'all');
        closeTypeFilterPopover();
        void loadParcerias();
      });
      typeFilterPopover.appendChild(btn);
    });

    typeFilterPopover.classList.remove('is-hidden');
    const rect = btnOpenTypeFilter.getBoundingClientRect();
    const popWidth = typeFilterPopover.offsetWidth || 180;
    const left = Math.min(rect.left, window.innerWidth - popWidth - 12);
    typeFilterPopover.style.top = `${Math.round(rect.bottom + 6)}px`;
    typeFilterPopover.style.left = `${Math.max(12, Math.round(left))}px`;
    btnOpenTypeFilter.setAttribute('aria-expanded', 'true');
  }

  if (btnOpenTypeFilter) {
    btnOpenTypeFilter.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleTypeFilterPopover();
    });
  }

  document.addEventListener('click', (event) => {
    if (!typeFilterPopover || typeFilterPopover.classList.contains('is-hidden')) return;
    if (!typeFilterPopover.contains(event.target) && event.target !== btnOpenTypeFilter) {
      closeTypeFilterPopover();
    }
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        state.search = searchInput.value.trim();
        state.offset = 0;
        void loadParcerias();
      }, 280);
    });
  }

  void loadParcerias();
})();
