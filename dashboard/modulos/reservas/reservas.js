'use strict';

(function () {
  const PAGE_SIZE = 20;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STATUS_OPTIONS = [
    { value: 'pendente', label: 'Pendente' },
    { value: 'confirmado', label: 'Confirmado' },
    { value: 'finalizado', label: 'Finalizado' },
    { value: 'cancelado', label: 'Cancelado' }
  ];

  const today = new Date();
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  let activeFilter = 'all';
  let searchTerm = '';
  let currentPage = 1;
  let editingReservaId = null;
  let viewingObsReservaId = null;
  let unsubscribeStore = null;
  let searchDebounceTimer = null;

  const state = {
    reservas: [],
    pagination: { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 },
    counts: { all: 0, pendente: 0, confirmado: 0, cancelado: 0, finalizado: 0 }
  };

  // DOM
  const filterTabs = document.querySelectorAll('.filter-tab');
  const countAllEl = document.getElementById('countAll');
  const countPendenteEl = document.getElementById('countPendente');
  const countConfirmadoEl = document.getElementById('countConfirmado');
  const countCanceladoEl = document.getElementById('countCancelado');
  const countFinalizadoEl = document.getElementById('countFinalizado');

  const searchInput = document.getElementById('reservaSearchInput');
  const btnOpenNewReserva = document.getElementById('btnOpenNewReserva');

  const tableBody = document.getElementById('reservasTableBody');
  const paginationInfo = document.getElementById('paginationInfo');
  const paginationControls = document.getElementById('paginationControls');

  // Modal Reserva
  const reservaModalBackdrop = document.getElementById('reservaModalBackdrop');
  const reservaModalTitle = document.getElementById('reservaModalTitle');
  const btnCloseReservaModal = document.getElementById('btnCloseReservaModal');
  const btnCancelReservaModal = document.getElementById('btnCancelReservaModal');
  const reservaForm = document.getElementById('reservaForm');
  const resNomeInput = document.getElementById('resNome');
  const resContatoInput = document.getElementById('resContato');
  const resTipoSelect = document.getElementById('resTipo');
  const resAniversarioFields = document.getElementById('resAniversarioFields');
  const resSexoSelect = document.getElementById('resSexo');
  const resPerfilSelect = document.getElementById('resPerfil');
  const resDataInput = document.getElementById('resData');
  const resHoraInput = document.getElementById('resHora');
  const resPessoasInput = document.getElementById('resPessoas');
  const resDateTimeGrid = document.getElementById('resDateTimeGrid');
  const resStatusField = document.getElementById('resStatusField');
  const resStatusSelect = document.getElementById('resStatus');
  const resObsInput = document.getElementById('resObs');
  const reservaFormMsg = document.getElementById('reservaFormMsg');

  // Modal Observação
  const obsModalBackdrop = document.getElementById('obsModalBackdrop');
  const obsModalTitle = document.getElementById('obsModalTitle');
  const obsModalContent = document.getElementById('obsModalContent');
  const btnCloseObsModal = document.getElementById('btnCloseObsModal');
  const btnObsOk = document.getElementById('btnObsOk');
  const btnObsEditReserva = document.getElementById('btnObsEditReserva');

  // =========================================================================
  // Utilitários
  // =========================================================================

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateKey(year, month, day) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}`;
  }

  function formatDisplayDate(dateKey) {
    if (!dateKey || !dateKey.includes('-')) return '--/--/----';
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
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

  function generateUniqueCode() {
    const existing = new Set(state.reservas.map((r) => r.codigo));
    for (let attempt = 0; attempt < 50; attempt++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!existing.has(code)) return code;
    }
    return String(Date.now()).slice(-4);
  }

  function formatShortDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return formatDisplayDate(isoDate);
    const [, month, day] = isoDate.split('-');
    return `${day}/${month}`;
  }

  function formatShortTime(hora) {
    const clean = String(hora || '').trim();
    const match = clean.match(/^(\d{2}):(\d{2})$/);
    if (!match) return clean;
    return match[2] === '00' ? `${match[1]}h` : `${match[1]}h${match[2]}`;
  }

  function buildConfirmUrl(reserva) {
    return `${window.location.origin}/reserva/${reserva.codigo}`;
  }

  function buildConfirmMessage(reserva) {
    const primeiroNome = String(reserva.nome || '').trim().split(/\s+/)[0] || 'Cliente';
    const nomeCompleto = String(reserva.nome || '').trim() || primeiroNome;
    const shortDate = formatShortDate(reserva.data);
    const shortTime = formatShortTime(reserva.hora);
    const qtd = Number(reserva.pessoas) || 1;
    const obsText = String(reserva.observacoes || '').trim();
    const obsBlock = obsText ? `*Obs:*\n* ${obsText}\n` : '';
    const confirmUrl = buildConfirmUrl(reserva);
    return (
      `Oi, *${primeiroNome}!* Tudo bem? 😊\n` +
      `Passando pra confirmar sua reserva:\n\n` +
      `*Nome:* ${nomeCompleto}\n` +
      `*Data:/H:* ${shortDate} às ${shortTime}\n` +
      `*Tipo:* ${reserva.tipo || 'Reserva'}\n` +
      `*Qtd:* ${qtd} ${qtd === 1 ? 'pessoa' : 'pessoas'}\n` +
      obsBlock +
      `-----------------------------------\n` +
      `Clique no link abaixo para confirmar\n` +
      `${confirmUrl}`
    );
  }

  function buildWhatsAppUrl(reserva) {
    const digits = String(reserva.telefone || '').replace(/\D/g, '');
    const waNumber = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(buildConfirmMessage(reserva))}`;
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

  // Drawer Histórico
  const btnOpenHistoryDrawer = document.getElementById('btnOpenHistoryDrawer');
  const historyDrawerBackdrop = document.getElementById('historyDrawerBackdrop');
  const btnCloseHistoryDrawer = document.getElementById('btnCloseHistoryDrawer');
  const historySearchInput = document.getElementById('historySearchInput');
  const historyList = document.getElementById('historyList');
  let historySearchTerm = '';
  let historicoItems = [];

  function syncGlobalModalLock() {
    const anyOpen = Boolean(document.querySelector('.modal-backdrop.is-open, .drawer-backdrop.is-open'));
    document.documentElement.classList.toggle('has-modal-open', anyOpen);
    document.body.classList.toggle('has-modal-open', anyOpen);
    const shell = document.querySelector('.painel-shell');
    if (shell) {
      if (anyOpen) shell.setAttribute('inert', '');
      else shell.removeAttribute('inert');
    }
  }

  // =========================================================================
  // Paginação Fixa de 20 Linhas e Contadores do Banco
  // =========================================================================

  function updateStatusCounts() {
    const counts = state.counts || {};
    countAllEl.textContent = String(counts.all || 0);
    countPendenteEl.textContent = String(counts.pendente || 0);
    countConfirmadoEl.textContent = String(counts.confirmado || 0);
    countCanceladoEl.textContent = String(counts.cancelado || 0);
    countFinalizadoEl.textContent = String(counts.finalizado || 0);
  }

  function renderTable() {
    updateStatusCounts();

    const pageItems = state.reservas;
    const total = state.pagination.total || 0;
    const totalPages = Math.max(1, state.pagination.totalPages || Math.ceil(total / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < PAGE_SIZE; i++) {
      const item = pageItems[i];
      if (!item) {
        fragment.appendChild(createEmptyRow());
        continue;
      }
      fragment.appendChild(createReservaRow(item, startIndex + i + 1));
    }

    tableBody.replaceChildren(fragment);
    renderPagination(total, totalPages, startIndex, pageItems.length);
  }

  function createEmptyRow() {
    const tr = document.createElement('tr');
    tr.className = 'is-empty-row';
    tr.setAttribute('aria-hidden', 'true');

    for (let col = 0; col < 11; col++) {
      const td = document.createElement('td');
      td.textContent = col === 0 ? '—' : '';
      tr.appendChild(td);
    }
    return tr;
  }

  function createReservaRow(reserva, rowNum) {
    const tr = document.createElement('tr');

    // 1. #
    const tdIndex = document.createElement('td');
    tdIndex.className = 'col-index tabular';
    tdIndex.textContent = String(rowNum);

    // 2. Código
    const tdCode = document.createElement('td');
    tdCode.className = 'col-code tabular';
    const codeMain = document.createElement('span');
    codeMain.className = 'code-main';
    codeMain.textContent = reserva.codigo;
    tdCode.appendChild(codeMain);

    if (reserva.criadoEm) {
      tdCode.classList.add('has-sub');
      const codeSub = document.createElement('span');
      codeSub.className = 'code-sub-meta';
      const d = new Date(reserva.criadoEm);
      codeSub.textContent = !Number.isNaN(d.getTime())
        ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} • ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
        : '';
      if (codeSub.textContent) {
        tdCode.appendChild(codeSub);
      }
    }

    // 3. Data/Hora
    const tdDate = document.createElement('td');
    tdDate.className = 'tabular';
    tdDate.textContent = `${formatDisplayDate(reserva.data)} - ${reserva.hora}`;

    // 4. Cliente
    const tdClient = document.createElement('td');
    tdClient.className = 'col-client';
    tdClient.title = reserva.nome;

    const nameMain = document.createElement('span');
    nameMain.className = 'client-name-main';
    nameMain.textContent = reserva.nome;
    tdClient.appendChild(nameMain);

    if (reserva.tipo === 'Aniversário' && (reserva.sexo || reserva.perfil)) {
      tdClient.classList.add('has-sub');
      const subParts = [reserva.sexo, reserva.perfil].filter(Boolean);
      const subMeta = document.createElement('span');
      subMeta.className = 'client-sub-meta';
      subMeta.textContent = subParts.join(' • ');
      tdClient.appendChild(subMeta);
    }

    // 5. Qtd
    const tdQty = document.createElement('td');
    tdQty.className = 'col-qty tabular';
    tdQty.textContent = String(reserva.pessoas);

    // 6. Contato (link direto para WhatsApp)
    const tdContact = document.createElement('td');
    tdContact.className = 'col-contact tabular';
    const phoneDigits = String(reserva.telefone || '').replace(/\D/g, '');
    if (phoneDigits) {
      const waNumber = phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`;
      const primeiroNome = String(reserva.nome || '').trim().split(/\s+/)[0] || 'Cliente';
      const greetingText = `Olá ${primeiroNome}, tudo bem?`;
      const phoneLink = document.createElement('a');
      phoneLink.className = 'table-phone-link';
      phoneLink.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(greetingText)}`;
      phoneLink.target = '_blank';
      phoneLink.rel = 'noopener noreferrer';
      phoneLink.title = `Abrir WhatsApp com ${primeiroNome}`;
      phoneLink.textContent = formatPhone(reserva.telefone);
      tdContact.appendChild(phoneLink);
    } else {
      tdContact.textContent = '-';
    }

    // 7. Tipo
    const tdType = document.createElement('td');
    const typeSpan = document.createElement('span');
    typeSpan.className = 'table-type-label';
    typeSpan.textContent = reserva.tipo || 'Outro';
    tdType.appendChild(typeSpan);

    // 8. Status (Select estilizado)
    const tdStatus = document.createElement('td');
    const statusSelect = document.createElement('select');
    statusSelect.className = `status-select is-table-pill is-${reserva.status}`;
    statusSelect.setAttribute('aria-label', `Alterar status de ${reserva.nome}`);

    STATUS_OPTIONS.forEach((opt) => {
      const optionEl = document.createElement('option');
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      if (opt.value === reserva.status) optionEl.selected = true;
      statusSelect.appendChild(optionEl);
    });

    statusSelect.addEventListener('change', async () => {
      const previousStatus = reserva.status;
      const nextStatus = statusSelect.value;
      if (previousStatus === nextStatus) return;

      try {
        await window.BossStore.mutate('reservas:list:', {
          applyLocal: (cached) => {
            if (!cached || !Array.isArray(cached.items)) return cached;
            const target = cached.items.find((r) => r.id === reserva.id);
            if (target) target.status = nextStatus;
            if (cached.counts) {
              if (cached.counts[previousStatus] > 0) cached.counts[previousStatus] -= 1;
              cached.counts[nextStatus] = (cached.counts[nextStatus] || 0) + 1;
            }
            return cached;
          },
          requestFn: async () => {
            const res = await fetch('/api/painel/reservas', {
              method: 'PATCH',
              keepalive: true,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: reserva.id, status: nextStatus })
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok || !payload.success) {
              throw new Error(payload.message || 'Falha ao atualizar status.');
            }
            return payload;
          },
          reconcile: (cached, payload) => {
            if (!cached || !Array.isArray(cached.items) || !payload.reserva) return cached;
            const idx = cached.items.findIndex((r) => r.id === reserva.id);
            if (idx !== -1) cached.items[idx] = payload.reserva;
            return cached;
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
        if (window.BossToast) window.BossToast.success('Status da reserva atualizado.');
      } catch {
        // Rollback e erro já tratados por BossStore.mutate
      }
    });
    tdStatus.appendChild(statusSelect);

    // 9. Observação
    const tdObs = document.createElement('td');
    const hasObs = Boolean(reserva.observacoes && reserva.observacoes.trim());
    const obsBtn = document.createElement('button');
    obsBtn.type = 'button';
    obsBtn.className = `table-icon-btn${hasObs ? ' has-obs' : ''}`;
    obsBtn.title = hasObs ? 'Ver observação' : 'Sem observação';
    obsBtn.setAttribute('aria-label', hasObs ? `Ver observação de ${reserva.nome}` : `Sem observação para ${reserva.nome}`);
    obsBtn.appendChild(
      createSvgIcon([
        { tag: 'path', attrs: { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' } },
        { tag: 'polyline', attrs: { points: '14 2 14 8 20 8' } }
      ])
    );
    obsBtn.addEventListener('click', () => openObsModal(reserva));
    tdObs.appendChild(obsBtn);

    // 10. Notif. (WhatsApp Enviar)
    const tdNotif = document.createElement('td');
    const notifBtn = document.createElement('button');
    notifBtn.type = 'button';
    notifBtn.className = 'btn-wa-table';
    notifBtn.title = `Enviar confirmação para ${reserva.nome}`;
    notifBtn.setAttribute('aria-label', `Enviar confirmação para ${reserva.nome} no WhatsApp`);
    const notifIcon = createSvgIcon(
      [{
        tag: 'path',
        attrs: {
          d: 'M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-1.984 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3-1.297-4.953-4.328-5.109-4.531-.156-.203-1.219-1.625-1.219-3.094s.766-2.188 1.047-2.484c.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.453.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.703.813 2 .953.297.141.484.219.563.344.078.125.078.719-.172 1.422z'
        }
      }],
      '0 0 24 24'
    );
    notifIcon.classList.add('is-wa-icon');
    const notifLabel = document.createElement('span');
    notifLabel.textContent = 'Enviar';
    notifBtn.append(notifIcon, notifLabel);
    notifBtn.addEventListener('click', () => openNotifModal(reserva));
    tdNotif.appendChild(notifBtn);

    // 11. Ações (Editar + Excluir)
    const tdActions = document.createElement('td');
    const actionsGroup = document.createElement('div');
    actionsGroup.className = 'table-actions-group';

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'table-icon-btn';
    printBtn.title = 'Imprimir comprovante';
    printBtn.setAttribute('aria-label', `Imprimir comprovante da reserva de ${reserva.nome}`);
    printBtn.appendChild(
      createSvgIcon([
        { tag: 'polyline', attrs: { points: '6 9 6 2 18 2 18 9' } },
        { tag: 'path', attrs: { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' } },
        { tag: 'rect', attrs: { x: '6', y: '14', width: '12', height: '8' } }
      ])
    );
    printBtn.addEventListener('click', () => handlePrintReserva(reserva));

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'table-icon-btn';
    editBtn.title = 'Editar reserva';
    editBtn.setAttribute('aria-label', `Editar reserva de ${reserva.nome}`);
    editBtn.appendChild(
      createSvgIcon([
        { tag: 'path', attrs: { d: 'M12 20h9' } },
        { tag: 'path', attrs: { d: 'M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z' } }
      ])
    );
    editBtn.addEventListener('click', () => openEditReservaModal(reserva));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'table-icon-btn is-danger';
    deleteBtn.title = 'Excluir reserva';
    deleteBtn.setAttribute('aria-label', `Excluir reserva de ${reserva.nome}`);
    deleteBtn.appendChild(
      createSvgIcon([
        { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
        { tag: 'path', attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' } },
        { tag: 'path', attrs: { d: 'M10 11v6' } },
        { tag: 'path', attrs: { d: 'M14 11v6' } },
        { tag: 'path', attrs: { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' } }
      ])
    );
    deleteBtn.addEventListener('click', () => handleDeleteReserva(reserva));

    actionsGroup.append(printBtn, editBtn, deleteBtn);
    tdActions.appendChild(actionsGroup);

    tr.append(
      tdIndex,
      tdCode,
      tdDate,
      tdType,
      tdClient,
      tdQty,
      tdContact,
      tdStatus,
      tdObs,
      tdNotif,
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
        loadReservas();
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
          loadReservas();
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
        loadReservas();
      }
    });
    fragment.appendChild(nextBtn);

    paginationControls.replaceChildren(fragment);
  }

  // =========================================================================
  // Modal Nova / Editar Reserva
  // =========================================================================

  function setReservaFormError(msg) {
    if (!msg) {
      reservaFormMsg.textContent = '';
      reservaFormMsg.classList.add('is-hidden');
      return;
    }
    reservaFormMsg.textContent = msg;
    reservaFormMsg.classList.remove('is-hidden');
  }

  function syncAniversarioFields() {
    if (!resAniversarioFields) return;
    resAniversarioFields.classList.toggle('is-hidden', resTipoSelect.value !== 'Aniversário');
  }

  function openNewReservaModal() {
    editingReservaId = null;
    reservaModalTitle.textContent = 'Nova reserva';
    reservaForm.reset();
    resNomeInput.value = '';
    resContatoInput.value = '';
    resDataInput.value = '';
    resHoraInput.value = '';
    resPessoasInput.value = '';
    resTipoSelect.value = '';
    if (resSexoSelect) resSexoSelect.value = '';
    if (resPerfilSelect) resPerfilSelect.value = '';
    resStatusSelect.value = 'pendente';
    resStatusSelect.required = false;
    if (resStatusField) resStatusField.classList.add('is-hidden');
    if (resDateTimeGrid) {
      resDateTimeGrid.classList.remove('form-grid-4');
      resDateTimeGrid.classList.add('form-grid-3');
    }
    resObsInput.value = '';
    syncAniversarioFields();
    setReservaFormError('');
    reservaModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    resNomeInput.focus();
  }

  function openEditReservaModal(reserva) {
    editingReservaId = reserva.id;
    reservaModalTitle.textContent = `Editar reserva #${reserva.codigo}`;
    resNomeInput.value = reserva.nome;
    resContatoInput.value = formatPhone(reserva.telefone);
    resTipoSelect.value = reserva.tipo || 'Evento Privado';
    if (resSexoSelect) resSexoSelect.value = reserva.sexo || 'Feminino';
    if (resPerfilSelect) resPerfilSelect.value = reserva.perfil || 'Adulto';
    resDataInput.value = reserva.data;
    resHoraInput.value = reserva.hora;
    resPessoasInput.value = String(reserva.pessoas);
    resStatusSelect.value = reserva.status;
    resStatusSelect.required = true;
    if (resStatusField) resStatusField.classList.remove('is-hidden');
    if (resDateTimeGrid) {
      resDateTimeGrid.classList.remove('form-grid-3');
      resDateTimeGrid.classList.add('form-grid-4');
    }
    resObsInput.value = reserva.observacoes || '';
    syncAniversarioFields();
    setReservaFormError('');
    reservaModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    resNomeInput.focus();
  }

  function closeReservaModal() {
    reservaModalBackdrop.classList.remove('is-open');
    editingReservaId = null;
    setReservaFormError('');
    syncGlobalModalLock();
  }

  async function handleSaveReserva(event) {
    event.preventDefault();
    setReservaFormError('');

    const nome = resNomeInput.value.trim();
    const digits = resContatoInput.value.replace(/\D/g, '');
    const tipo = resTipoSelect.value;
    const sexo = tipo === 'Aniversário' && resSexoSelect ? resSexoSelect.value : '';
    const perfil = tipo === 'Aniversário' && resPerfilSelect ? resPerfilSelect.value : '';
    const data = resDataInput.value;
    const hora = resHoraInput.value;
    const pessoasRaw = resPessoasInput.value.trim();
    const pessoas = pessoasRaw ? parseInt(pessoasRaw, 10) : 0;
    const status = editingReservaId ? resStatusSelect.value : 'pendente';
    const observacoes = resObsInput.value.trim();

    if (!nome) {
      setReservaFormError('Informe o nome do cliente.');
      resNomeInput.focus();
      return;
    }
    if (digits.length < 10) {
      setReservaFormError('Informe um telefone/WhatsApp válido com DDD.');
      resContatoInput.focus();
      return;
    }
    if (!tipo) {
      setReservaFormError('Selecione o tipo de reserva.');
      resTipoSelect.focus();
      return;
    }
    if (tipo === 'Aniversário' && (!sexo || !perfil)) {
      setReservaFormError('Para aniversário, selecione Sexo e Perfil.');
      if (!sexo && resSexoSelect) resSexoSelect.focus();
      else if (resPerfilSelect) resPerfilSelect.focus();
      return;
    }
    if (!data) {
      setReservaFormError('Informe a data da reserva.');
      resDataInput.focus();
      return;
    }
    if (!hora) {
      setReservaFormError('Informe a hora da reserva.');
      resHoraInput.focus();
      return;
    }
    if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 200) {
      setReservaFormError('Informe a quantidade de pessoas (1 a 200).');
      resPessoasInput.focus();
      return;
    }
    if (!status) {
      setReservaFormError('Selecione o status da reserva.');
      resStatusSelect.focus();
      return;
    }

    const targetEditId = editingReservaId;
    const isEditing = Boolean(targetEditId);
    const tempCodigo = isEditing ? null : generateUniqueCode();
    const tempId = isEditing ? targetEditId : `temp-${Date.now()}`;
    const optimisticRow = {
      id: tempId,
      nome,
      telefone: digits,
      tipo,
      sexo_aniversariante: sexo || null,
      perfil_aniversariante: perfil || null,
      data_reserva: data,
      horario: hora,
      qtd_pessoas: pessoas,
      status,
      observacoes
    };
    if (!isEditing) {
      optimisticRow.codigo = tempCodigo;
    }

    closeReservaModal();
    if (!isEditing) currentPage = 1;

    try {
      await window.BossStore.mutate('reservas:list:', {
        applyLocal: (cached) => {
          if (!cached || !Array.isArray(cached.items)) return cached;
          if (isEditing) {
            const idx = cached.items.findIndex((r) => r.id === targetEditId);
            if (idx !== -1) {
              const prevStatus = cached.items[idx].status;
              cached.items[idx] = { ...cached.items[idx], ...optimisticRow };
              if (cached.counts && prevStatus !== status) {
                if (cached.counts[prevStatus] > 0) cached.counts[prevStatus] -= 1;
                cached.counts[status] = (cached.counts[status] || 0) + 1;
              }
            }
          } else {
            cached.items.unshift(optimisticRow);
            if (cached.items.length > PAGE_SIZE) cached.items.length = PAGE_SIZE;
            if (cached.counts) {
              cached.counts.all = (cached.counts.all || 0) + 1;
              cached.counts[status] = (cached.counts[status] || 0) + 1;
            }
            if (cached.pagination) {
              cached.pagination.total = (cached.pagination.total || 0) + 1;
              cached.pagination.totalPages = Math.max(1, Math.ceil(cached.pagination.total / PAGE_SIZE));
            }
          }
          return cached;
        },
        requestFn: async () => {
          const res = await fetch('/api/painel/reservas', {
            method: isEditing ? 'PATCH' : 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(
              isEditing
                ? {
                    id: targetEditId,
                    nome,
                    telefone: digits,
                    tipo,
                    sexo_aniversariante: sexo || null,
                    perfil_aniversariante: perfil || null,
                    data_reserva: data,
                    horario: hora,
                    qtd_pessoas: pessoas,
                    status,
                    observacoes
                  }
                : {
                    codigo: tempCodigo,
                    nome,
                    telefone: digits,
                    tipo,
                    sexo_aniversariante: sexo || null,
                    perfil_aniversariante: perfil || null,
                    data_reserva: data,
                    horario: hora,
                    qtd_pessoas: pessoas,
                    status,
                    observacoes
                  }
            )
          });
          const payload = await res.json().catch(() => ({}));
          if (!res.ok || !payload.success || !payload.reserva) {
            throw new Error(payload.message || 'Erro ao salvar reserva no banco.');
          }
          return payload;
        },
        reconcile: (cached, payload) => {
          if (!cached || !Array.isArray(cached.items) || !payload.reserva) return cached;
          const idx = cached.items.findIndex((r) => r.id === tempId);
          if (idx !== -1) cached.items[idx] = payload.reserva;
          return cached;
        },
        onError: (err) => {
          window.BossConfirm.ask({
            title: 'Erro ao salvar reserva',
            message: err.message || 'Falha ao salvar reserva no Supabase. As alterações foram revertidas.',
            confirmLabel: 'OK',
            cancelLabel: 'Fechar'
          });
        }
      });
      if (window.BossToast) {
        window.BossToast.success(isEditing ? 'Alterações na reserva salvas.' : 'Reserva cadastrada com sucesso.');
      }
    } catch {
      // Rollback e erro já tratados por BossStore.mutate
    }
  }

  async function handleDeleteReserva(reserva) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir reserva',
      message: `Deseja excluir a reserva #${reserva.codigo} de ${reserva.nome} (${formatDisplayDate(reserva.data)} às ${reserva.hora})?`,
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.BossStore.mutate('reservas:list:', {
        applyLocal: (cached) => {
          if (!cached || !Array.isArray(cached.items)) return cached;
          const beforeLen = cached.items.length;
          cached.items = cached.items.filter((r) => r.id !== reserva.id);
          if (cached.items.length < beforeLen) {
            if (cached.counts) {
              if (cached.counts.all > 0) cached.counts.all -= 1;
              if (cached.counts[reserva.status] > 0) cached.counts[reserva.status] -= 1;
            }
            if (cached.pagination && cached.pagination.total > 0) {
              cached.pagination.total -= 1;
              cached.pagination.totalPages = Math.max(1, Math.ceil(cached.pagination.total / PAGE_SIZE));
            }
          }
          return cached;
        },
        requestFn: async () => {
          const res = await fetch('/api/painel/reservas', {
            method: 'DELETE',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: reserva.id })
          });
          const payload = await res.json().catch(() => ({}));
          if (!res.ok || !payload.success) {
            throw new Error(payload.message || 'Erro ao excluir reserva no banco.');
          }
          return payload;
        },
        onError: (err) => {
          window.BossConfirm.ask({
            title: 'Erro ao excluir',
            message: err.message || 'Não foi possível excluir a reserva no Supabase.',
            confirmLabel: 'OK',
            cancelLabel: 'Fechar'
          });
        }
      });
      if (window.BossToast) window.BossToast.success('Reserva excluída.');
    } catch {
      // Rollback e erro já tratados por BossStore.mutate
    }
  }

  // =========================================================================
  // Modal Observação
  // =========================================================================

  function openObsModal(reserva) {
    viewingObsReservaId = reserva.id;
    obsModalTitle.textContent = `Observação — #${reserva.codigo} (${reserva.nome})`;
    obsModalContent.textContent = reserva.observacoes && reserva.observacoes.trim()
      ? reserva.observacoes
      : 'Nenhuma observação registrada para esta reserva.';
    obsModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
  }

  function closeObsModal() {
    obsModalBackdrop.classList.remove('is-open');
    viewingObsReservaId = null;
    syncGlobalModalLock();
  }

  // =========================================================================
  // Eventos
  // =========================================================================

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.status || 'all';
      currentPage = 1;
      filterTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      loadReservas();
    });
  });

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    currentPage = 1;
    if (searchDebounceTimer) window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = window.setTimeout(() => {
      loadReservas();
    }, 220);
  });

  btnOpenNewReserva.addEventListener('click', openNewReservaModal);
  btnCloseReservaModal.addEventListener('click', closeReservaModal);
  btnCancelReservaModal.addEventListener('click', closeReservaModal);
  reservaForm.addEventListener('submit', handleSaveReserva);
  resContatoInput.addEventListener('input', () => applyPhoneMask(resContatoInput));

  reservaModalBackdrop.addEventListener('click', (e) => {
    if (e.target === reservaModalBackdrop) closeReservaModal();
  });

  btnCloseObsModal.addEventListener('click', closeObsModal);
  btnObsOk.addEventListener('click', closeObsModal);
  btnObsEditReserva.addEventListener('click', () => {
    const id = viewingObsReservaId;
    closeObsModal();
    const target = state.reservas.find((r) => r.id === id);
    if (target) openEditReservaModal(target);
  });
  obsModalBackdrop.addEventListener('click', (e) => {
    if (e.target === obsModalBackdrop) closeObsModal();
  });

  const notifModalBackdrop = document.getElementById('notifModalBackdrop');
  const notifModalTitle = document.getElementById('notifModalTitle');
  const notifConfirmMessage = document.getElementById('notifConfirmMessage');
  const btnCopyNotifMessage = document.getElementById('btnCopyNotifMessage');
  const btnCloseNotifModal = document.getElementById('btnCloseNotifModal');
  const btnNotifClose = document.getElementById('btnNotifClose');
  const btnNotifOpenWa = document.getElementById('btnNotifOpenWa');
  let activeNotifReserva = null;

  function logReservaHistorico(payloadBody) {
    return fetch('/api/painel/reservas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        action: 'log_historico',
        ...payloadBody
      })
    }).catch(() => {});
  }

  function openNotifModal(reserva) {
    if (!notifModalBackdrop) return;
    activeNotifReserva = reserva;
    notifModalTitle.textContent = `Pedir confirmação — #${reserva.codigo}`;
    notifConfirmMessage.value = buildConfirmMessage(reserva);
    btnNotifOpenWa.href = buildWhatsAppUrl(reserva);
    btnCopyNotifMessage.textContent = 'Copiar';
    notifModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
  }

  function closeNotifModal() {
    if (!notifModalBackdrop) return;
    activeNotifReserva = null;
    notifModalBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  async function copyTextWithFeedback(text, button, defaultLabel) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const temp = document.createElement('textarea');
        temp.value = text;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      button.textContent = 'Copiado!';
      setTimeout(() => {
        button.textContent = defaultLabel;
      }, 1800);
    } catch {
      button.textContent = 'Erro ao copiar';
      setTimeout(() => {
        button.textContent = defaultLabel;
      }, 1800);
    }
  }

  if (btnCloseNotifModal) btnCloseNotifModal.addEventListener('click', closeNotifModal);
  if (btnNotifClose) btnNotifClose.addEventListener('click', closeNotifModal);
  if (notifModalBackdrop) {
    notifModalBackdrop.addEventListener('click', (e) => {
      if (e.target === notifModalBackdrop) closeNotifModal();
    });
  }
  if (btnCopyNotifMessage) {
    btnCopyNotifMessage.addEventListener('click', () => {
      copyTextWithFeedback(notifConfirmMessage.value, btnCopyNotifMessage, 'Copiar');
      if (activeNotifReserva) {
        logReservaHistorico({
          reserva_id: activeNotifReserva.id,
          reserva_codigo: activeNotifReserva.codigo,
          acao: 'Mensagem copiada',
          cliente: activeNotifReserva.nome,
          telefone: activeNotifReserva.telefone,
          detalhe: 'Link e texto de confirmação copiados'
        });
      }
    });
  }
  if (btnNotifOpenWa) {
    btnNotifOpenWa.addEventListener('click', () => {
      if (activeNotifReserva) {
        logReservaHistorico({
          reserva_id: activeNotifReserva.id,
          reserva_codigo: activeNotifReserva.codigo,
          acao: 'Enviado WhatsApp',
          cliente: activeNotifReserva.nome,
          telefone: activeNotifReserva.telefone,
          detalhe: `WhatsApp: ${formatPhone(activeNotifReserva.telefone)}`
        });
      }
    });
  }

  const printGreetingTitle = document.getElementById('printGreetingTitle');
  const printGreetingSub = document.getElementById('printGreetingSub');
  const printCodeValue = document.getElementById('printCodeValue');
  const printNome = document.getElementById('printNome');
  const printTipo = document.getElementById('printTipo');
  const printDataHora = document.getElementById('printDataHora');
  const printPessoas = document.getElementById('printPessoas');
  const printStatus = document.getElementById('printStatus');
  const printContato = document.getElementById('printContato');
  const printObs = document.getElementById('printObs');
  const printCtaBox = document.getElementById('printCtaBox');
  const printReceiptDevFooter = document.getElementById('printReceiptDevFooter');

  function formatNowTimestamp() {
    const d = new Date();
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function buildPrintDevFooterText() {
    return `Desenvolvido por leppsconecta.com • Impresso em ${formatNowTimestamp()}`;
  }

  function handlePrintReserva(reserva) {
    if (!reserva) return;
    const statusLabels = {
      pendente: 'Pendente',
      confirmado: 'Confirmado',
      finalizado: 'Finalizado',
      cancelado: 'Cancelado'
    };

    printCodeValue.textContent = `#${reserva.codigo}`;
    printNome.textContent = reserva.nome || '—';
    printTipo.textContent = reserva.tipo === 'Aniversário' && reserva.sexo && reserva.perfil
      ? `${reserva.tipo} (${reserva.sexo} • ${reserva.perfil})`
      : (reserva.tipo || '—');
    printDataHora.textContent = `${formatDisplayDate(reserva.data)} às ${reserva.hora}`;
    printPessoas.textContent = `${reserva.pessoas} ${Number(reserva.pessoas) === 1 ? 'pessoa' : 'pessoas'}`;
    printStatus.textContent = statusLabels[reserva.status] || reserva.status;
    printContato.textContent = formatPhone(reserva.telefone) || '—';
    printObs.textContent = reserva.observacoes && reserva.observacoes.trim()
      ? reserva.observacoes
      : 'Sem observações.';

    if (reserva.status === 'confirmado') {
      printGreetingTitle.textContent = 'Reserva Confirmada!';
      printGreetingSub.textContent = 'Esperamos você na THE BOSS Burger';
      printCtaBox.textContent = 'Apresente este comprovante na chegada. Tolerância de 10 minutos.';
    } else if (reserva.status === 'cancelado') {
      printGreetingTitle.textContent = 'Reserva Cancelada';
      printGreetingSub.textContent = 'Cancelamento registrado no sistema';
      printCtaBox.textContent = 'Caso deseje reagendar, entre em contato pelo WhatsApp (11) 91138-7865.';
    } else {
      printGreetingTitle.textContent = 'Comprovante de Reserva';
      printGreetingSub.textContent = 'Resumo do atendimento agendado';
      printCtaBox.textContent = 'Apresente este comprovante na chegada. Tolerância de 10 minutos.';
    }

    printReceiptDevFooter.textContent = buildPrintDevFooterText();
    document.body.classList.remove('is-printing-list');
    document.body.classList.add('is-printing-receipt');
    window.print();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (notifModalBackdrop && notifModalBackdrop.classList.contains('is-open')) {
      closeNotifModal();
    } else if (obsModalBackdrop.classList.contains('is-open')) {
      closeObsModal();
    } else if (reservaModalBackdrop.classList.contains('is-open')) {
      closeReservaModal();
    }
  });

  if (resTipoSelect) {
    resTipoSelect.addEventListener('change', syncAniversarioFields);
  }

  function mapDbReservaToUi(row) {
    return {
      id: row.id,
      codigo: row.codigo || '',
      data: row.data_reserva || '',
      hora: row.horario || '',
      nome: row.nome || '',
      telefone: String(row.telefone || '').replace(/\D/g, ''),
      tipo: row.tipo || 'Evento Privado',
      sexo: row.sexo_aniversariante || '',
      perfil: row.perfil_aniversariante || '',
      pessoas: Number(row.qtd_pessoas) || 1,
      status: row.status || 'pendente',
      observacoes: row.observacoes || '',
      criadoEm: row.criado_em || ''
    };
  }

  function buildReservasCacheKey() {
    const q = encodeURIComponent(searchTerm.trim());
    return `reservas:list:p=${currentPage}:s=${activeFilter}:q=${q}`;
  }

  function loadReservas() {
    const q = searchTerm.trim();
    const key = buildReservasCacheKey();

    if (typeof unsubscribeStore === 'function') {
      unsubscribeStore();
      unsubscribeStore = null;
    }

    const fetcher = async () => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(PAGE_SIZE),
        status: activeFilter
      });
      if (q) params.set('q', q);

      const res = await fetch(`/api/painel/reservas?${params.toString()}`);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || 'Não foi possível carregar as reservas.');
      }
      return payload;
    };

    if (!window.BossStore || !window.BossStore.getCached(key)) {
      renderTable();
      paginationInfo.textContent = 'Carregando reservas...';
    }

    unsubscribeStore = window.BossStore.subscribe(
      key,
      fetcher,
      (payload) => {
        const rows = Array.isArray(payload.items)
          ? payload.items
          : (Array.isArray(payload.reservas) ? payload.reservas : []);
        state.reservas = rows.map(mapDbReservaToUi);
        if (payload.pagination) state.pagination = payload.pagination;
        if (payload.counts) state.counts = payload.counts;
        renderTable();
      },
      {
        staleTimeMs: 30000,
        onError: (err) => {
          state.reservas = [];
          renderTable();
          paginationInfo.textContent = err.message || 'Erro ao sincronizar reservas com o Supabase.';
        }
      }
    );
  }

  function renderHistoryList() {
    if (!historyList) return;
    const query = historySearchTerm.trim().toLowerCase();
    const filtered = historicoItems.filter((entry) => {
      if (!query) return true;
      return [
        entry.acao,
        entry.reservaCodigo,
        entry.cliente,
        entry.telefone,
        entry.detalhe,
        entry.usuarioNome,
        entry.usuarioEmail
      ].join(' ').toLowerCase().includes(query);
    });

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = historySearchTerm.trim()
        ? 'Nenhum registro encontrado para esta busca.'
        : 'Nenhuma ação registrada ainda.';
      historyList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((entry) => {
      const card = document.createElement('div');
      card.className = 'history-item';

      const top = document.createElement('div');
      top.className = 'history-item-top';

      const titleEl = document.createElement('span');
      titleEl.className = 'history-cupom-name';
      const codePart = entry.reservaCodigo ? `#${entry.reservaCodigo}` : '';
      const labelText = codePart ? `${entry.acao} | ${codePart}` : entry.acao;
      titleEl.textContent = labelText;
      titleEl.title = labelText;

      const dateEl = document.createElement('span');
      dateEl.className = 'history-date tabular';
      dateEl.textContent = entry.criadoEm;

      top.append(titleEl, dateEl);

      const recipientEl = document.createElement('span');
      recipientEl.className = 'history-recipient tabular';
      const localLabel = entry.cliente || 'Reservas';
      const changeLabel = entry.detalhe || (entry.telefone ? formatPhone(entry.telefone) : '');
      recipientEl.textContent = changeLabel ? `${localLabel} | ${changeLabel}` : localLabel;

      const actorEl = document.createElement('span');
      actorEl.className = 'history-actor';
      const actor = entry.usuarioNome || entry.usuarioEmail || 'Sistema';
      actorEl.textContent = `Resp.: ${actor}`;

      card.append(top, recipientEl, actorEl);
      fragment.appendChild(card);
    });

    historyList.replaceChildren(fragment);
  }

  async function loadReservasHistorico() {
    try {
      const res = await fetch('/api/painel/reservas?resource=historico');
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success || !Array.isArray(payload.items)) return;

      historicoItems = payload.items.map((h) => {
        let criadoEm = '--/--/---- • --:--';
        if (h.criado_em) {
          const d = new Date(h.criado_em);
          if (!Number.isNaN(d.getTime())) {
            criadoEm = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} • ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
          }
        }
        return {
          id: h.id,
          reservaCodigo: h.reserva_codigo || '',
          acao: h.acao || 'Atualizado',
          cliente: h.cliente || '',
          telefone: h.telefone || '',
          detalhe: h.detalhe || '',
          usuarioNome: h.usuario_nome || '',
          usuarioEmail: h.usuario_email || '',
          criadoEm
        };
      });
      renderHistoryList();
    } catch {
      // Silencioso
    }
  }

  function openHistoryDrawer() {
    if (!historyDrawerBackdrop) return;
    historySearchTerm = '';
    if (historySearchInput) historySearchInput.value = '';
    renderHistoryList();
    loadReservasHistorico();
    historyDrawerBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    if (historySearchInput) historySearchInput.focus();
  }

  function closeHistoryDrawer() {
    if (!historyDrawerBackdrop) return;
    historyDrawerBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  if (btnOpenHistoryDrawer) btnOpenHistoryDrawer.addEventListener('click', openHistoryDrawer);
  if (btnCloseHistoryDrawer) btnCloseHistoryDrawer.addEventListener('click', closeHistoryDrawer);
  if (historyDrawerBackdrop) {
    historyDrawerBackdrop.addEventListener('click', (e) => {
      if (e.target === historyDrawerBackdrop) closeHistoryDrawer();
    });
  }
  if (historySearchInput) {
    historySearchInput.addEventListener('input', (e) => {
      historySearchTerm = e.target.value;
      renderHistoryList();
    });
  }

  // =========================================================================
  // Bloquear Data (Modal Rápido & Calendário Avançado)
  // =========================================================================
  const btnOpenBlockDateModal = document.getElementById('btnOpenBlockDateModal');
  const blockDateModalBackdrop = document.getElementById('blockDateModalBackdrop');
  const btnCloseBlockDateModal = document.getElementById('btnCloseBlockDateModal');
  const btnCancelBlockSingle = document.getElementById('btnCancelBlockSingle');
  const blockSingleForm = document.getElementById('blockSingleForm');
  const blockSingleDate = document.getElementById('blockSingleDate');
  const blockSingleMotivo = document.getElementById('blockSingleMotivo');
  const blockSingleSuggestions = document.getElementById('blockSingleSuggestions');
  const blockSingleError = document.getElementById('blockSingleError');
  const btnConfirmSingleBlock = document.getElementById('btnConfirmSingleBlock');
  const btnOpenBlockCalendarModal = document.getElementById('btnOpenBlockCalendarModal');

  const blockCalendarModalBackdrop = document.getElementById('blockCalendarModalBackdrop');
  const btnCloseBlockCalendarModal = document.getElementById('btnCloseBlockCalendarModal');
  const btnCancelBlockCalendar = document.getElementById('btnCancelBlockCalendar');
  const btnSelectAllTuesdays = document.getElementById('btnSelectAllTuesdays');
  const btnSelectWholeMonth = document.getElementById('btnSelectWholeMonth');
  const btnClearCalendarSelection = document.getElementById('btnClearCalendarSelection');
  const blockPeriodStart = document.getElementById('blockPeriodStart');
  const blockPeriodEnd = document.getElementById('blockPeriodEnd');
  const btnApplyBlockPeriod = document.getElementById('btnApplyBlockPeriod');
  const btnCalPrevMonth = document.getElementById('btnCalPrevMonth');
  const btnCalNextMonth = document.getElementById('btnCalNextMonth');
  const blockCalMonthLabel = document.getElementById('blockCalMonthLabel');
  const blockCalendarGrid = document.getElementById('blockCalendarGrid');
  const blockMultiMotivo = document.getElementById('blockMultiMotivo');
  const blockMultiSuggestions = document.getElementById('blockMultiSuggestions');
  const blockSelectionSummary = document.getElementById('blockSelectionSummary');
  const blockMultiError = document.getElementById('blockMultiError');
  const btnConfirmMultiBlock = document.getElementById('btnConfirmMultiBlock');
  const blockBlockedList = document.getElementById('blockBlockedList');
  const blockBlockedCount = document.getElementById('blockBlockedCount');

  let blockedDatesMap = new Map();
  let selectedBlockDates = new Set();
  const calNow = new Date();
  let calYear = calNow.getFullYear();
  let calMonth = calNow.getMonth();

  function formatIsoDateLocal(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function wireSuggestionChips(container, inputEl) {
    if (!container || !inputEl) return;
    container.addEventListener('click', (e) => {
      const chip = e.target.closest('.block-chip');
      if (!chip) return;
      const motivo = chip.getAttribute('data-motivo') || '';
      inputEl.value = motivo;
      container.querySelectorAll('.block-chip').forEach((btn) => {
        btn.classList.toggle('is-active', btn === chip);
      });
      inputEl.focus();
    });
  }

  async function loadBlockedDates() {
    try {
      const res = await fetch('/api/painel/reservas?action=bloqueios');
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success || !Array.isArray(payload.items)) return;
      blockedDatesMap = new Map();
      payload.items.forEach((item) => {
        if (item && item.data) {
          blockedDatesMap.set(String(item.data), String(item.motivo || ''));
        }
      });
    } catch {
      // Silencioso
    }
  }

  async function saveBlockedDates(datas, motivo) {
    const res = await fetch('/api/painel/reservas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'bloquear_datas',
        datas,
        motivo
      })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Não foi possível bloquear as datas.');
    }
    datas.forEach((d) => blockedDatesMap.set(d, motivo));
    return payload;
  }

  async function unblockSingleDate(dateStr) {
    const res = await fetch(`/api/painel/reservas?action=bloqueios&data=${encodeURIComponent(dateStr)}`, {
      method: 'DELETE'
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Não foi possível desbloquear a data.');
    }
    blockedDatesMap.delete(dateStr);
  }

  function openBlockDateModal() {
    if (!blockDateModalBackdrop) return;
    if (blockSingleDate) blockSingleDate.value = formatIsoDateLocal(new Date());
    if (blockSingleMotivo) blockSingleMotivo.value = '';
    if (blockSingleError) blockSingleError.textContent = '';
    if (blockSingleSuggestions) {
      blockSingleSuggestions.querySelectorAll('.block-chip').forEach((b) => b.classList.remove('is-active'));
    }
    blockDateModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    if (blockSingleDate) blockSingleDate.focus();
  }

  function closeBlockDateModal() {
    if (!blockDateModalBackdrop) return;
    blockDateModalBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  function updateSelectionSummary() {
    if (blockSelectionSummary) {
      blockSelectionSummary.textContent = `${selectedBlockDates.size} dia(s) selecionado(s)`;
    }
  }

  function renderBlockCalendar() {
    if (!blockCalendarGrid || !blockCalMonthLabel) return;
    const monthNames = [
      'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
      'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
    ];
    blockCalMonthLabel.textContent = `${monthNames[calMonth]} de ${calYear}`;

    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < startWeekday; i += 1) {
      const emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'block-cal-day is-empty';
      emptyBtn.disabled = true;
      fragment.appendChild(emptyBtn);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${calYear}-${pad2(calMonth + 1)}-${pad2(day)}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'block-cal-day tabular';
      btn.textContent = String(day);
      btn.setAttribute('data-date', dateStr);

      const blockedMotivo = blockedDatesMap.get(dateStr);
      if (blockedMotivo !== undefined) {
        btn.classList.add('is-blocked');
        btn.title = blockedMotivo ? `Bloqueado: ${blockedMotivo}` : 'Data bloqueada (clique para desbloquear)';
      }
      if (selectedBlockDates.has(dateStr)) {
        btn.classList.add('is-selected');
      }

      btn.addEventListener('click', async () => {
        if (blockedDatesMap.has(dateStr) && !selectedBlockDates.has(dateStr)) {
          const confirmed = await window.BossConfirm.ask({
            title: 'Desbloquear data',
            message: `Deseja desbloquear o dia ${formatDisplayDate(dateStr)}?`,
            confirmText: 'Desbloquear',
            cancelText: 'Cancelar'
          });
          if (!confirmed) return;
          try {
            await unblockSingleDate(dateStr);
            renderBlockCalendar();
            if (window.BossToast) window.BossToast.success(`Data ${formatDisplayDate(dateStr)} desbloqueada.`);
          } catch (err) {
            if (blockMultiError) blockMultiError.textContent = err.message;
          }
          return;
        }

        if (selectedBlockDates.has(dateStr)) {
          selectedBlockDates.delete(dateStr);
        } else {
          selectedBlockDates.add(dateStr);
        }
        renderBlockCalendar();
        updateSelectionSummary();
      });

      fragment.appendChild(btn);
    }

    blockCalendarGrid.replaceChildren(fragment);
    updateSelectionSummary();
    renderBlockedDatesList();
  }

  function renderBlockedDatesList() {
    if (!blockBlockedList) return;
    const entries = Array.from(blockedDatesMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    if (blockBlockedCount) blockBlockedCount.textContent = String(entries.length);

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhuma data bloqueada.';
      blockBlockedList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    entries.forEach(([dateStr, motivo]) => {
      const item = document.createElement('div');
      item.className = 'block-blocked-item';

      const info = document.createElement('div');
      info.className = 'block-blocked-item-info';

      const dateEl = document.createElement('span');
      dateEl.className = 'block-blocked-item-date tabular';
      dateEl.textContent = formatDisplayDate(dateStr);

      const motivoEl = document.createElement('span');
      motivoEl.className = 'block-blocked-item-motivo';
      motivoEl.textContent = motivo || 'Sem descrição';
      motivoEl.title = motivo || 'Sem descrição';

      info.append(dateEl, motivoEl);

      const unblockBtn = document.createElement('button');
      unblockBtn.type = 'button';
      unblockBtn.className = 'btn-flat block-unblock-btn';
      unblockBtn.textContent = 'Desbloquear';
      unblockBtn.addEventListener('click', async () => {
        const confirmed = await window.BossConfirm.ask({
          title: 'Desbloquear data',
          message: `Deseja desbloquear o dia ${formatDisplayDate(dateStr)}?`,
          confirmText: 'Desbloquear',
          cancelText: 'Cancelar'
        });
        if (!confirmed) return;
        try {
          await unblockSingleDate(dateStr);
          renderBlockCalendar();
          if (window.BossToast) window.BossToast.success(`Data ${formatDisplayDate(dateStr)} desbloqueada.`);
        } catch (err) {
          if (blockMultiError) blockMultiError.textContent = err.message;
        }
      });

      item.append(info, unblockBtn);
      fragment.appendChild(item);
    });

    blockBlockedList.replaceChildren(fragment);
  }

  async function openBlockCalendarModal() {
    closeBlockDateModal();
    if (!blockCalendarModalBackdrop) return;
    selectedBlockDates = new Set();
    if (blockMultiMotivo) blockMultiMotivo.value = blockSingleMotivo ? blockSingleMotivo.value.trim() : '';
    if (blockMultiError) blockMultiError.textContent = '';
    if (blockMultiSuggestions) {
      blockMultiSuggestions.querySelectorAll('.block-chip').forEach((b) => b.classList.remove('is-active'));
    }
    await loadBlockedDates();
    renderBlockCalendar();
    blockCalendarModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
  }

  function closeBlockCalendarModal() {
    if (!blockCalendarModalBackdrop) return;
    blockCalendarModalBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  wireSuggestionChips(blockSingleSuggestions, blockSingleMotivo);
  wireSuggestionChips(blockMultiSuggestions, blockMultiMotivo);

  if (btnOpenBlockDateModal) btnOpenBlockDateModal.addEventListener('click', openBlockDateModal);
  if (btnCloseBlockDateModal) btnCloseBlockDateModal.addEventListener('click', closeBlockDateModal);
  if (btnCancelBlockSingle) btnCancelBlockSingle.addEventListener('click', closeBlockDateModal);
  if (blockDateModalBackdrop) {
    blockDateModalBackdrop.addEventListener('click', (e) => {
      if (e.target === blockDateModalBackdrop) closeBlockDateModal();
    });
  }

  if (btnOpenBlockCalendarModal) {
    btnOpenBlockCalendarModal.addEventListener('click', openBlockCalendarModal);
  }
  if (btnCloseBlockCalendarModal) btnCloseBlockCalendarModal.addEventListener('click', closeBlockCalendarModal);
  if (btnCancelBlockCalendar) btnCancelBlockCalendar.addEventListener('click', closeBlockCalendarModal);
  if (blockCalendarModalBackdrop) {
    blockCalendarModalBackdrop.addEventListener('click', (e) => {
      if (e.target === blockCalendarModalBackdrop) closeBlockCalendarModal();
    });
  }

  if (btnCalPrevMonth) {
    btnCalPrevMonth.addEventListener('click', () => {
      calMonth -= 1;
      if (calMonth < 0) {
        calMonth = 11;
        calYear -= 1;
      }
      renderBlockCalendar();
    });
  }

  if (btnCalNextMonth) {
    btnCalNextMonth.addEventListener('click', () => {
      calMonth += 1;
      if (calMonth > 11) {
        calMonth = 0;
        calYear += 1;
      }
      renderBlockCalendar();
    });
  }

  if (btnSelectAllTuesdays) {
    btnSelectAllTuesdays.addEventListener('click', () => {
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day += 1) {
        const d = new Date(calYear, calMonth, day);
        if (d.getDay() === 2) {
          selectedBlockDates.add(formatIsoDateLocal(d));
        }
      }
      renderBlockCalendar();
    });
  }

  if (btnSelectWholeMonth) {
    btnSelectWholeMonth.addEventListener('click', () => {
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day += 1) {
        selectedBlockDates.add(`${calYear}-${pad2(calMonth + 1)}-${pad2(day)}`);
      }
      renderBlockCalendar();
    });
  }

  if (btnClearCalendarSelection) {
    btnClearCalendarSelection.addEventListener('click', () => {
      selectedBlockDates.clear();
      renderBlockCalendar();
    });
  }

  if (btnApplyBlockPeriod) {
    btnApplyBlockPeriod.addEventListener('click', () => {
      if (blockMultiError) blockMultiError.textContent = '';
      const startVal = blockPeriodStart ? blockPeriodStart.value : '';
      const endVal = blockPeriodEnd ? blockPeriodEnd.value : '';
      if (!startVal || !endVal) {
        if (blockMultiError) blockMultiError.textContent = 'Informe a data inicial e final do período.';
        return;
      }
      const start = new Date(`${startVal}T12:00:00`);
      const end = new Date(`${endVal}T12:00:00`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
        if (blockMultiError) blockMultiError.textContent = 'Período inválido.';
        return;
      }
      const cursor = new Date(start);
      let count = 0;
      while (cursor <= end && count < 366) {
        selectedBlockDates.add(formatIsoDateLocal(cursor));
        cursor.setDate(cursor.getDate() + 1);
        count += 1;
      }
      renderBlockCalendar();
    });
  }

  if (blockSingleForm) {
    blockSingleForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (blockSingleError) blockSingleError.textContent = '';
      const dateVal = blockSingleDate ? blockSingleDate.value.trim() : '';
      const motivoVal = blockSingleMotivo ? blockSingleMotivo.value.trim() : '';
      if (!dateVal) {
        if (blockSingleError) blockSingleError.textContent = 'Informe a data do bloqueio.';
        return;
      }
      if (!motivoVal) {
        if (blockSingleError) blockSingleError.textContent = 'Informe a descrição ou escolha uma sugestão.';
        return;
      }
      if (btnConfirmSingleBlock) btnConfirmSingleBlock.disabled = true;
      try {
        await saveBlockedDates([dateVal], motivoVal);
        closeBlockDateModal();
        if (window.BossToast) window.BossToast.success(`Data ${formatDisplayDate(dateVal)} bloqueada.`);
      } catch (err) {
        if (blockSingleError) blockSingleError.textContent = err.message;
      } finally {
        if (btnConfirmSingleBlock) btnConfirmSingleBlock.disabled = false;
      }
    });
  }

  if (btnConfirmMultiBlock) {
    btnConfirmMultiBlock.addEventListener('click', async () => {
      if (blockMultiError) blockMultiError.textContent = '';
      if (selectedBlockDates.size === 0) {
        if (blockMultiError) blockMultiError.textContent = 'Selecione pelo menos uma data no calendário.';
        return;
      }
      const motivoVal = blockMultiMotivo ? blockMultiMotivo.value.trim() : '';
      if (!motivoVal) {
        if (blockMultiError) blockMultiError.textContent = 'Informe a descrição ou escolha uma sugestão.';
        return;
      }
      btnConfirmMultiBlock.disabled = true;
      try {
        const datas = Array.from(selectedBlockDates).sort();
        await saveBlockedDates(datas, motivoVal);
        selectedBlockDates.clear();
        renderBlockCalendar();
        if (window.BossToast) window.BossToast.success(`${datas.length} data(s) bloqueada(s) com sucesso.`);
      } catch (err) {
        if (blockMultiError) blockMultiError.textContent = err.message;
      } finally {
        btnConfirmMultiBlock.disabled = false;
      }
    });
  }

  // Inicialização (renderTable só roda antes se não houver cache em BossStore)
  loadReservas();
})();
