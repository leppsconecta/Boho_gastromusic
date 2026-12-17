(() => {
  'use strict';

  const btnOpen = document.getElementById('btnOpenPrintListModal');
  const backdrop = document.getElementById('printListModalBackdrop');
  if (!btnOpen || !backdrop) return;

  const btnClose = document.getElementById('btnClosePrintListModal');
  const btnCancel = document.getElementById('btnCancelPrintListModal');
  const form = document.getElementById('printListForm');
  const btnSubmit = document.getElementById('btnSubmitPrintList');
  const formMsg = document.getElementById('printListFormMsg');

  const calTitle = document.getElementById('printCalTitle');
  const calGrid = document.getElementById('printCalGrid');
  const btnCalPrev = document.getElementById('btnPrintCalPrev');
  const btnCalNext = document.getElementById('btnPrintCalNext');
  const periodSummary = document.getElementById('printPeriodSummary');
  const btnPresetToday = document.getElementById('btnPrintPresetToday');
  const btnPresetWeek = document.getElementById('btnPrintPresetWeek');

  const printModule = backdrop.dataset.printModule
    || (window.location.pathname.includes('reservas') ? 'reservas' : 'consumacoes');
  const statusCheckboxes = Array.from(backdrop.querySelectorAll('input[name="printStatusFilter"]'));
  const printSelectList = document.getElementById('printSelectList');
  const printSelectCount = document.getElementById('printSelectCount');
  const btnPrintToggleAll = document.getElementById('btnPrintToggleAll');

  const printListSubtitle = document.getElementById('printListSubtitle');
  const printListContent = document.getElementById('printListContent');
  const printListDevFooter = document.getElementById('printListDevFooter');

  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const MONTH_SHORT_NAMES = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ];

  const STATUS_LABELS = {
    pendente: 'Pendente',
    confirmado: 'Confirmado',
    cancelado: 'Cancelado',
    finalizado: 'Finalizado',
    expirado: 'Expirado',
    consumido: 'Consumido'
  };

  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let startKey = toDateKeyLocal(new Date());
  let endKey = startKey;
  let selectingEnd = false;
  let isSubmitting = false;
  let cachedConsumacoesRows = null;
  let cachedReservasRows = null;
  let selectedConsumacaoIds = new Set();

  function toDateKeyLocal(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(dateKey) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '--/--/----';
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatShortDate(dateKey) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '--/--';
    const [, m, d] = dateKey.split('-');
    return `${d}/${m}`;
  }

  function buildPrintDevFooterText() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `Desenvolvido por leppsconecta.com • Impresso em ${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function formatPhoneDisplay(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return raw ? String(raw) : '—';
  }

  function getWeekRangeKeys(refDate = new Date()) {
    const base = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const day = base.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(base);
    monday.setDate(base.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      start: toDateKeyLocal(monday),
      end: toDateKeyLocal(sunday),
      refDate: monday
    };
  }

  function syncPresetButtons() {
    const todayKey = toDateKeyLocal(new Date());
    const week = getWeekRangeKeys(new Date());
    if (btnPresetToday) {
      btnPresetToday.classList.toggle('is-active', startKey === todayKey && endKey === todayKey);
    }
    if (btnPresetWeek) {
      btnPresetWeek.classList.toggle('is-active', startKey === week.start && endKey === week.end);
    }
  }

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

  function clearMsg() {
    if (!formMsg) return;
    formMsg.textContent = '';
    formMsg.classList.add('is-hidden');
  }

  function showMsg(text) {
    if (!formMsg) return;
    formMsg.textContent = text;
    formMsg.classList.remove('is-hidden');
  }

  function updatePeriodSummary() {
    if (!periodSummary) return;
    if (startKey === endKey) {
      periodSummary.textContent = formatDisplayDate(startKey);
    } else {
      periodSummary.textContent = `${formatDisplayDate(startKey)} até ${formatDisplayDate(endKey)}`;
    }
  }

  function renderCalendar() {
    if (!calGrid || !calTitle) return;
    calTitle.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
    calGrid.replaceChildren();

    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const todayKey = toDateKeyLocal(new Date());

    for (let i = 0; i < startWeekday; i++) {
      const emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'rec-mini-day is-outside';
      emptyBtn.disabled = true;
      emptyBtn.tabIndex = -1;
      calGrid.appendChild(emptyBtn);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rec-mini-day tabular';
      btn.textContent = String(day);
      btn.dataset.date = dateKey;

      if (dateKey === todayKey) {
        btn.classList.add('is-today');
      }

      if (dateKey === startKey || dateKey === endKey) {
        btn.classList.add('is-selected');
      } else if (dateKey > startKey && dateKey < endKey) {
        btn.classList.add('is-in-range');
      }

      btn.addEventListener('click', () => {
        if (!selectingEnd) {
          startKey = dateKey;
          endKey = dateKey;
          selectingEnd = true;
        } else {
          if (dateKey < startKey) {
            endKey = startKey;
            startKey = dateKey;
          } else {
            endKey = dateKey;
          }
          selectingEnd = false;
        }
        updatePeriodSummary();
        syncPresetButtons();
        renderCalendar();
        if (printModule === 'consumacoes') {
          renderConsumacoesSelectList({ autoSelectNew: true });
        }
      });

      calGrid.appendChild(btn);
    }
  }

  function syncCheckboxLabels() {
    statusCheckboxes.forEach((cb) => {
      const label = cb.closest('.month-check-item');
      if (label) label.classList.toggle('is-checked', cb.checked);
    });
  }

  function openModal() {
    clearMsg();
    isSubmitting = false;
    if (btnSubmit) {
      btnSubmit.disabled = printModule === 'consumacoes';
      btnSubmit.textContent = 'Imprimir lista';
    }
    const now = new Date();
    viewYear = now.getFullYear();
    viewMonth = now.getMonth();
    startKey = toDateKeyLocal(now);
    endKey = startKey;
    selectingEnd = false;

    statusCheckboxes.forEach((cb) => {
      if (printModule === 'reservas') {
        cb.checked = cb.value === 'pendente' || cb.value === 'confirmado';
      } else {
        cb.checked = cb.value === 'pendente';
      }
    });

    syncCheckboxLabels();
    updatePeriodSummary();
    syncPresetButtons();
    renderCalendar();

    backdrop.classList.add('is-open');
    syncGlobalModalLock();

    if (printModule === 'consumacoes') {
      loadConsumacoesSelectList();
    } else {
      loadReservasPrefetch();
    }
  }

  function closeModal() {
    backdrop.classList.remove('is-open');
    clearMsg();
    syncGlobalModalLock();
  }

  function parseRecorrencia(raw) {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return null;
  }

  function getRecorrenciaSlotsCount(rec) {
    if (!rec) return 0;
    if (rec.modo === 'datas') {
      return Array.isArray(rec.datas) ? rec.datas.length : 0;
    }
    if (rec.modo === 'mensal') {
      const months = Array.isArray(rec.meses) ? rec.meses.length : 0;
      const qty = Math.max(1, Number(rec.livreQty) || 1);
      return months * qty;
    }
    return 0;
  }

  function doesPeriodOverlapMonth(sKey, eKey, year, monthIndex) {
    const mStr = String(monthIndex + 1).padStart(2, '0');
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const mStart = `${year}-${mStr}-01`;
    const mEnd = `${year}-${mStr}-${String(lastDay).padStart(2, '0')}`;
    return sKey <= mEnd && eKey >= mStart;
  }

  function filterReservas(rows, sKey, eKey, selectedStatuses) {
    const allowed = new Set();
    if (selectedStatuses.has('pendente')) allowed.add('pendente');
    if (selectedStatuses.has('confirmado')) allowed.add('confirmado');
    if (selectedStatuses.has('cancelado')) allowed.add('cancelado');
    if (selectedStatuses.has('finalizado')) allowed.add('finalizado');

    return rows
      .filter((row) => {
        const data = row.data_reserva || row.data || '';
        if (!data || data < sKey || data > eKey) return false;
        const st = String(row.status || 'pendente').toLowerCase();
        return allowed.has(st);
      })
      .sort((a, b) => {
        const da = a.data_reserva || a.data || '';
        const db = b.data_reserva || b.data || '';
        if (da !== db) return da.localeCompare(db);
        return String(a.horario || a.hora || '').localeCompare(String(b.horario || b.hora || ''));
      });
  }

  function filterConsumacoes(rows, sKey, eKey, selectedStatuses) {
    const allowed = new Set();
    if (selectedStatuses.has('pendente')) allowed.add('pendente');
    if (selectedStatuses.has('consumido')) allowed.add('utilizado');
    if (selectedStatuses.has('expirado')) allowed.add('expirado');
    if (allowed.size === 0) return [];

    return rows.filter((row) => {
      const st = String(row.status || 'pendente').toLowerCase();
      if (!allowed.has(st)) return false;

      const rec = parseRecorrencia(row.recorrencia);
      if (!rec) {
        const validade = row.validade || '';
        if (!validade) return false;
        if (st === 'pendente') {
          return validade >= sKey;
        }
        return validade >= sKey && validade <= eKey;
      }

      if (rec.modo === 'datas') {
        const datas = Array.isArray(rec.datas) ? rec.datas : [];
        return datas.some((d) => {
          const dk = typeof d === 'string' ? d : (d && d.dateKey) || '';
          return dk >= sKey && dk <= eKey;
        });
      }

      if (rec.modo === 'mensal') {
        const ano = Number(rec.ano) || new Date().getFullYear();
        const meses = Array.isArray(rec.meses) ? rec.meses : [];
        return meses.some((mIdx) => doesPeriodOverlapMonth(sKey, eKey, ano, Number(mIdx)));
      }

      return false;
    });
  }

  function createPrintCheckTd() {
    const td = document.createElement('td');
    td.className = 'print-check-cell';
    const box = document.createElement('span');
    box.className = 'print-check-box';
    td.appendChild(box);
    return td;
  }

  function buildPrintReservasSection(reservas) {
    const section = document.createElement('section');
    section.className = 'print-list-section';

    const title = document.createElement('div');
    title.className = 'print-list-section-title';
    const leftSpan = document.createElement('span');
    leftSpan.textContent = 'Reservas';
    const countSpan = document.createElement('span');
    countSpan.className = 'tabular';
    countSpan.textContent = `${reservas.length} ${reservas.length === 1 ? 'registro' : 'registros'}`;
    title.append(leftSpan, countSpan);
    section.appendChild(title);

    if (!reservas.length) {
      const empty = document.createElement('div');
      empty.className = 'print-list-empty';
      empty.textContent = 'Nenhuma reserva encontrada para o período e filtros selecionados.';
      section.appendChild(empty);
      return section;
    }

    const list = document.createElement('div');
    list.className = 'print-cons-list';

    const statusMap = {
      pendente: 'Pendente',
      confirmado: 'Confirmado',
      finalizado: 'Finalizado',
      cancelado: 'Cancelado'
    };

    reservas.forEach((r) => {
      const card = document.createElement('article');
      card.className = 'print-cons-card';

      const checkBox = document.createElement('span');
      checkBox.className = 'print-check-box';

      const body = document.createElement('div');
      body.className = 'print-cons-body';

      const head = document.createElement('div');
      head.className = 'print-cons-head';

      const headMain = document.createElement('div');
      headMain.className = 'print-cons-head-main';

      const codSpan = document.createElement('span');
      codSpan.className = 'tabular';
      codSpan.textContent = r.codigo ? `#${r.codigo}` : '#—';

      const nomeSpan = document.createElement('span');
      nomeSpan.textContent = r.nome || '—';

      const phoneFormatted = formatPhoneDisplay(r.telefone);
      const telSpan = document.createElement('span');
      telSpan.className = 'tabular';
      telSpan.textContent = phoneFormatted !== '—' ? `(${phoneFormatted})` : '';

      headMain.append(codSpan, nomeSpan);
      if (telSpan.textContent) headMain.appendChild(telSpan);

      const headRight = document.createElement('div');
      headRight.className = 'print-cons-head-right';

      const dataStr = r.data_reserva || r.data || '';
      const horaStr = String(r.horario || r.hora || '').slice(0, 5) || '--:--';
      const dataHoraSpan = document.createElement('span');
      dataHoraSpan.className = 'tabular';
      dataHoraSpan.textContent = `${formatDisplayDate(dataStr)} às ${horaStr}`;

      const qtdNum = Number(r.qtd_pessoas ?? r.pessoas ?? 1);
      const qtdSpan = document.createElement('span');
      qtdSpan.className = 'tabular';
      qtdSpan.textContent = `${qtdNum} ${qtdNum === 1 ? 'pessoa' : 'pessoas'}`;

      const st = String(r.status || 'pendente').toLowerCase();
      const statusSpan = document.createElement('span');
      statusSpan.textContent = statusMap[st] || st;

      headRight.append(dataHoraSpan, qtdSpan, statusSpan);
      head.append(headMain, headRight);
      body.appendChild(head);

      const meta = document.createElement('div');
      meta.className = 'print-res-meta-grid';

      let tipoText = r.tipo || '—';
      if (r.tipo === 'Aniversário' && (r.sexo_aniversariante || r.perfil_aniversariante)) {
        const parts = [r.sexo_aniversariante, r.perfil_aniversariante].filter(Boolean);
        if (parts.length) tipoText = `${r.tipo} (${parts.join(' • ')})`;
      } else if (r.tipo === 'Cortesia' && r.codigo_cortesia) {
        tipoText = `Cortesia (#${r.codigo_cortesia})`;
      }

      const metaItems = [
        `Tipo: ${tipoText}`,
        `Contato: ${phoneFormatted}`,
        r.criado_em ? `Registrado em: ${formatDateTimePtBr(r.criado_em)}` : 'Registrado em: —'
      ];

      metaItems.forEach((txt) => {
        const span = document.createElement('span');
        span.textContent = txt;
        meta.appendChild(span);
      });
      body.appendChild(meta);

      const obsDiv = document.createElement('div');
      obsDiv.className = 'print-cons-desc';
      obsDiv.textContent = `Observações: ${r.observacoes && r.observacoes.trim() ? r.observacoes.trim() : '—'}`;
      body.appendChild(obsDiv);

      const originDiv = document.createElement('div');
      originDiv.className = 'print-res-origin';
      const operador = String(r.criado_por_nome || r.criado_por_email || '').trim();
      const origemVal = String(r.origem || '').toLowerCase();
      const isSistema = origemVal === 'sistema' || (origemVal !== 'cliente' && Boolean(operador));
      originDiv.textContent = isSistema
        ? (operador ? `Criado pelo sistema • Criado pelo usuário ${operador}` : 'Criado pelo sistema')
        : 'Criado via site';
      body.appendChild(originDiv);

      card.append(checkBox, body);
      list.appendChild(card);
    });

    section.appendChild(list);
    return section;
  }

  function formatDateTimePtBr(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function formatRegraBeneficio(regra) {
    if (!regra || typeof regra !== 'object' || !regra.modalidade || regra.modalidade === 'livre') {
      return 'Uso Livre';
    }
    if (regra.modalidade === 'valor') {
      const val = Number(regra.valor_total || 0);
      return `Valor de Consumo: ${val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`;
    }
    if (regra.modalidade === 'produtos') {
      const itens = Array.isArray(regra.itens) ? regra.itens : [];
      if (!itens.length) return 'Produtos do Cardápio';
      const nomes = itens.map((i) => {
        const qtd = Number(i.qtd || 1);
        const nome = i.nome || i.id || 'Item';
        return qtd > 1 ? `${qtd}x ${nome}` : nome;
      });
      return `Produtos do Cardápio: ${nomes.join(', ')}`;
    }
    return 'Uso Livre';
  }

  function formatRecorrenciaFull(rec, usedIds) {
    if (!rec || typeof rec !== 'object') return '';
    const usedSet = new Set(Array.isArray(usedIds) ? usedIds.map(String) : []);
    if (rec.modo === 'datas') {
      const datas = Array.isArray(rec.datas) ? rec.datas : [];
      if (!datas.length) return rec.resumo || 'Datas específicas';
      const parts = datas.map((d, idx) => {
        const dk = typeof d === 'string' ? d : (d && d.dateKey) || '';
        const id = (d && d.id) || dk || String(idx);
        const statusTxt = usedSet.has(String(id)) ? 'Usado' : 'Pendente';
        return `${formatDisplayDate(dk)} (${statusTxt})`;
      });
      return `Datas específicas: ${parts.join(', ')}`;
    }
    if (rec.modo === 'mensal') {
      const ano = Number(rec.ano) || new Date().getFullYear();
      const meses = Array.isArray(rec.meses) ? rec.meses : [];
      const qty = Math.max(1, Number(rec.livreQty) || 1);
      const mesesStr = meses.map((m) => MONTH_SHORT_NAMES[Number(m)] || String(Number(m) + 1)).join(', ');
      return `Mensal (${ano}): ${mesesStr || '—'} • ${qty} ${qty === 1 ? 'uso/mês' : 'usos/mês'}`;
    }
    return rec.resumo || '';
  }

  function getSelectedStatusesSet() {
    return new Set(statusCheckboxes.filter((cb) => cb.checked).map((cb) => cb.value));
  }

  function getFilteredConsumacoesForModal() {
    if (!Array.isArray(cachedConsumacoesRows)) return [];
    const selectedStatuses = getSelectedStatusesSet();
    if (selectedStatuses.size === 0) return [];
    return filterConsumacoes(cachedConsumacoesRows, startKey, endKey, selectedStatuses);
  }

  function syncSelectCountAndToggleBtn(filteredList) {
    const total = filteredList.length;
    const selectedInView = filteredList.filter((c) => selectedConsumacaoIds.has(String(c.id))).length;
    if (printSelectCount) {
      printSelectCount.textContent = `${selectedInView}/${total}`;
    }
    if (btnPrintToggleAll) {
      btnPrintToggleAll.disabled = total === 0;
      btnPrintToggleAll.textContent = selectedInView === total && total > 0 ? 'Desmarcar todas' : 'Marcar todas';
    }
    if (printModule === 'consumacoes' && btnSubmit && !isSubmitting) {
      btnSubmit.disabled = !Array.isArray(cachedConsumacoesRows) || selectedInView === 0;
    }
  }

  function renderConsumacoesSelectList(options = {}) {
    if (!printSelectList) return;
    const filtered = getFilteredConsumacoesForModal();

    if (options.autoSelectNew) {
      filtered.forEach((c) => selectedConsumacaoIds.add(String(c.id)));
    }

    printSelectList.replaceChildren();

    if (!Array.isArray(cachedConsumacoesRows)) {
      const loading = document.createElement('div');
      loading.className = 'print-select-empty';
      loading.textContent = 'Carregando consumações...';
      printSelectList.appendChild(loading);
      syncSelectCountAndToggleBtn([]);
      return;
    }

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'print-select-empty';
      empty.textContent = 'Nenhuma consumação encontrada para o período e status selecionados.';
      printSelectList.appendChild(empty);
      syncSelectCountAndToggleBtn([]);
      return;
    }

    filtered.forEach((c) => {
      const idStr = String(c.id);
      const isChecked = selectedConsumacaoIds.has(idStr);

      const label = document.createElement('label');
      label.className = `print-select-item${isChecked ? ' is-checked' : ''}`;

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isChecked;

      const codeSpan = document.createElement('span');
      codeSpan.className = 'print-select-item-code tabular';
      codeSpan.textContent = c.codigo ? `#${c.codigo}` : '#—';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'print-select-item-name';
      nameSpan.textContent = c.nome || 'Sem nome';

      const metaSpan = document.createElement('span');
      metaSpan.className = 'print-select-item-meta tabular';
      metaSpan.textContent = c.validade ? formatShortDate(c.validade) : 'Mensal';

      cb.addEventListener('change', () => {
        if (cb.checked) selectedConsumacaoIds.add(idStr);
        else selectedConsumacaoIds.delete(idStr);
        label.classList.toggle('is-checked', cb.checked);
        syncSelectCountAndToggleBtn(filtered);
      });

      label.append(cb, codeSpan, nameSpan, metaSpan);
      printSelectList.appendChild(label);
    });

    syncSelectCountAndToggleBtn(filtered);
  }

  async function loadReservasPrefetch() {
    cachedReservasRows = null;
    try {
      cachedReservasRows = await fetchJsonSafe('/api/painel/reservas?page=1&limit=500&status=all&for_print=1');
    } catch {
      cachedReservasRows = null;
    }
  }

  async function loadConsumacoesSelectList() {
    cachedConsumacoesRows = null;
    selectedConsumacaoIds = new Set();
    renderConsumacoesSelectList();
    try {
      const rows = await fetchJsonSafe('/api/painel/consumacoes?page=1&limit=500&status=all&for_print=1');
      cachedConsumacoesRows = rows;
      renderConsumacoesSelectList({ autoSelectNew: true });
    } catch (err) {
      if (printSelectList) {
        printSelectList.replaceChildren();
        const errDiv = document.createElement('div');
        errDiv.className = 'print-select-empty';
        errDiv.textContent = (err && err.message) || 'Erro ao carregar consumações.';
        printSelectList.appendChild(errDiv);
      }
      syncSelectCountAndToggleBtn([]);
    }
  }

  function buildPrintConsumacoesSection(consumacoes) {
    const section = document.createElement('section');
    section.className = 'print-list-section';

    const title = document.createElement('div');
    title.className = 'print-list-section-title';
    const leftSpan = document.createElement('span');
    leftSpan.textContent = 'Consumações';
    const countSpan = document.createElement('span');
    countSpan.className = 'tabular';
    countSpan.textContent = `${consumacoes.length} ${consumacoes.length === 1 ? 'registro' : 'registros'}`;
    title.append(leftSpan, countSpan);
    section.appendChild(title);

    if (!consumacoes.length) {
      const empty = document.createElement('div');
      empty.className = 'print-list-empty';
      empty.textContent = 'Nenhuma consumação encontrada para o período e filtros selecionados.';
      section.appendChild(empty);
      return section;
    }

    const list = document.createElement('div');
    list.className = 'print-cons-list';

    const statusMap = {
      pendente: 'Pendente',
      utilizado: 'Consumido',
      expirado: 'Expirado'
    };

    consumacoes.forEach((c) => {
      const card = document.createElement('article');
      card.className = 'print-cons-card';

      const checkBox = document.createElement('span');
      checkBox.className = 'print-check-box';

      const body = document.createElement('div');
      body.className = 'print-cons-body';

      const head = document.createElement('div');
      head.className = 'print-cons-head';

      const headMain = document.createElement('div');
      headMain.className = 'print-cons-head-main';

      const codSpan = document.createElement('span');
      codSpan.className = 'tabular';
      codSpan.textContent = c.codigo ? `#${c.codigo}` : '#—';

      const nomeSpan = document.createElement('span');
      nomeSpan.textContent = c.nome || '—';

      const contatoSpan = document.createElement('span');
      contatoSpan.className = 'tabular';
      contatoSpan.textContent = c.contato ? `(${c.contato})` : '';

      headMain.append(codSpan, nomeSpan);
      if (c.contato) headMain.appendChild(contatoSpan);

      const headRight = document.createElement('div');
      headRight.className = 'print-cons-head-right';

      const rec = parseRecorrencia(c.recorrencia);
      const totalSlots = getRecorrenciaSlotsCount(rec);
      const usedIds = Array.isArray(c.usos_consumidos) ? c.usos_consumidos : [];
      const qtdSpan = document.createElement('span');
      qtdSpan.className = 'tabular';
      qtdSpan.textContent = totalSlots > 0 ? `Qtd: ${usedIds.length}/${totalSlots}` : 'Qtd: 1x';

      const st = String(c.status || 'pendente').toLowerCase();
      const statusSpan = document.createElement('span');
      statusSpan.textContent = statusMap[st] || st;

      headRight.append(qtdSpan, statusSpan);
      head.append(headMain, headRight);
      body.appendChild(head);

      const meta = document.createElement('div');
      meta.className = 'print-cons-meta';

      const createdBy = c.criado_por_nome || c.criado_por_email || '';
      const createdMeta = createdBy
        ? `Criado em: ${formatDateTimePtBr(c.criado_em)} • Criado por: ${createdBy}`
        : `Criado em: ${formatDateTimePtBr(c.criado_em)}`;

      const metaItems = [
        createdMeta,
        `Validade: ${c.validade ? formatDisplayDate(c.validade) : (rec && rec.modo === 'mensal' ? 'Mensal' : '—')}`,
        `Evento: ${c.evento || '—'}`,
        `Regra/Benefício: ${formatRegraBeneficio(c.regra_beneficio)}`
      ];

      metaItems.forEach((txt) => {
        const span = document.createElement('span');
        span.textContent = txt;
        meta.appendChild(span);
      });
      body.appendChild(meta);

      const recText = formatRecorrenciaFull(rec, usedIds);
      if (recText) {
        const recDiv = document.createElement('div');
        recDiv.className = 'print-cons-rec';
        recDiv.textContent = `Recorrência — ${recText}`;
        body.appendChild(recDiv);
      }

      const descDiv = document.createElement('div');
      descDiv.className = 'print-cons-desc';
      descDiv.textContent = `Observação / Regras: ${c.descricao || '—'}`;
      body.appendChild(descDiv);

      card.append(checkBox, body);
      list.appendChild(card);
    });

    section.appendChild(list);
    return section;
  }

  async function fetchJsonSafe(url) {
    const res = await fetch(url);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.success === false) {
      throw new Error((data && data.message) || 'Erro ao carregar dados para impressão.');
    }
    return Array.isArray(data.items) ? data.items : [];
  }

  btnOpen.addEventListener('click', openModal);
  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnCancel) btnCancel.addEventListener('click', closeModal);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  if (btnCalPrev) {
    btnCalPrev.addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      renderCalendar();
    });
  }

  if (btnCalNext) {
    btnCalNext.addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      renderCalendar();
    });
  }

  statusCheckboxes.forEach((cb) => cb.addEventListener('change', () => {
    syncCheckboxLabels();
    if (printModule === 'consumacoes') {
      renderConsumacoesSelectList({ autoSelectNew: true });
    }
  }));

  if (btnPrintToggleAll) {
    btnPrintToggleAll.addEventListener('click', () => {
      const filtered = getFilteredConsumacoesForModal();
      if (!filtered.length) return;
      const allSelected = filtered.every((c) => selectedConsumacaoIds.has(String(c.id)));
      filtered.forEach((c) => {
        if (allSelected) selectedConsumacaoIds.delete(String(c.id));
        else selectedConsumacaoIds.add(String(c.id));
      });
      renderConsumacoesSelectList();
    });
  }

  if (btnPresetToday) {
    btnPresetToday.addEventListener('click', () => {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      startKey = toDateKeyLocal(now);
      endKey = startKey;
      selectingEnd = false;
      updatePeriodSummary();
      syncPresetButtons();
      renderCalendar();
    });
  }

  if (btnPresetWeek) {
    btnPresetWeek.addEventListener('click', () => {
      const week = getWeekRangeKeys(new Date());
      viewYear = week.refDate.getFullYear();
      viewMonth = week.refDate.getMonth();
      startKey = week.start;
      endKey = week.end;
      selectingEnd = false;
      updatePeriodSummary();
      syncPresetButtons();
      renderCalendar();
    });
  }

  function executePrintWithRows(rows, isReservas, selectedStatuses) {
    const isMultiDay = startKey !== endKey;
    const periodText = isMultiDay
      ? `Período: ${formatDisplayDate(startKey)} até ${formatDisplayDate(endKey)}`
      : `Data: ${formatDisplayDate(startKey)}`;
    const filterNames = Array.from(selectedStatuses)
      .map((s) => STATUS_LABELS[s] || s)
      .join(', ');

    if (printListSubtitle) {
      printListSubtitle.textContent = `${periodText} • Status: ${filterNames}`;
    }

    if (printListContent) {
      printListContent.replaceChildren();
      if (isReservas) {
        const filteredRes = filterReservas(rows, startKey, endKey, selectedStatuses);
        printListContent.appendChild(buildPrintReservasSection(filteredRes));
      } else {
        const filteredCons = filterConsumacoes(rows, startKey, endKey, selectedStatuses)
          .filter((c) => selectedConsumacaoIds.has(String(c.id)));
        if (!filteredCons.length) {
          showMsg('Selecione pelo menos uma consumação para imprimir.');
          return;
        }
        printListContent.appendChild(buildPrintConsumacoesSection(filteredCons));
      }
    }

    if (printListDevFooter) {
      printListDevFooter.textContent = buildPrintDevFooterText();
    }

    closeModal();
    document.body.classList.remove('is-printing-receipt');
    document.body.classList.add('is-printing-list');
    window.print();
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      clearMsg();

      const selectedStatuses = getSelectedStatusesSet();
      if (selectedStatuses.size === 0) {
        showMsg('Selecione pelo menos um status para filtrar.');
        return;
      }

      const isReservas = printModule === 'reservas';
      const cached = isReservas ? cachedReservasRows : cachedConsumacoesRows;
      if (Array.isArray(cached)) {
        executePrintWithRows(cached, isReservas, selectedStatuses);
        return;
      }

      isSubmitting = true;
      const originalBtnText = btnSubmit ? btnSubmit.textContent : 'Imprimir lista';
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Carregando...';
      }

      try {
        const rows = isReservas
          ? await fetchJsonSafe(`/api/painel/reservas?page=1&limit=500&status=all&for_print=1&date_from=${startKey}&date_to=${endKey}`)
          : await fetchJsonSafe('/api/painel/consumacoes?page=1&limit=500&status=all&for_print=1');
        executePrintWithRows(rows, isReservas, selectedStatuses);
      } catch (err) {
        showMsg(err && err.message ? err.message : 'Erro ao preparar impressão.');
      } finally {
        isSubmitting = false;
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.textContent = originalBtnText;
        }
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
      closeModal();
    }
  });

  window.addEventListener('afterprint', () => {
    document.body.classList.remove('is-printing-receipt', 'is-printing-list');
  });
})();
