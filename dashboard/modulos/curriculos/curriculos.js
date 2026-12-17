'use strict';

(function () {
  const PAGE_SIZE = 20;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TOTAL_COLS = 10;

  const STATUS_OPTIONS = [
    { value: 'novo', label: 'Novo' },
    { value: 'apto', label: 'Apto' },
    { value: 'descartado', label: 'Descartado' }
  ];

  const VALID_STATUSES = new Set(['novo', 'apto', 'descartado']);

  let searchTerm = '';
  let currentPage = 1;
  let viewingCurriculoId = null;
  let unsubscribeStore = null;
  let searchDebounceTimer = null;

  const state = {
    curriculos: [],
    pagination: { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 }
  };

  // DOM
  const searchInput = document.getElementById('curriculoSearchInput');
  const totalBadgeEl = document.getElementById('curriculosTotalBadge');
  const tableBody = document.getElementById('curriculosTableBody');
  const paginationInfo = document.getElementById('paginationInfo');
  const paginationControls = document.getElementById('paginationControls');

  // Modal Observação
  const obsModalBackdrop = document.getElementById('obsModalBackdrop');
  const obsModalTitle = document.getElementById('obsModalTitle');
  const obsModalContent = document.getElementById('obsModalContent');
  const btnCloseObsModal = document.getElementById('btnCloseObsModal');
  const btnObsOk = document.getElementById('btnObsOk');
  const btnObsViewDetails = document.getElementById('btnObsViewDetails');

  // =========================================================================
  // Utilitários
  // =========================================================================

  function formatDisplayDate(isoTimestamp) {
    if (!isoTimestamp) return '--/--/----';
    const d = new Date(isoTimestamp);
    if (Number.isNaN(d.getTime())) {
      const m = String(isoTimestamp).match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? `${m[3]}/${m[2]}/${m[1]}` : '--/--/----';
    }
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function formatCompactAge(faixaEtaria) {
    if (!faixaEtaria) return '—';
    const match = String(faixaEtaria).match(/^(\d+)\s+a\s+(\d+)/i);
    if (match) return `${match[1]}-${match[2]}`;
    return faixaEtaria;
  }

  function formatPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return raw || '—';
  }

  function normalizeStatus(status) {
    const clean = String(status || '').trim().toLowerCase();
    return VALID_STATUSES.has(clean) ? clean : 'novo';
  }

  function getSafePublicUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {
      return '';
    }
    return '';
  }

  function buildWhatsAppUrl(curriculo) {
    const digits = String(curriculo.telefone || '').replace(/\D/g, '');
    const waNumber = digits.startsWith('55') ? digits : `55${digits}`;
    const msg =
      `Olá, ${curriculo.nome}! Aqui é da equipe THE BOSS Burger. ` +
      `Recebemos seu currículo para ${curriculo.cargo} e gostaríamos de conversar com você.`;
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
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

  // =========================================================================
  // Carregamento e Sincronização com Supabase (/api/painel/curriculos)
  // =========================================================================

  function getStoreKey(page, q) {
    return `curriculos:list:p${page}:q=${q}`;
  }

  async function fetchCurriculosPage(page, q) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE)
    });
    if (q) params.set('q', q);

    const res = await fetch(`/api/painel/curriculos?${params.toString()}`);
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Não foi possível carregar os currículos.');
    }
    return payload;
  }

  function applyPayload(payload) {
    state.curriculos = Array.isArray(payload.items) ? payload.items : [];
    if (payload.pagination) {
      state.pagination = payload.pagination;
      currentPage = payload.pagination.page || currentPage;
    }
    renderTable();
  }

  function loadCurriculos() {
    const q = searchTerm.trim();
    const key = getStoreKey(currentPage, q);

    if (unsubscribeStore) {
      unsubscribeStore();
      unsubscribeStore = null;
    }

    if (window.BossStore) {
      if (!window.BossStore.getCached(key)) {
        renderTable();
        paginationInfo.textContent = 'Carregando currículos...';
      }

      unsubscribeStore = window.BossStore.subscribe(
        key,
        () => fetchCurriculosPage(currentPage, q),
        applyPayload,
        {
          staleTimeMs: 30000,
          onError: (err) => {
            state.curriculos = [];
            state.pagination = { page: currentPage, limit: PAGE_SIZE, total: 0, totalPages: 1 };
            renderTable();
            paginationInfo.textContent = err.message || 'Erro ao sincronizar currículos com o Supabase.';
          }
        }
      );
      return;
    }

    paginationInfo.textContent = 'Carregando currículos...';
    fetchCurriculosPage(currentPage, q)
      .then(applyPayload)
      .catch((err) => {
        state.curriculos = [];
        state.pagination = { page: currentPage, limit: PAGE_SIZE, total: 0, totalPages: 1 };
        renderTable();
        paginationInfo.textContent = err.message || 'Erro ao sincronizar currículos com o Supabase.';
      });
  }

  // =========================================================================
  // Renderização da Tabela (20 linhas fixas) e Paginação
  // =========================================================================

  function updateTotalBadge(total) {
    const label = total === 1 ? 'registro' : 'registros';
    totalBadgeEl.textContent = `Total: ${total} ${label}`;
  }

  function renderTable() {
    const total = Number(state.pagination.total) || state.curriculos.length;
    const totalPages = Math.max(1, Number(state.pagination.totalPages) || 1);
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const pageItems = state.curriculos.slice(0, PAGE_SIZE);

    updateTotalBadge(total);

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < PAGE_SIZE; i++) {
      const item = pageItems[i];
      if (!item) {
        fragment.appendChild(createEmptyRow());
        continue;
      }
      fragment.appendChild(createCurriculoRow(item, startIndex + i + 1));
    }

    tableBody.replaceChildren(fragment);
    renderPagination(total, totalPages, startIndex, pageItems.length);
  }

  function createEmptyRow() {
    const tr = document.createElement('tr');
    tr.className = 'is-empty-row';
    tr.setAttribute('aria-hidden', 'true');

    for (let col = 0; col < TOTAL_COLS; col++) {
      const td = document.createElement('td');
      td.textContent = col === 0 ? '—' : '';
      tr.appendChild(td);
    }
    return tr;
  }

  function createCurriculoRow(curriculo, rowNum) {
    const tr = document.createElement('tr');
    const status = normalizeStatus(curriculo.status);

    // 1. #
    const tdIndex = document.createElement('td');
    tdIndex.className = 'col-index tabular';
    tdIndex.textContent = String(rowNum);

    // 2. Data
    const tdDate = document.createElement('td');
    tdDate.className = 'tabular';
    tdDate.textContent = formatDisplayDate(curriculo.created_at);

    // 3. Nome (+ Sexo e Idade sutis abaixo)
    const tdName = document.createElement('td');
    const subParts = [
      curriculo.sexo ? String(curriculo.sexo).trim() : '',
      curriculo.faixa_etaria ? formatCompactAge(curriculo.faixa_etaria) : ''
    ].filter((part) => part && part !== '—');

    if (subParts.length > 0) {
      tdName.className = 'col-client has-sub';
      const nameMain = document.createElement('span');
      nameMain.className = 'client-name-main';
      nameMain.textContent = curriculo.nome || '—';

      const subMeta = document.createElement('span');
      subMeta.className = 'client-sub-meta tabular';
      subMeta.textContent = subParts.join(' • ');

      tdName.title = `${curriculo.nome || ''} (${subParts.join(' • ')})`;
      tdName.append(nameMain, subMeta);
    } else {
      tdName.className = 'col-client';
      tdName.title = curriculo.nome || '';
      tdName.textContent = curriculo.nome || '—';
    }

    // 4. Função
    const tdCargo = document.createElement('td');
    tdCargo.title = curriculo.cargo || '';
    tdCargo.textContent = curriculo.cargo || '—';

    // 5. Contato + WhatsApp
    const tdContact = document.createElement('td');
    tdContact.className = 'col-contact tabular';
    const contactWrap = document.createElement('div');
    contactWrap.className = 'contact-cell';

    const phoneText = document.createElement('span');
    phoneText.textContent = formatPhone(curriculo.telefone);
    contactWrap.appendChild(phoneText);

    const phoneDigits = String(curriculo.telefone || '').replace(/\D/g, '');
    if (phoneDigits.length >= 10) {
      const waLink = document.createElement('a');
      waLink.className = 'btn-wa-inline';
      waLink.href = buildWhatsAppUrl(curriculo);
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.title = `Abrir WhatsApp de ${curriculo.nome}`;
      waLink.setAttribute('aria-label', `Abrir WhatsApp de ${curriculo.nome}`);
      waLink.appendChild(
        createSvgIcon([
          {
            tag: 'path',
            attrs: {
              d: 'M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-1.984 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3-1.297-4.953-4.328-5.109-4.531-.156-.203-1.219-1.625-1.219-3.094s.766-2.188 1.047-2.484c.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.453.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.703.813 2 .953.297.141.484.219.563.344.078.125.078.719-.172 1.422z'
            }
          }
        ])
      );
      contactWrap.appendChild(waLink);
    }

    tdContact.appendChild(contactWrap);

    // 6. Cidade
    const tdCity = document.createElement('td');
    tdCity.textContent = curriculo.cidade || '—';

    // 9. Bairro
    const tdBairro = document.createElement('td');
    tdBairro.textContent = curriculo.bairro || '—';

    // 10. Obs (Mensagem do candidato)
    const tdObs = document.createElement('td');
    const hasObs = Boolean(curriculo.mensagem && curriculo.mensagem.trim());
    const obsBtn = document.createElement('button');
    obsBtn.type = 'button';
    obsBtn.className = `table-icon-btn${hasObs ? ' has-obs' : ''}`;
    obsBtn.title = hasObs ? 'Ver mensagem do candidato' : 'Sem mensagem';
    obsBtn.setAttribute(
      'aria-label',
      hasObs ? `Ver mensagem de ${curriculo.nome}` : `Sem mensagem para ${curriculo.nome}`
    );
    obsBtn.appendChild(
      createSvgIcon([
        { tag: 'path', attrs: { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' } },
        { tag: 'polyline', attrs: { points: '14 2 14 8 20 8' } }
      ])
    );
    obsBtn.addEventListener('click', () => openObsModal(curriculo));
    tdObs.appendChild(obsBtn);

    // 11. Status (novo, apto, descartado)
    const tdStatus = document.createElement('td');
    const statusSelect = document.createElement('select');
    statusSelect.className = `status-select is-table-pill is-${status}`;
    statusSelect.setAttribute('aria-label', `Status do currículo de ${curriculo.nome}`);
    STATUS_OPTIONS.forEach((opt) => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      if (opt.value === status) option.selected = true;
      statusSelect.appendChild(option);
    });
    statusSelect.addEventListener('change', (e) => handleStatusChange(curriculo, e.target));
    tdStatus.appendChild(statusSelect);

    // 12. Ações (Ver link público + Excluir)
    const tdActions = document.createElement('td');
    const actionsGroup = document.createElement('div');
    actionsGroup.className = 'table-actions-group';

    const publicUrl = getSafePublicUrl(curriculo.arquivo_url);
    const eyeIcon = createSvgIcon([
      { tag: 'path', attrs: { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' } },
      { tag: 'circle', attrs: { cx: '12', cy: '12', r: '3' } }
    ]);

    if (publicUrl) {
      const viewLink = document.createElement('a');
      viewLink.className = 'table-icon-btn';
      viewLink.href = publicUrl;
      viewLink.target = '_blank';
      viewLink.rel = 'noopener noreferrer';
      viewLink.title = 'Abrir link público do currículo';
      viewLink.setAttribute('aria-label', `Abrir currículo público de ${curriculo.nome}`);
      viewLink.appendChild(eyeIcon);
      actionsGroup.appendChild(viewLink);
    } else {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'table-icon-btn';
      viewBtn.disabled = true;
      viewBtn.title = 'Currículo sem arquivo público anexado';
      viewBtn.setAttribute('aria-label', `Currículo de ${curriculo.nome} sem arquivo anexado`);
      viewBtn.appendChild(eyeIcon);
      actionsGroup.appendChild(viewBtn);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'table-icon-btn is-danger';
    deleteBtn.title = 'Excluir currículo';
    deleteBtn.setAttribute('aria-label', `Excluir currículo de ${curriculo.nome}`);
    deleteBtn.appendChild(
      createSvgIcon([
        { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
        { tag: 'path', attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' } },
        { tag: 'path', attrs: { d: 'M10 11v6' } },
        { tag: 'path', attrs: { d: 'M14 11v6' } },
        { tag: 'path', attrs: { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' } }
      ])
    );
    deleteBtn.addEventListener('click', () => handleDeleteCurriculo(curriculo));

    actionsGroup.appendChild(deleteBtn);
    tdActions.appendChild(actionsGroup);

    tr.append(
      tdIndex,
      tdDate,
      tdName,
      tdCargo,
      tdContact,
      tdCity,
      tdBairro,
      tdObs,
      tdStatus,
      tdActions
    );
    return tr;
  }

  function renderPagination(total, totalPages, startIndex, visibleCount) {
    if (total === 0) {
      paginationInfo.textContent = 'Mostrando 0 de 0 registros';
    } else {
      const from = startIndex + 1;
      const to = startIndex + visibleCount;
      paginationInfo.textContent = `Mostrando ${from}–${to} de ${total} registros`;
    }

    const fragment = document.createDocumentFragment();

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pagination-btn';
    prevBtn.textContent = '<';
    prevBtn.disabled = currentPage <= 1;
    prevBtn.setAttribute('aria-label', 'Página anterior');
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage -= 1;
        loadCurriculos();
      }
    });
    fragment.appendChild(prevBtn);

    for (let page = 1; page <= totalPages; page++) {
      const pageBtn = document.createElement('button');
      pageBtn.type = 'button';
      pageBtn.className = `pagination-btn tabular${page === currentPage ? ' is-active' : ''}`;
      pageBtn.textContent = String(page);
      pageBtn.setAttribute('aria-label', `Página ${page}`);
      if (page === currentPage) pageBtn.setAttribute('aria-current', 'page');
      pageBtn.addEventListener('click', () => {
        if (currentPage !== page) {
          currentPage = page;
          loadCurriculos();
        }
      });
      fragment.appendChild(pageBtn);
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
        loadCurriculos();
      }
    });
    fragment.appendChild(nextBtn);

    paginationControls.replaceChildren(fragment);
  }

  // =========================================================================
  // Mutações (Status e Exclusão) + Modal de Observação
  // =========================================================================

  async function patchStatus(id, nextStatus) {
    const res = await fetch('/api/painel/curriculos', {
      method: 'PATCH',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: nextStatus })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Falha ao atualizar status.');
    }
    return payload;
  }

  async function handleStatusChange(curriculo, selectEl) {
    const nextStatus = normalizeStatus(selectEl.value);
    const prevStatus = normalizeStatus(curriculo.status);
    if (nextStatus === prevStatus) return;

    selectEl.className = `status-select is-table-pill is-${nextStatus}`;
    curriculo.status = nextStatus;

    try {
      if (window.BossStore) {
        await window.BossStore.mutate('curriculos:list:', {
          applyLocal: (cached) => {
            if (!cached || !Array.isArray(cached.items)) return cached;
            const target = cached.items.find((c) => c.id === curriculo.id);
            if (target) target.status = nextStatus;
            return cached;
          },
          requestFn: () => patchStatus(curriculo.id, nextStatus),
          onError: (err) => {
            curriculo.status = prevStatus;
            selectEl.value = prevStatus;
            selectEl.className = `status-select is-table-pill is-${prevStatus}`;
            window.BossConfirm.ask({
              title: 'Erro ao atualizar status',
              message: err.message || 'Não foi possível salvar o status no Supabase.',
              confirmLabel: 'OK',
              cancelLabel: 'Fechar'
            });
          }
        });
      } else {
        await patchStatus(curriculo.id, nextStatus);
      }

      if (window.BossToast) {
        window.BossToast.success('Status do currículo atualizado.');
      }
    } catch {
      curriculo.status = prevStatus;
      selectEl.value = prevStatus;
      selectEl.className = `status-select is-table-pill is-${prevStatus}`;
    }
  }

  function openObsModal(curriculo) {
    viewingCurriculoId = curriculo.id;
    obsModalTitle.textContent = `Mensagem — ${curriculo.nome}`;
    obsModalContent.textContent = curriculo.mensagem && curriculo.mensagem.trim()
      ? curriculo.mensagem
      : 'Nenhuma mensagem registrada pelo candidato.';

    const publicUrl = getSafePublicUrl(curriculo.arquivo_url);
    btnObsViewDetails.classList.toggle('is-hidden', !publicUrl);

    obsModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    btnObsOk.focus();
  }

  function closeObsModal() {
    obsModalBackdrop.classList.remove('is-open');
    viewingCurriculoId = null;
    syncGlobalModalLock();
  }

  async function handleDeleteCurriculo(curriculo) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir currículo',
      message: `Deseja excluir o currículo de ${curriculo.nome} (${curriculo.cargo})?`,
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    try {
      const res = await fetch('/api/painel/curriculos', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: curriculo.id })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || 'Erro ao excluir currículo.');
      }

      if (window.BossToast) {
        window.BossToast.success('Currículo excluído com sucesso.');
      }
      if (window.BossStore) {
        window.BossStore.invalidatePrefix('curriculos:list:');
      }
      loadCurriculos();
    } catch (err) {
      window.BossConfirm.ask({
        title: 'Erro ao excluir',
        message: err.message || 'Não foi possível excluir o currículo no Supabase.',
        confirmLabel: 'OK',
        cancelLabel: 'Fechar'
      });
    }
  }

  // =========================================================================
  // Eventos
  // =========================================================================

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    currentPage = 1;
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      loadCurriculos();
    }, 220);
  });

  btnCloseObsModal.addEventListener('click', closeObsModal);
  btnObsOk.addEventListener('click', closeObsModal);
  btnObsViewDetails.addEventListener('click', () => {
    const target = state.curriculos.find((c) => c.id === viewingCurriculoId);
    const publicUrl = target ? getSafePublicUrl(target.arquivo_url) : '';
    closeObsModal();
    if (publicUrl) {
      window.open(publicUrl, '_blank', 'noopener,noreferrer');
    }
  });
  obsModalBackdrop.addEventListener('click', (e) => {
    if (e.target === obsModalBackdrop) closeObsModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && obsModalBackdrop.classList.contains('is-open')) {
      closeObsModal();
    }
  });

  // Inicialização
  loadCurriculos();
})();
