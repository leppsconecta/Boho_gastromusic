'use strict';

(function () {
  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const MONTH_SHORT = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ];

  const STATUS_LABELS = {
    pendente: 'Pendente',
    confirmado: 'Confirmado',
    finalizado: 'Finalizado',
    cancelado: 'Cancelado'
  };

  const TIPO_LABELS = {
    reserva: 'Reserva',
    comemoracao: 'Comemo.',
    cortesia: 'Cortesia'
  };

  const TAB_BASE_LABELS = {
    reserva: 'Reservas',
    comemoracao: 'Comemo.',
    cortesia: 'Cortesia'
  };

  const TAB_EMPTY_LABELS = {
    reserva: 'Nenhuma reserva para este dia.',
    comemoracao: 'Nenhuma comemoração para este dia.',
    cortesia: 'Nenhuma reserva com cortesia para este dia.'
  };

  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let selectedDateKey = null;
  let selectedAgendaDateKey = null;
  let activeDayTab = 'reserva';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateKey(year, month, day) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}`;
  }

  function formatDisplayDate(dateKey) {
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatShortDate(dateKey) {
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

  function showToast(type, message) {
    if (window.BossToast && typeof window.BossToast[type] === 'function') {
      window.BossToast[type](message);
    }
  }

  const state = {
    kpis: {
      feedbacks: 0,
      consumacoes: 0,
      cupons: 0,
      curriculos: 0
    },
    blockedDates: new Map(),
    reservas: []
  };

  // Elementos DOM
  const calendarMonthTitle = document.getElementById('calendarMonthTitle');
  const calendarGrid = document.getElementById('calendarGrid');
  const reservasMonthTitle = document.getElementById('reservasMonthTitle');
  const filterAgendaTipo = document.getElementById('filterAgendaTipo');
  const filterAgendaStatus = document.getElementById('filterAgendaStatus');
  const btnClearAgendaFilters = document.getElementById('btnClearAgendaFilters');
  const reservasList = document.getElementById('reservasList');

  const painelShell = document.querySelector('.painel-shell');
  const dayModalBackdrop = document.getElementById('dayModalBackdrop');
  const dayModalTitle = document.getElementById('dayModalTitle');
  const dayModalTabs = document.getElementById('dayModalTabs');
  const dayModalList = document.getElementById('dayModalList');
  const btnToggleBlockDate = document.getElementById('btnToggleBlockDate');

  const blockModalBackdrop = document.getElementById('blockModalBackdrop');
  const blockDatesForm = document.getElementById('blockDatesForm');
  const blockMode = document.getElementById('blockMode');
  const blockPeriodFields = document.getElementById('blockPeriodFields');
  const blockMonthField = document.getElementById('blockMonthField');
  const blockListField = document.getElementById('blockListField');
  const blockStartDate = document.getElementById('blockStartDate');
  const blockEndDate = document.getElementById('blockEndDate');
  const blockTargetMonthRow = document.getElementById('blockTargetMonthRow');
  const blockTargetMonth = document.getElementById('blockTargetMonth');
  const blockTargetYear = document.getElementById('blockTargetYear');
  const blockYearLabel = document.getElementById('blockYearLabel');
  const blockMonthsGrid = document.getElementById('blockMonthsGrid');
  const blockDaysList = document.getElementById('blockDaysList');
  const blockObs = document.getElementById('blockObs');
  const blockFormMsg = document.getElementById('blockFormMsg');
  const blockedListTitle = document.getElementById('blockedListTitle');
  const blockSearchInput = document.getElementById('blockSearchInput');
  const blockedDatesList = document.getElementById('blockedDatesList');
  const blockDetailView = document.getElementById('blockDetailView');
  const detailBlockDate = document.getElementById('detailBlockDate');
  const detailBlockObs = document.getElementById('detailBlockObs');

  const singleBlockModalBackdrop = document.getElementById('singleBlockModalBackdrop');
  const singleBlockTitle = document.getElementById('singleBlockTitle');
  const singleBlockChoiceText = document.getElementById('singleBlockChoiceText');
  const singleBlockStepChoice = document.getElementById('singleBlockStepChoice');
  const singleBlockStepReason = document.getElementById('singleBlockStepReason');
  const singleBlockReasonInput = document.getElementById('singleBlockReasonInput');

  let blockYear = today.getFullYear();
  let activeBlockedKey = null;
  let singleBlockTargetKey = null;
  const selectedBlockMonths = new Set();

  function mapReservaRow(row) {
    let tipo = 'reserva';
    if (row.tipo === 'Aniversário') tipo = 'comemoracao';
    else if (row.tipo === 'Cortesia') tipo = 'cortesia';

    return {
      id: row.id,
      codigo: row.codigo || '',
      data: row.data_reserva || '',
      hora: row.horario || '00:00',
      nome: row.nome || '',
      telefone: row.telefone || '',
      ocasiao: row.tipo || 'Reserva',
      tipo,
      pessoas: Number(row.qtd_pessoas) || 1,
      status: String(row.status || 'pendente').toLowerCase(),
      observacoes: row.observacoes || '',
      codigoCortesia: row.codigo_cortesia || ''
    };
  }

  async function loadKpis() {
    const [fbRes, consRes, cupRes, curRes] = await Promise.allSettled([
      fetch('/api/painel/feedbacks?page=1&limit=1&tipo=all&fonte=all').then((r) => r.json()),
      fetch('/api/painel/consumacoes?page=1&limit=1&status=all').then((r) => r.json()),
      fetch('/api/painel/cupons').then((r) => r.json()),
      fetch('/api/painel/curriculos?page=1&limit=1').then((r) => r.json())
    ]);

    if (fbRes.status === 'fulfilled' && fbRes.value?.success) {
      state.kpis.feedbacks = Number(fbRes.value.counts?.all ?? fbRes.value.pagination?.total ?? 0);
    }
    if (consRes.status === 'fulfilled' && consRes.value?.success) {
      state.kpis.consumacoes = Number(consRes.value.counts?.pendente ?? 0);
    }
    if (cupRes.status === 'fulfilled' && cupRes.value?.success) {
      const items = Array.isArray(cupRes.value.items) ? cupRes.value.items : [];
      state.kpis.cupons = items.filter((item) => Boolean(item.ativo)).length;
    }
    if (curRes.status === 'fulfilled' && curRes.value?.success) {
      state.kpis.curriculos = Number(curRes.value.pagination?.total ?? 0);
    }

    renderKpis();
  }

  function getCalendarRange(year, month) {
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    const lastDay = new Date(year, month + 1, 0);
    const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + totalCells - 1);

    return {
      from: toDateKey(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()),
      to: toDateKey(endDate.getFullYear(), endDate.getMonth(), endDate.getDate())
    };
  }

  async function loadMonthReservas(year, month) {
    try {
      const { from, to } = getCalendarRange(year, month);
      const url = `/api/painel/reservas?date_from=${encodeURIComponent(from)}&date_to=${encodeURIComponent(to)}&for_print=1&limit=500`;
      const res = await fetch(url);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || 'Erro ao carregar reservas.');
      }
      const rows = Array.isArray(payload.items) ? payload.items : [];
      state.reservas = rows.map(mapReservaRow);
      renderCalendar();
      renderMonthlyList();
      if (selectedDateKey && dayModalBackdrop.classList.contains('is-open')) {
        renderDayModalBody();
      }
    } catch (err) {
      showToast('error', err.message || 'Erro ao carregar reservas do mês.');
    }
  }

  async function loadBlockedDates() {
    try {
      const res = await fetch('/api/painel/reservas?action=bloqueios');
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || 'Erro ao carregar datas bloqueadas.');
      }
      const nextMap = new Map();
      const items = Array.isArray(payload.items) ? payload.items : [];
      items.forEach((item) => {
        if (item && item.data) {
          nextMap.set(item.data, item.motivo || '');
        }
      });
      state.blockedDates = nextMap;
      renderCalendar();
      if (blockModalBackdrop.classList.contains('is-open')) {
        renderBlockedDatesList();
      }
      if (selectedDateKey && dayModalBackdrop.classList.contains('is-open')) {
        renderDayModalBody();
      }
    } catch (err) {
      showToast('error', err.message || 'Erro ao carregar datas bloqueadas.');
    }
  }

  async function persistBlockDates(dateKeys, motivo) {
    const res = await fetch('/api/painel/reservas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'bloquear_datas',
        datas: dateKeys,
        motivo
      })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Não foi possível bloquear a(s) data(s).');
    }
    dateKeys.forEach((k) => state.blockedDates.set(k, motivo));
  }

  async function persistUnblockDate(dateKey) {
    const res = await fetch(`/api/painel/reservas?action=desbloquear_data&data=${encodeURIComponent(dateKey)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'desbloquear_data',
        data: dateKey
      })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || 'Não foi possível desbloquear a data.');
    }
    state.blockedDates.delete(dateKey);
  }

  async function persistReservaStatus(reserva, nextStatus) {
    const prevStatus = reserva.status;
    reserva.status = nextStatus;
    renderCalendar();
    renderMonthlyList();
    if (selectedDateKey && dayModalBackdrop.classList.contains('is-open')) {
      renderDayModalBody();
    }

    try {
      const res = await fetch('/api/painel/reservas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reserva.id, status: nextStatus })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || 'Erro ao atualizar status da reserva.');
      }
      showToast('success', 'Status da reserva atualizado.');
    } catch (err) {
      reserva.status = prevStatus;
      renderCalendar();
      renderMonthlyList();
      if (selectedDateKey && dayModalBackdrop.classList.contains('is-open')) {
        renderDayModalBody();
      }
      showToast('error', err.message || 'Erro ao atualizar status.');
    }
  }

  function createLockSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.classList.add('day-lock-icon');

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', '3');
    rect.setAttribute('y', '11');
    rect.setAttribute('width', '18');
    rect.setAttribute('height', '11');
    rect.setAttribute('rx', '2');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M7 11V7a5 5 0 0 1 10 0v4');

    svg.append(rect, path);
    return svg;
  }

  function createTrashSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');

    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', '3 6 5 6 21 6');

    const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path1.setAttribute('d', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2');

    const line1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line1.setAttribute('x1', '10');
    line1.setAttribute('y1', '11');
    line1.setAttribute('x2', '10');
    line1.setAttribute('y2', '17');

    const line2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line2.setAttribute('x1', '14');
    line2.setAttribute('y1', '11');
    line2.setAttribute('x2', '14');
    line2.setAttribute('y2', '17');

    svg.append(poly, path1, line1, line2);
    return svg;
  }

  function renderKpis() {
    document.getElementById('kpiFeedbackCount').textContent = state.kpis.feedbacks;
    document.getElementById('kpiConsumacaoCount').textContent = state.kpis.consumacoes;
    document.getElementById('kpiCuponsCount').textContent = state.kpis.cupons;
    document.getElementById('kpiCurriculosCount').textContent = state.kpis.curriculos;
  }

  function getReservasByDate(dateKey) {
    return state.reservas
      .filter((r) => r.data === dateKey)
      .sort((a, b) => a.hora.localeCompare(b.hora));
  }

  function syncTopBlockButton() {
    const btn = document.getElementById('btnOpenBlockModal');
    if (!btn) return;
    const isBlocked = Boolean(selectedAgendaDateKey && state.blockedDates.has(selectedAgendaDateKey));
    btn.textContent = isBlocked ? 'Desbloquear data' : 'Bloquear data';
    btn.classList.toggle('is-unblock-btn', isBlocked);
  }

  function renderCalendar() {
    calendarMonthTitle.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < totalCells; i++) {
      let cellYear = viewYear;
      let cellMonth = viewMonth;
      let dayNumber;
      let isOutside = false;

      if (i < firstWeekday) {
        dayNumber = prevMonthDays - firstWeekday + i + 1;
        isOutside = true;
        if (cellMonth === 0) {
          cellMonth = 11;
          cellYear -= 1;
        } else {
          cellMonth -= 1;
        }
      } else if (i >= firstWeekday + daysInMonth) {
        dayNumber = i - (firstWeekday + daysInMonth) + 1;
        isOutside = true;
        if (cellMonth === 11) {
          cellMonth = 0;
          cellYear += 1;
        } else {
          cellMonth += 1;
        }
      } else {
        dayNumber = i - firstWeekday + 1;
      }

      const dateKey = toDateKey(cellYear, cellMonth, dayNumber);
      const isBlocked = state.blockedDates.has(dateKey);
      const blockReason = state.blockedDates.get(dateKey) || '';
      const dayReservas = getReservasByDate(dateKey);

      const cellBtn = document.createElement('button');
      cellBtn.type = 'button';
      cellBtn.className = 'calendar-day';
      if (isOutside) cellBtn.classList.add('is-outside');
      if (dateKey === todayKey) cellBtn.classList.add('is-today');
      if (dateKey === selectedAgendaDateKey) cellBtn.classList.add('is-selected');
      if (isBlocked) {
        cellBtn.classList.add('is-blocked');
        if (blockReason) cellBtn.title = `Bloqueado: ${blockReason}`;
      }

      cellBtn.addEventListener('click', () => selectAgendaDate(dateKey));

      const topRow = document.createElement('div');
      topRow.className = 'day-top';

      const numEl = document.createElement('span');
      numEl.className = 'day-num tabular';
      numEl.textContent = String(dayNumber);
      topRow.appendChild(numEl);

      if (isBlocked) {
        topRow.appendChild(createLockSvg());
      }

      cellBtn.appendChild(topRow);

      const meta = document.createElement('div');
      meta.className = 'day-meta';

      if (isBlocked) {
        const tag = document.createElement('span');
        tag.className = 'day-tag is-blocked-text';
        tag.textContent = 'Bloqueado';
        meta.appendChild(tag);
      } else if (dayReservas.length > 0) {
        const counts = {
          reserva: 0,
          comemoracao: 0,
          cortesia: 0
        };

        dayReservas.forEach((r) => {
          if (counts[r.tipo] !== undefined) counts[r.tipo] += 1;
          else counts.reserva += 1;
        });

        if (counts.reserva > 0) {
          const tag = document.createElement('span');
          tag.className = 'day-tag is-tipo-reserva tabular';
          tag.textContent = `${counts.reserva} ${counts.reserva === 1 ? 'Reserva' : 'Reservas'}`;
          meta.appendChild(tag);
        }
        if (counts.comemoracao > 0) {
          const tag = document.createElement('span');
          tag.className = 'day-tag is-tipo-comemoracao tabular';
          tag.textContent = `${counts.comemoracao} Comemo.`;
          meta.appendChild(tag);
        }
        if (counts.cortesia > 0) {
          const tag = document.createElement('span');
          tag.className = 'day-tag is-tipo-cortesia tabular';
          tag.textContent = `${counts.cortesia} ${counts.cortesia === 1 ? 'Cortesia' : 'Cortesias'}`;
          meta.appendChild(tag);
        }
      }

      cellBtn.appendChild(meta);
      fragment.appendChild(cellBtn);
    }

    calendarGrid.replaceChildren(fragment);
    syncTopBlockButton();
  }

  function selectAgendaDate(dateKey) {
    const prevYear = viewYear;
    const prevMonth = viewMonth;
    selectedAgendaDateKey = selectedAgendaDateKey === dateKey ? null : dateKey;
    if (selectedAgendaDateKey) {
      const [y, m] = selectedAgendaDateKey.split('-').map(Number);
      if (y && m) {
        viewYear = y;
        viewMonth = m - 1;
      }
    }
    renderAll();
    if (viewYear !== prevYear || viewMonth !== prevMonth) {
      loadMonthReservas(viewYear, viewMonth);
    }
  }

  function renderMonthlyList() {
    const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;
    const monthName = MONTH_NAMES[viewMonth];
    reservasMonthTitle.textContent = selectedAgendaDateKey
      ? `Agenda de ${formatDisplayDate(selectedAgendaDateKey)}`
      : `Agenda de ${monthName}`;

    const selectedTipo = filterAgendaTipo.value;
    const selectedStatus = filterAgendaStatus.value;
    const hasFilter = selectedTipo !== 'all' || selectedStatus !== 'all' || Boolean(selectedAgendaDateKey);
    btnClearAgendaFilters.classList.toggle('is-hidden', !hasFilter);

    const combinedItems = state.reservas
      .filter((r) => (selectedAgendaDateKey ? r.data === selectedAgendaDateKey : r.data.startsWith(monthPrefix)))
      .filter((r) => {
        if (selectedTipo !== 'all' && r.tipo !== selectedTipo) return false;
        if (selectedStatus !== 'all' && r.status !== selectedStatus) return false;
        return true;
      })
      .sort((a, b) => {
        const aDone = a.status === 'finalizado' || a.status === 'cancelado';
        const bDone = b.status === 'finalizado' || b.status === 'cancelado';
        if (aDone !== bDone) return aDone ? 1 : -1;
        return `${a.data} ${a.hora}`.localeCompare(`${b.data} ${b.hora}`);
      });

    if (combinedItems.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = selectedAgendaDateKey
        ? `Nenhum registro para ${formatDisplayDate(selectedAgendaDateKey)}.`
        : `Nenhum registro para ${monthName.toLowerCase()}.`;
      reservasList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    combinedItems.forEach((reserva) => {
      const itemEl = document.createElement('div');
      itemEl.className = 'reserva-item';
      if (reserva.status === 'finalizado' || reserva.status === 'cancelado') {
        itemEl.classList.add('is-dimmed');
      }
      itemEl.addEventListener('click', () => openDayModal(reserva.data, reserva.tipo));

      const info = document.createElement('div');
      info.className = 'reserva-item-info';

      const top = document.createElement('div');
      top.className = 'reserva-item-top';

      const datePill = document.createElement('span');
      datePill.className = 'reserva-date-pill tabular';
      datePill.textContent = `${formatShortDate(reserva.data)} - ${reserva.hora}`;

      const tipoTag = document.createElement('span');
      tipoTag.className = `tipo-tag is-${reserva.tipo}`;
      tipoTag.textContent = TIPO_LABELS[reserva.tipo] || 'Reserva';

      const nameEl = document.createElement('span');
      nameEl.className = 'reserva-name';
      nameEl.textContent = reserva.nome;

      top.append(datePill, tipoTag, nameEl);

      const meta = document.createElement('div');
      meta.className = 'reserva-meta tabular';
      meta.textContent = `${formatPhone(reserva.telefone)} • ${reserva.ocasiao} • ${reserva.pessoas} pessoas`;

      info.append(top, meta);

      const select = document.createElement('select');
      select.className = `status-select is-${reserva.status}`;
      select.setAttribute('aria-label', `Status da reserva de ${reserva.nome}`);
      Object.entries(STATUS_LABELS).forEach(([value, label]) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        opt.selected = reserva.status === value;
        select.appendChild(opt);
      });

      select.addEventListener('click', (e) => e.stopPropagation());
      select.addEventListener('change', (e) => {
        e.stopPropagation();
        persistReservaStatus(reserva, select.value);
      });

      itemEl.append(info, select);
      fragment.appendChild(itemEl);
    });

    reservasList.replaceChildren(fragment);
  }

  function renderDayModalBody() {
    if (!selectedDateKey) return;
    const isBlocked = state.blockedDates.has(selectedDateKey);
    const blockReason = state.blockedDates.get(selectedDateKey) || '';
    btnToggleBlockDate.textContent = isBlocked ? 'Desbloquear Data' : 'Bloquear Data';
    btnToggleBlockDate.classList.toggle('is-unblock-btn', isBlocked);

    const fragment = document.createDocumentFragment();

    if (isBlocked) {
      const banner = document.createElement('div');
      banner.className = 'day-blocked-banner';

      const msgSpan = document.createElement('span');
      msgSpan.textContent = blockReason
        ? `Data bloqueada: ${blockReason}`
        : 'Esta data está bloqueada para novas reservas.';

      const trashBtn = document.createElement('button');
      trashBtn.type = 'button';
      trashBtn.className = 'btn-trash-icon';
      trashBtn.title = 'Excluir bloqueio desta data';
      trashBtn.setAttribute('aria-label', 'Excluir bloqueio desta data');
      trashBtn.appendChild(createTrashSvg());
      trashBtn.addEventListener('click', async () => {
        const confirmed = await window.BossConfirm.ask({
          title: 'Excluir bloqueio',
          message: `Deseja remover o bloqueio da data ${formatDisplayDate(selectedDateKey)}?`,
          confirmLabel: 'Excluir',
          danger: true
        });
        if (!confirmed) return;
        try {
          await persistUnblockDate(selectedDateKey);
          showToast('success', `Bloqueio de ${formatDisplayDate(selectedDateKey)} removido.`);
          renderAll();
          renderDayModalBody();
        } catch (err) {
          showToast('error', err.message || 'Erro ao desbloquear data.');
        }
      });

      banner.append(msgSpan, trashBtn);
      fragment.appendChild(banner);
    }

    const allDayReservas = getReservasByDate(selectedDateKey);

    const tabCounts = {
      reserva: 0,
      comemoracao: 0,
      cortesia: 0
    };
    allDayReservas.forEach((r) => {
      if (tabCounts[r.tipo] !== undefined) tabCounts[r.tipo] += 1;
      else tabCounts.reserva += 1;
    });

    dayModalTabs.querySelectorAll('.modal-tab').forEach((tabBtn) => {
      const tabKey = tabBtn.getAttribute('data-tab');
      const count = tabCounts[tabKey] || 0;
      const baseLabel = TAB_BASE_LABELS[tabKey] || tabKey;
      tabBtn.textContent = count > 0 ? `${baseLabel} (${count})` : baseLabel;
      const isActive = tabKey === activeDayTab;
      tabBtn.classList.toggle('is-active', isActive);
      tabBtn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    const filteredReservas = allDayReservas.filter((r) => r.tipo === activeDayTab);

    if (filteredReservas.length === 0) {
      if (!isBlocked) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = TAB_EMPTY_LABELS[activeDayTab] || 'Nenhum registro para este dia.';
        fragment.appendChild(empty);
      }
      dayModalList.replaceChildren(fragment);
      return;
    }

    filteredReservas.forEach((reserva) => {
      const row = document.createElement('div');
      row.className = 'day-reserva-row';

      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'day-reserva-title tabular';
      title.textContent = `${reserva.hora} - ${reserva.nome}`;

      const sub = document.createElement('div');
      sub.className = 'day-reserva-sub tabular';
      const cortesiaSuffix = reserva.codigoCortesia ? ` • Cortesia #${reserva.codigoCortesia}` : '';
      sub.textContent = `${formatPhone(reserva.telefone)} • ${reserva.ocasiao} • ${reserva.pessoas} pessoas${cortesiaSuffix}`;
      info.append(title, sub);

      const controls = document.createElement('div');
      controls.className = 'day-reserva-controls';

      const cleanDigits = String(reserva.telefone || '').replace(/\D/g, '');
      const firstName = String(reserva.nome || '').trim().split(/\s+/)[0] || 'Cliente';
      const dateParts = String(reserva.data || '').split('-');
      const shortDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : formatDisplayDate(reserva.data);
      const timeParts = String(reserva.hora || '').split(':');
      const shortTime = timeParts.length >= 2
        ? `${timeParts[0]}h${timeParts[1] === '00' ? '' : timeParts[1]}`
        : reserva.hora;
      const obsClean = String(reserva.observacoes || '').trim();
      const lines = [
        `Oi, *${firstName}!* Tudo bem? 😊`,
        'Passando pra confirmar sua reserva:',
        '',
        `*Nome:* ${reserva.nome}`,
        `*Data:/H:* ${shortDate} às ${shortTime}`,
        `*Tipo:* ${reserva.ocasiao}`,
        `*Qtd:* ${reserva.pessoas} ${Number(reserva.pessoas) === 1 ? 'pessoa' : 'pessoas'}`
      ];
      if (obsClean) {
        lines.push('*Obs:*', `* ${obsClean}`);
      }
      lines.push(
        '-----------------------------------',
        'Clique no link abaixo para confirmar',
        `${window.location.origin}/reserva/${reserva.codigo}`
      );
      const waText = encodeURIComponent(lines.join('\n'));
      const waLink = document.createElement('a');
      waLink.className = 'btn-whatsapp';
      waLink.href = `https://wa.me/55${cleanDigits}?text=${waText}`;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.textContent = 'Solicitar confirmação';

      const select = document.createElement('select');
      select.className = `status-select is-${reserva.status}`;
      select.setAttribute('aria-label', `Status da reserva de ${reserva.nome}`);
      Object.entries(STATUS_LABELS).forEach(([value, label]) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        opt.selected = reserva.status === value;
        select.appendChild(opt);
      });

      select.addEventListener('change', () => {
        persistReservaStatus(reserva, select.value);
      });

      controls.append(waLink, select);
      row.append(info, controls);
      fragment.appendChild(row);
    });

    dayModalList.replaceChildren(fragment);
  }

  function syncModalLock() {
    const anyOpen =
      dayModalBackdrop.classList.contains('is-open') ||
      blockModalBackdrop.classList.contains('is-open') ||
      singleBlockModalBackdrop.classList.contains('is-open') ||
      (quickBlockModalBackdrop && quickBlockModalBackdrop.classList.contains('is-open'));
    document.documentElement.classList.toggle('has-modal-open', anyOpen);
    document.body.classList.toggle('has-modal-open', anyOpen);
    if (painelShell) {
      if (anyOpen) painelShell.setAttribute('inert', '');
      else painelShell.removeAttribute('inert');
    }
  }

  function resolveInitialTab(dateKey, preferredTab) {
    if (preferredTab && TAB_BASE_LABELS[preferredTab]) return preferredTab;
    const dayReservas = getReservasByDate(dateKey);
    const order = ['reserva', 'comemoracao', 'cortesia'];
    for (const tabKey of order) {
      if (dayReservas.some((r) => r.tipo === tabKey)) {
        return tabKey;
      }
    }
    return 'reserva';
  }

  function openDayModal(dateKey, preferredTab = null) {
    selectedDateKey = dateKey;
    activeDayTab = resolveInitialTab(dateKey, preferredTab);
    dayModalTitle.textContent = `Detalhes de ${formatDisplayDate(dateKey)}`;
    renderDayModalBody();
    dayModalBackdrop.classList.add('is-open');
    syncModalLock();
  }

  dayModalTabs.querySelectorAll('.modal-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const tabKey = tabBtn.getAttribute('data-tab');
      if (!tabKey || tabKey === activeDayTab) return;
      activeDayTab = tabKey;
      renderDayModalBody();
    });
  });

  function closeDayModal() {
    selectedDateKey = null;
    dayModalBackdrop.classList.remove('is-open');
    syncModalLock();
  }

  function renderAll() {
    renderKpis();
    renderCalendar();
    renderMonthlyList();
  }

  // Navegação de Mês
  document.getElementById('btnPrevMonth').addEventListener('click', () => {
    selectedAgendaDateKey = null;
    if (viewMonth === 0) {
      viewMonth = 11;
      viewYear -= 1;
    } else {
      viewMonth -= 1;
    }
    renderAll();
    loadMonthReservas(viewYear, viewMonth);
  });

  document.getElementById('btnNextMonth').addEventListener('click', () => {
    selectedAgendaDateKey = null;
    if (viewMonth === 11) {
      viewMonth = 0;
      viewYear += 1;
    } else {
      viewMonth += 1;
    }
    renderAll();
    loadMonthReservas(viewYear, viewMonth);
  });

  document.getElementById('btnToday').addEventListener('click', () => {
    selectedAgendaDateKey = null;
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    renderAll();
    loadMonthReservas(viewYear, viewMonth);
  });

  // Eventos do Modal
  document.getElementById('btnCloseModal').addEventListener('click', closeDayModal);
  dayModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dayModalBackdrop) closeDayModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (quickBlockModalBackdrop && quickBlockModalBackdrop.classList.contains('is-open')) closeQuickBlockModal();
      else if (singleBlockModalBackdrop.classList.contains('is-open')) closeSingleBlockModal();
      else if (dayModalBackdrop.classList.contains('is-open')) closeDayModal();
      else if (blockModalBackdrop.classList.contains('is-open')) closeBlockModal();
    }
  });

  function openSingleBlockModal(dateKey) {
    singleBlockTargetKey = dateKey;
    singleBlockTitle.textContent = `Bloquear data ${formatDisplayDate(dateKey)}`;
    singleBlockChoiceText.textContent =
      `Você gostaria de bloquear apenas ${formatDisplayDate(dateKey)} ou mais datas?`;
    singleBlockReasonInput.value = '';
    singleBlockStepChoice.classList.remove('is-hidden');
    singleBlockStepReason.classList.add('is-hidden');
    singleBlockModalBackdrop.classList.add('is-open');
    syncModalLock();
  }

  function closeSingleBlockModal() {
    singleBlockModalBackdrop.classList.remove('is-open');
    syncModalLock();
  }

  btnToggleBlockDate.addEventListener('click', async () => {
    if (!selectedDateKey) return;
    if (state.blockedDates.has(selectedDateKey)) {
      const confirmed = await window.BossConfirm.ask({
        title: 'Desbloquear data',
        message: `Deseja liberar a data ${formatDisplayDate(selectedDateKey)} para novas reservas?`,
        confirmLabel: 'Desbloquear',
        danger: true
      });
      if (!confirmed) return;
      try {
        await persistUnblockDate(selectedDateKey);
        showToast('success', `Data ${formatDisplayDate(selectedDateKey)} liberada.`);
        renderAll();
        renderDayModalBody();
      } catch (err) {
        showToast('error', err.message || 'Erro ao desbloquear data.');
      }
    } else {
      const targetKey = selectedDateKey;
      closeDayModal();
      openQuickBlockModal(targetKey);
    }
  });

  document.getElementById('btnCloseSingleBlock').addEventListener('click', closeSingleBlockModal);
  singleBlockModalBackdrop.addEventListener('click', (e) => {
    if (e.target === singleBlockModalBackdrop) closeSingleBlockModal();
  });

  document.getElementById('btnChooseMoreDates').addEventListener('click', () => {
    const targetKey = singleBlockTargetKey;
    closeSingleBlockModal();
    openQuickBlockModal(targetKey);
  });

  document.getElementById('btnChooseSingleDate').addEventListener('click', () => {
    singleBlockStepChoice.classList.add('is-hidden');
    singleBlockStepReason.classList.remove('is-hidden');
    singleBlockReasonInput.focus();
  });

  document.getElementById('btnSingleBlockBack').addEventListener('click', () => {
    singleBlockStepReason.classList.add('is-hidden');
    singleBlockStepChoice.classList.remove('is-hidden');
  });

  singleBlockStepReason.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!singleBlockTargetKey) return;
    const reason = singleBlockReasonInput.value.trim();
    const savedKey = singleBlockTargetKey;
    try {
      await persistBlockDates([savedKey], reason);
      showToast('success', `Data ${formatDisplayDate(savedKey)} bloqueada.`);
      closeSingleBlockModal();
      renderAll();
      openDayModal(savedKey);
    } catch (err) {
      showToast('error', err.message || 'Erro ao bloquear data.');
    }
  });

  // Sugestões rápidas de motivo (preenche input alvo)
  document.querySelectorAll('.reason-chips').forEach((group) => {
    const targetId = group.getAttribute('data-target');
    const targetInput = document.getElementById(targetId);
    if (!targetInput) return;
    group.querySelectorAll('.reason-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        targetInput.value = chip.getAttribute('data-reason') || '';
        group.querySelectorAll('.reason-chip').forEach((c) => c.classList.toggle('is-active', c === chip));
        targetInput.focus();
      });
    });
  });

  // =========================================================================
  // Modal de Bloqueio de Datas (Período, Mês Inteiro, Dias por Vírgula)
  // =========================================================================

  function renderMonthCheckboxes() {
    blockYearLabel.textContent = String(blockYear);
    const fragment = document.createDocumentFragment();

    MONTH_SHORT.forEach((shortName, monthIdx) => {
      const label = document.createElement('label');
      label.className = 'month-check-item';
      const checked = selectedBlockMonths.has(monthIdx);
      if (checked) label.classList.add('is-checked');

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = checked;
      cb.addEventListener('change', () => {
        if (cb.checked) selectedBlockMonths.add(monthIdx);
        else selectedBlockMonths.delete(monthIdx);
        label.classList.toggle('is-checked', cb.checked);
      });

      const span = document.createElement('span');
      span.textContent = shortName;

      label.append(cb, span);
      fragment.appendChild(label);
    });

    blockMonthsGrid.replaceChildren(fragment);
  }

  function groupBlockedDates(allEntries) {
    const groupsMap = new Map();
    allEntries.forEach(([dateKey, obs]) => {
      const monthKey = dateKey.slice(0, 7);
      const motivoKey = String(obs || '').trim();
      const groupId = `${monthKey}::${motivoKey}`;
      if (!groupsMap.has(groupId)) {
        groupsMap.set(groupId, {
          id: groupId,
          dates: [],
          motivo: motivoKey
        });
      }
      groupsMap.get(groupId).dates.push(dateKey);
    });
    return Array.from(groupsMap.values());
  }

  let activeBlockedGroup = null;

  function showBlockFormView() {
    activeBlockedKey = null;
    activeBlockedGroup = null;
    blockDetailView.classList.add('is-hidden');
    blockDatesForm.classList.remove('is-hidden');
    renderBlockedDatesList();
  }

  function showBlockDetailView(groupOrKey) {
    const group = typeof groupOrKey === 'string'
      ? { id: groupOrKey, dates: [groupOrKey], motivo: state.blockedDates.get(groupOrKey) || '' }
      : groupOrKey;
    activeBlockedKey = group.id;
    activeBlockedGroup = group;
    const first = group.dates[0];
    const last = group.dates[group.dates.length - 1];
    detailBlockDate.textContent = group.dates.length > 1
      ? `${formatDisplayDate(first)} a ${formatDisplayDate(last)} (${group.dates.length} dias)`
      : formatDisplayDate(first);
    const daysPreview = group.dates.length > 1
      ? `\nDias: ${group.dates.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`).join(', ')}`
      : '';
    detailBlockObs.textContent = `${group.motivo || 'Sem observação.'}${daysPreview}`;
    blockDatesForm.classList.add('is-hidden');
    blockDetailView.classList.remove('is-hidden');
    renderBlockedDatesList();
  }

  function renderBlockedDatesList() {
    const allEntries = Array.from(state.blockedDates.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    const allGroups = groupBlockedDates(allEntries);

    const query = (blockSearchInput.value || '').trim().toLowerCase();
    const groups = query
      ? allGroups.filter((g) => {
          const matchDate = g.dates.some((d) => formatDisplayDate(d).toLowerCase().includes(query));
          return matchDate || String(g.motivo || '').toLowerCase().includes(query);
        })
      : allGroups;

    blockedListTitle.textContent = `Datas bloqueadas (${allEntries.length})`;

    if (groups.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = query
        ? 'Nenhum bloqueio encontrado para a pesquisa.'
        : 'Nenhuma data bloqueada.';
      blockedDatesList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    groups.forEach((group) => {
      const first = group.dates[0];
      const last = group.dates[group.dates.length - 1];
      const isMulti = group.dates.length > 1;
      const labelTitle = isMulti
        ? `${formatDisplayDate(first)} a ${formatDisplayDate(last)} (${group.dates.length} dias)`
        : formatDisplayDate(first);

      const row = document.createElement('div');
      row.className = 'blocked-date-row';
      if (group.id === activeBlockedKey) row.classList.add('is-selected');
      row.addEventListener('click', () => showBlockDetailView(group));

      const info = document.createElement('div');
      info.className = 'blocked-date-info';

      const keyEl = document.createElement('span');
      keyEl.className = 'blocked-date-key tabular';
      keyEl.textContent = labelTitle;
      info.appendChild(keyEl);

      if (group.motivo) {
        const obsEl = document.createElement('span');
        obsEl.className = 'blocked-date-obs';
        obsEl.textContent = group.motivo;
        info.appendChild(obsEl);
      }

      const trashBtn = document.createElement('button');
      trashBtn.type = 'button';
      trashBtn.className = 'btn-trash-icon';
      trashBtn.title = `Excluir bloqueio (${labelTitle})`;
      trashBtn.setAttribute('aria-label', `Excluir bloqueio (${labelTitle})`);
      trashBtn.appendChild(createTrashSvg());
      trashBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const confirmed = window.BossConfirm && typeof window.BossConfirm.ask === 'function'
          ? await window.BossConfirm.ask({
              title: 'Excluir bloqueio',
              message: `Deseja realmente excluir o bloqueio de ${labelTitle}?`,
              confirmLabel: 'Excluir',
              danger: true
            })
          : window.confirm(`Deseja realmente excluir o bloqueio de ${labelTitle}?`);
        if (!confirmed) return;
        try {
          await Promise.all(group.dates.map((d) => persistUnblockDate(d)));
          showToast('success', `Bloqueio (${labelTitle}) removido.`);
          if (activeBlockedKey === group.id) {
            showBlockFormView();
          } else {
            renderBlockedDatesList();
          }
          renderAll();
        } catch (err) {
          showToast('error', err.message || 'Erro ao excluir bloqueio.');
        }
      });

      row.append(info, trashBtn);
      fragment.appendChild(row);
    });

    blockedDatesList.replaceChildren(fragment);
  }

  function populateTargetYears(centerYear) {
    const fragment = document.createDocumentFragment();
    for (let y = centerYear - 1; y <= centerYear + 2; y++) {
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      fragment.appendChild(opt);
    }
    blockTargetYear.replaceChildren(fragment);
  }

  function applyTargetMonthToPeriod() {
    const y = Number(blockTargetYear.value);
    const m = Number(blockTargetMonth.value);
    const monthStr = `${y}-${pad2(m + 1)}`;
    const lastDay = new Date(y, m + 1, 0).getDate();
    blockStartDate.value = `${monthStr}-01`;
    blockEndDate.value = `${monthStr}-${pad2(lastDay)}`;
  }

  const blockCalendarField = document.getElementById('blockCalendarField');
  const blockWeeklyField = document.getElementById('blockWeeklyField');
  const blockWeekdaysGrid = document.getElementById('blockWeekdaysGrid');
  const miniCalGrid = document.getElementById('miniCalGrid');
  const miniCalMonthLabel = document.getElementById('miniCalMonthLabel');
  const btnMiniCalPrev = document.getElementById('btnMiniCalPrev');
  const btnMiniCalNext = document.getElementById('btnMiniCalNext');
  const btnCancelBlockModal = document.getElementById('btnCancelBlockModal');
  const selectedMiniCalDates = new Set();
  let miniCalYear = viewYear;
  let miniCalMonth = viewMonth;

  function renderMiniBlockCal() {
    if (!miniCalGrid || !miniCalMonthLabel) return;
    miniCalMonthLabel.textContent = `${MONTH_NAMES[miniCalMonth]} ${miniCalYear}`;
    const startWeekday = new Date(miniCalYear, miniCalMonth, 1).getDay();
    const daysInMonth = new Date(miniCalYear, miniCalMonth + 1, 0).getDate();
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < startWeekday; i++) {
      const empty = document.createElement('button');
      empty.type = 'button';
      empty.className = 'mini-cal-day is-empty';
      empty.disabled = true;
      fragment.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = toDateKey(miniCalYear, miniCalMonth, day);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-cal-day tabular';
      const daySpan = document.createElement('span');
      daySpan.textContent = String(day);
      btn.appendChild(daySpan);
      if (state.blockedDates.has(dateStr)) {
        btn.classList.add('is-blocked');
        const lockSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        lockSvg.setAttribute('viewBox', '0 0 24 24');
        lockSvg.setAttribute('aria-hidden', 'true');
        lockSvg.classList.add('mini-cal-lock');
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', '3');
        rect.setAttribute('y', '11');
        rect.setAttribute('width', '18');
        rect.setAttribute('height', '11');
        rect.setAttribute('rx', '2');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M7 11V7a5 5 0 0 1 10 0v4');
        lockSvg.append(rect, path);
        btn.appendChild(lockSvg);
      }
      if (selectedMiniCalDates.has(dateStr)) btn.classList.add('is-selected');
      btn.addEventListener('click', async () => {
        if (state.blockedDates.has(dateStr)) {
          const confirmed = window.BossConfirm && typeof window.BossConfirm.ask === 'function'
            ? await window.BossConfirm.ask({
                title: 'Desbloquear data',
                message: `Deseja desbloquear o dia ${formatDisplayDate(dateStr)}?`,
                confirmLabel: 'Desbloquear',
                danger: true
              })
            : window.confirm(`Deseja desbloquear o dia ${formatDisplayDate(dateStr)}?`);
          if (!confirmed) return;
          try {
            await persistUnblockDate(dateStr);
            selectedMiniCalDates.delete(dateStr);
            renderMiniBlockCal();
            renderBlockedDatesList();
            renderAll();
            showToast('success', `Data ${formatDisplayDate(dateStr)} desbloqueada.`);
          } catch (err) {
            showToast('error', err.message || 'Erro ao desbloquear data.');
          }
          return;
        }
        if (selectedMiniCalDates.has(dateStr)) selectedMiniCalDates.delete(dateStr);
        else selectedMiniCalDates.add(dateStr);
        renderMiniBlockCal();
      });
      fragment.appendChild(btn);
    }
    miniCalGrid.replaceChildren(fragment);
  }

  if (btnMiniCalPrev) {
    btnMiniCalPrev.addEventListener('click', () => {
      miniCalMonth -= 1;
      if (miniCalMonth < 0) {
        miniCalMonth = 11;
        miniCalYear -= 1;
      }
      renderMiniBlockCal();
    });
  }

  if (btnMiniCalNext) {
    btnMiniCalNext.addEventListener('click', () => {
      miniCalMonth += 1;
      if (miniCalMonth > 11) {
        miniCalMonth = 0;
        miniCalYear += 1;
      }
      renderMiniBlockCal();
    });
  }

  function syncBlockModeFields() {
    const mode = blockMode.value;
    blockTargetMonthRow.classList.toggle('is-hidden', mode === 'month' || mode === 'calendar');
    blockPeriodFields.classList.toggle('is-hidden', mode !== 'period');
    if (blockWeeklyField) blockWeeklyField.classList.toggle('is-hidden', mode !== 'weekly');
    if (blockCalendarField) blockCalendarField.classList.toggle('is-hidden', mode !== 'calendar');
    blockMonthField.classList.toggle('is-hidden', mode !== 'month');
    blockListField.classList.toggle('is-hidden', mode !== 'list');
    blockFormMsg.classList.add('is-hidden');
    if (mode === 'calendar') renderMiniBlockCal();
  }

  function openBlockModal(presetDateKey = null, presetMotivo = '') {
    const targetY = presetDateKey ? Number(presetDateKey.slice(0, 4)) : viewYear;
    const targetM = presetDateKey ? Number(presetDateKey.slice(5, 7)) - 1 : viewMonth;

    populateTargetYears(targetY);
    blockTargetYear.value = String(targetY);
    blockTargetMonth.value = String(targetM);

    blockMode.value = 'period';
    blockYear = targetY;
    miniCalYear = targetY;
    miniCalMonth = targetM;
    selectedMiniCalDates.clear();
    selectedBlockMonths.clear();
    selectedBlockMonths.add(targetM);
    activeBlockedKey = null;

    if (presetDateKey) {
      blockStartDate.value = presetDateKey;
      blockEndDate.value = presetDateKey;
      blockDaysList.value = String(Number(presetDateKey.split('-')[2]));
      selectedMiniCalDates.add(presetDateKey);
    } else {
      applyTargetMonthToPeriod();
      blockDaysList.value = '';
    }

    blockObs.value = presetMotivo || '';
    blockSearchInput.value = '';
    blockFormMsg.classList.add('is-hidden');
    blockModalBackdrop.querySelectorAll('.reason-chip').forEach((c) => c.classList.remove('is-active'));

    renderMonthCheckboxes();
    renderMiniBlockCal();
    syncBlockModeFields();
    showBlockFormView();
    blockModalBackdrop.classList.add('is-open');
    syncModalLock();
  }

  function closeBlockModal() {
    blockModalBackdrop.classList.remove('is-open');
    syncModalLock();
  }

  function resolveTargetDateKeys() {
    const mode = blockMode.value;
    const keys = [];

    if (mode === 'period') {
      if (!blockStartDate.value || !blockEndDate.value) {
        return { error: 'Informe a data inicial e a data final.' };
      }
      const start = new Date(`${blockStartDate.value}T00:00:00`);
      const end = new Date(`${blockEndDate.value}T00:00:00`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
        return { error: 'O período informado é inválido.' };
      }
      const diffDays = Math.round((end - start) / 86400000) + 1;
      if (diffDays > 366) {
        return { error: 'Selecione um período de até 366 dias por vez.' };
      }
      const cursor = new Date(start);
      while (cursor <= end) {
        keys.push(toDateKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
        cursor.setDate(cursor.getDate() + 1);
      }
      return { keys };
    }

    if (mode === 'weekly') {
      const checkedDays = new Set();
      if (blockWeekdaysGrid) {
        blockWeekdaysGrid.querySelectorAll('input[type="checkbox"]:checked').forEach((cb) => {
          checkedDays.add(Number(cb.value));
        });
      }
      if (checkedDays.size === 0) {
        return { error: 'Marque ao menos um dia da semana.' };
      }
      const targetYear = Number(blockTargetYear.value);
      const targetMonth = Number(blockTargetMonth.value);
      const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
      for (let d = 1; d <= daysInTargetMonth; d++) {
        const dt = new Date(targetYear, targetMonth, d);
        if (checkedDays.has(dt.getDay())) {
          keys.push(toDateKey(targetYear, targetMonth, d));
        }
      }
      if (keys.length === 0) {
        return { error: 'Nenhum dia encontrado para os dias da semana selecionados.' };
      }
      return { keys };
    }

    if (mode === 'calendar') {
      if (selectedMiniCalDates.size === 0) {
        return { error: 'Selecione ao menos um dia no calendário.' };
      }
      return { keys: Array.from(selectedMiniCalDates).sort() };
    }

    if (mode === 'month') {
      if (selectedBlockMonths.size === 0) {
        return { error: 'Marque ao menos um mês para bloquear.' };
      }
      selectedBlockMonths.forEach((m) => {
        const daysInMonth = new Date(blockYear, m + 1, 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
          keys.push(toDateKey(blockYear, m, d));
        }
      });
      return { keys };
    }

    const rawTokens = blockDaysList.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawTokens.length === 0) {
      return { error: 'Digite ao menos um dia separado por vírgula (ex: 7, 14, 21).' };
    }

    const targetYear = Number(blockTargetYear.value);
    const targetMonth = Number(blockTargetMonth.value);
    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    for (const token of rawTokens) {
      if (/^\d{1,2}$/.test(token)) {
        const day = Number(token);
        if (day >= 1 && day <= daysInTargetMonth) {
          keys.push(toDateKey(targetYear, targetMonth, day));
        } else {
          return { error: `Dia inválido para ${MONTH_NAMES[targetMonth]}: ${token}` };
        }
      } else if (/^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(token)) {
        const parts = token.split('/').map(Number);
        const d = parts[0];
        const m = parts[1] - 1;
        const y = parts[2] || targetYear;
        const maxD = new Date(y, m + 1, 0).getDate();
        if (m >= 0 && m <= 11 && d >= 1 && d <= maxD) {
          keys.push(toDateKey(y, m, d));
        } else {
          return { error: `Data inválida: ${token}` };
        }
      } else {
        return { error: `Formato inválido em "${token}". Use dias (7, 14) ou DD/MM.` };
      }
    }

    return { keys };
  }

  const quickBlockModalBackdrop = document.getElementById('quickBlockModalBackdrop');
  const btnCloseQuickBlockModal = document.getElementById('btnCloseQuickBlockModal');
  const btnCancelQuickBlock = document.getElementById('btnCancelQuickBlock');
  const quickBlockForm = document.getElementById('quickBlockForm');
  const quickBlockDate = document.getElementById('quickBlockDate');
  const quickBlockMotivo = document.getElementById('quickBlockMotivo');
  const quickBlockSuggestions = document.getElementById('quickBlockSuggestions');
  const quickBlockError = document.getElementById('quickBlockError');
  const btnQuickBlockConfirm = document.getElementById('btnQuickBlockConfirm');
  const btnQuickBlockMore = document.getElementById('btnQuickBlockMore');

  function setQuickBlockError(msg) {
    if (!quickBlockError) return;
    if (msg) {
      quickBlockError.textContent = msg;
      quickBlockError.classList.remove('is-hidden');
    } else {
      quickBlockError.textContent = '';
      quickBlockError.classList.add('is-hidden');
    }
  }

  function openQuickBlockModal(presetDateKey = null) {
    if (!quickBlockModalBackdrop) {
      openBlockModal(presetDateKey);
      return;
    }
    const now = new Date();
    const todayStr = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    if (quickBlockDate) quickBlockDate.value = presetDateKey || todayStr;
    if (quickBlockMotivo) quickBlockMotivo.value = '';
    setQuickBlockError('');
    if (quickBlockSuggestions) {
      quickBlockSuggestions.querySelectorAll('.reason-chip').forEach((b) => b.classList.remove('is-active'));
    }
    quickBlockModalBackdrop.classList.add('is-open');
    syncModalLock();
    if (quickBlockMotivo) quickBlockMotivo.focus();
  }

  function closeQuickBlockModal() {
    if (!quickBlockModalBackdrop) return;
    quickBlockModalBackdrop.classList.remove('is-open');
    syncModalLock();
  }

  if (btnCloseQuickBlockModal) btnCloseQuickBlockModal.addEventListener('click', closeQuickBlockModal);
  if (btnCancelQuickBlock) btnCancelQuickBlock.addEventListener('click', closeQuickBlockModal);
  if (quickBlockModalBackdrop) {
    quickBlockModalBackdrop.addEventListener('click', (e) => {
      if (e.target === quickBlockModalBackdrop) closeQuickBlockModal();
    });
  }
  if (btnQuickBlockMore) {
    btnQuickBlockMore.addEventListener('click', () => {
      const dateVal = quickBlockDate ? quickBlockDate.value.trim() : null;
      const motivoVal = quickBlockMotivo ? quickBlockMotivo.value.trim() : '';
      closeQuickBlockModal();
      openBlockModal(dateVal || null, motivoVal);
    });
  }
  if (quickBlockForm) {
    quickBlockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setQuickBlockError('');
      const dateVal = quickBlockDate ? quickBlockDate.value.trim() : '';
      const motivoVal = quickBlockMotivo ? quickBlockMotivo.value.trim() : '';
      if (!dateVal) {
        setQuickBlockError('Informe a data.');
        return;
      }
      if (!motivoVal) {
        setQuickBlockError('Informe o motivo.');
        return;
      }
      if (btnQuickBlockConfirm) btnQuickBlockConfirm.disabled = true;
      try {
        await persistBlockDates([dateVal], motivoVal);
        closeQuickBlockModal();
        renderAll();
        showToast('success', `Data ${formatDisplayDate(dateVal)} bloqueada.`);
      } catch (err) {
        setQuickBlockError(err.message || 'Não foi possível bloquear a data.');
      } finally {
        if (btnQuickBlockConfirm) btnQuickBlockConfirm.disabled = false;
      }
    });
  }

  if (btnCancelBlockModal) btnCancelBlockModal.addEventListener('click', closeBlockModal);

  document.getElementById('btnOpenBlockModal').addEventListener('click', async () => {
    if (selectedAgendaDateKey && state.blockedDates.has(selectedAgendaDateKey)) {
      const targetKey = selectedAgendaDateKey;
      const allEntries = Array.from(state.blockedDates.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      const groups = groupBlockedDates(allEntries);
      const matchedGroup = groups.find((g) => g.dates.includes(targetKey));

      if (matchedGroup && matchedGroup.dates.length > 1) {
        openBlockModal(targetKey);
        showBlockDetailView(matchedGroup);
        return;
      }

      const confirmed = window.BossConfirm && typeof window.BossConfirm.ask === 'function'
        ? await window.BossConfirm.ask({
            title: 'Desbloquear data',
            message: `Deseja desbloquear o dia ${formatDisplayDate(targetKey)}?`,
            confirmLabel: 'Desbloquear',
            danger: true
          })
        : window.confirm(`Deseja desbloquear o dia ${formatDisplayDate(targetKey)}?`);
      if (!confirmed) return;
      try {
        await persistUnblockDate(targetKey);
        renderAll();
        showToast('success', `Data ${formatDisplayDate(targetKey)} desbloqueada.`);
      } catch (err) {
        showToast('error', err.message || 'Erro ao desbloquear data.');
      }
      return;
    }
    openQuickBlockModal(selectedAgendaDateKey || null);
  });
  document.getElementById('btnCloseBlockModal').addEventListener('click', closeBlockModal);
  blockModalBackdrop.addEventListener('click', (e) => {
    if (e.target === blockModalBackdrop) closeBlockModal();
  });
  blockMode.addEventListener('change', syncBlockModeFields);
  blockTargetMonth.addEventListener('change', applyTargetMonthToPeriod);
  blockTargetYear.addEventListener('change', applyTargetMonthToPeriod);
  blockSearchInput.addEventListener('input', renderBlockedDatesList);

  document.getElementById('btnBlockPrevYear').addEventListener('click', () => {
    blockYear -= 1;
    renderMonthCheckboxes();
  });

  document.getElementById('btnBlockNextYear').addEventListener('click', () => {
    blockYear += 1;
    renderMonthCheckboxes();
  });

  blockDatesForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = resolveTargetDateKeys();
    if (res.error) {
      blockFormMsg.textContent = res.error;
      blockFormMsg.classList.remove('is-hidden');
      return;
    }
    if (res.keys.length > 366) {
      blockFormMsg.textContent = 'Selecione até 366 datas por vez.';
      blockFormMsg.classList.remove('is-hidden');
      return;
    }
    const obs = blockObs.value.trim();
    const submitBtn = blockDatesForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      await persistBlockDates(res.keys, obs);
      blockObs.value = '';
      blockFormMsg.classList.add('is-hidden');
      renderBlockedDatesList();
      renderAll();
      showToast('success', `${res.keys.length} ${res.keys.length === 1 ? 'data bloqueada' : 'datas bloqueadas'}.`);
    } catch (err) {
      blockFormMsg.textContent = err.message || 'Erro ao bloquear datas.';
      blockFormMsg.classList.remove('is-hidden');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  document.getElementById('btnDetailNewBlock').addEventListener('click', showBlockFormView);

  document.getElementById('btnDetailUnblock').addEventListener('click', async () => {
    if (!activeBlockedGroup || !activeBlockedGroup.dates.length) return;
    const datesToUnblock = activeBlockedGroup.dates;
    const labelTitle = datesToUnblock.length > 1
      ? `${formatDisplayDate(datesToUnblock[0])} a ${formatDisplayDate(datesToUnblock[datesToUnblock.length - 1])} (${datesToUnblock.length} dias)`
      : formatDisplayDate(datesToUnblock[0]);
    const confirmed = await window.BossConfirm.ask({
      title: 'Desbloquear data',
      message: `Deseja realmente desbloquear ${labelTitle}?`,
      confirmLabel: 'Desbloquear',
      danger: true
    });
    if (!confirmed) return;
    try {
      await Promise.all(datesToUnblock.map((d) => persistUnblockDate(d)));
      showToast('success', `Bloqueio (${labelTitle}) removido.`);
      showBlockFormView();
      renderAll();
    } catch (err) {
      showToast('error', err.message || 'Erro ao desbloquear data.');
    }
  });

  filterAgendaTipo.addEventListener('change', renderMonthlyList);
  filterAgendaStatus.addEventListener('change', renderMonthlyList);
  btnClearAgendaFilters.addEventListener('click', () => {
    selectedAgendaDateKey = null;
    filterAgendaTipo.value = 'all';
    filterAgendaStatus.value = 'all';
    renderAll();
  });

  // Inicialização com dados reais do Supabase
  renderAll();
  loadKpis();
  loadMonthReservas(viewYear, viewMonth);
  loadBlockedDates();

  if (window.BossRealtime && typeof window.BossRealtime.on === 'function') {
    window.BossRealtime.on('reservas', () => {
      loadMonthReservas(viewYear, viewMonth);
      loadBlockedDates();
    });
  }

  // Prefetch leve único dos módulos conectados ao banco (sem loop/timer)
  if (window.BossStore) {
    window.BossStore.prefetch([
      {
        key: 'reservas:list:p=1:s=all:q=',
        staleTimeMs: 30000,
        fetcher: async () => {
          const res = await fetch('/api/painel/reservas?page=1&limit=20&status=all');
          const payload = await res.json().catch(() => ({}));
          if (!res.ok || !payload.success) {
            throw new Error(payload.message || 'Falha ao pré-carregar reservas.');
          }
          return payload;
        }
      },
      {
        key: 'feedbacks:list:p=1:t=all:f=all:q=',
        staleTimeMs: 30000,
        fetcher: async () => {
          const res = await fetch('/api/painel/feedbacks?page=1&limit=20&tipo=all&fonte=all');
          const payload = await res.json().catch(() => ({}));
          if (!res.ok || !payload.success) {
            throw new Error(payload.message || 'Falha ao pré-carregar feedbacks.');
          }
          return payload;
        }
      },
      {
        key: 'consumacoes:list:p=1:s=all:q=',
        staleTimeMs: 30000,
        fetcher: async () => {
          const res = await fetch('/api/painel/consumacoes?page=1&limit=20&status=all');
          const payload = await res.json().catch(() => ({}));
          if (!res.ok || !payload.success) {
            throw new Error(payload.message || 'Falha ao pré-carregar consumações.');
          }
          return payload;
        }
      }
    ]);
  }
})();
