'use strict';

(function () {
  const form = document.getElementById('reservaPublicForm');
  if (!form) return;

  const INJECTION_RE = /<|>|<\/?\s*(script|iframe|object|embed|svg|img|link|meta|style|form|input)\b|(javascript|vbscript)\s*:|data\s*:\s*text\/html|\bon[a-z]{2,20}\s*=|(\bunion\s+(all\s+)?select\b|\bdrop\s+table\b|\bdelete\s+from\b|\binsert\s+into\b)/i;
  const SAFE_NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]{2,100}$/;
  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const AVAILABLE_TIMES = ['18:00', '19:00', '20:00', '21:00', '21:30'];

  const nameInput = document.getElementById('resPubName');
  const phoneInput = document.getElementById('resPubPhone');
  const tipoSelect = document.getElementById('resPubTipo');
  const cortesiaLookupGroup = document.getElementById('resPubCortesiaLookupGroup');
  const cortesiaCodeInput = document.getElementById('resPubCortesiaCode');
  const btnViewCortesiaInline = document.getElementById('btnViewCortesiaInline');
  const btnBuscarCortesia = document.getElementById('btnBuscarCortesia');
  const cortesiaStatusEl = document.getElementById('resPubCortesiaStatus');
  const mainFieldsWrap = document.getElementById('resPubMainFields');
  const aniGroup = document.getElementById('resPubAniversarioGroup');
  const sexoSelect = document.getElementById('resPubSexo');
  const perfilSelect = document.getElementById('resPubPerfil');

  const dataInput = document.getElementById('resPubData');
  const dataBtn = document.getElementById('resPubDataBtn');
  const dataText = document.getElementById('resPubDataText');

  const horarioInput = document.getElementById('resPubHorario');

  const pessoasInput = document.getElementById('resPubPessoas');
  const pessoasGroup = document.getElementById('group-resPubPessoas');
  const dateRow = document.getElementById('resPubDateRow');
  const obsInput = document.getElementById('resPubObs');
  const honeypotInput = document.getElementById('resWebsiteUrl');
  const submitBtn = document.getElementById('btnSubmitReservaPub');
  const statusEl = document.getElementById('reservaPublicStatus');

  const modal = document.getElementById('reservaSuccessModal');
  const modalCode = document.getElementById('resModalCode');
  const modalNome = document.getElementById('resModalNome');
  const modalTipo = document.getElementById('resModalTipo');
  const modalData = document.getElementById('resModalData');
  const modalHora = document.getElementById('resModalHora');
  const modalPessoasItem = document.getElementById('resModalPessoasItem');
  const modalPessoas = document.getElementById('resModalPessoas');
  const btnPrintReservaModal = document.getElementById('btnPrintReservaModal');
  const btnCloseModal = document.getElementById('btnCloseResModal');
  const btnCloseModalX = document.getElementById('btnCloseResModalX');

  // Elementos do Picker iOS de Data
  const iosDateModal = document.getElementById('iosDatePickerModal');
  const iosCalMonthTitle = document.getElementById('iosCalMonthTitle');
  const iosCalGrid = document.getElementById('iosCalGrid');
  const btnIosCalPrev = document.getElementById('btnIosCalPrev');
  const btnIosCalNext = document.getElementById('btnIosCalNext');

  let isSubmitting = false;
  let isSearchingCortesia = false;
  let verifiedCortesiaCode = '';
  let verifiedCortesiaData = null;
  let lastSubmitAt = 0;
  const blockedDatesMap = new Map();

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatLocalDate(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr || !dateStr.includes('-')) return '--/--/----';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }

  const MIN_ADVANCE_MS = 2 * 60 * 60 * 1000;

  function isTimeAvailableForDate(dateStr, timeStr) {
    if (!dateStr || !timeStr) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const [hh, mm] = timeStr.split(':').map(Number);
    const slotDate = new Date(y, m - 1, d, hh, mm, 0, 0);
    return slotDate.getTime() >= (Date.now() + MIN_ADVANCE_MS);
  }

  function getAvailableTimesForDate(dateStr) {
    return AVAILABLE_TIMES.filter((t) => isTimeAvailableForDate(dateStr, t));
  }

  function isDateBlocked(dateStr) {
    return blockedDatesMap.has(dateStr);
  }

  function getDefaultValidDateStr() {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    for (let i = 0; i < 60; i++) {
      const candidateStr = formatLocalDate(base);
      if (base.getDay() !== 1 && !isDateBlocked(candidateStr) && getAvailableTimesForDate(candidateStr).length > 0) {
        return candidateStr;
      }
      base.setDate(base.getDate() + 1);
    }
    return formatLocalDate(base);
  }

  const todayZero = new Date();
  todayZero.setHours(0, 0, 0, 0);

  let selectedDateStr = getDefaultValidDateStr();
  let tempDateStr = selectedDateStr;
  let calViewYear = Number(selectedDateStr.slice(0, 4));
  let calViewMonth = Number(selectedDateStr.slice(5, 7)) - 1;

  const initialTimes = getAvailableTimesForDate(selectedDateStr);
  let selectedTimeStr = initialTimes.includes('19:00') ? '19:00' : (initialTimes[0] || '19:00');

  function syncAvailableTimesForDate(dateStr) {
    if (!horarioInput || !horarioInput.options) return;
    Array.from(horarioInput.options).forEach((opt) => {
      if (!opt.value) return;
      opt.disabled = !isTimeAvailableForDate(dateStr, opt.value);
    });
  }

  function setDateValue(dateStr) {
    selectedDateStr = dateStr;
    dataInput.value = dateStr;
    dataText.textContent = formatDisplayDate(dateStr);
    setGroupError('group-resPubData', false);

    syncAvailableTimesForDate(dateStr);
    const validTimes = getAvailableTimesForDate(dateStr);
    if (validTimes.length > 0 && !validTimes.includes(selectedTimeStr)) {
      setTimeValue(validTimes[0]);
    } else if (horarioInput) {
      horarioInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function setTimeValue(timeStr) {
    selectedTimeStr = timeStr;
    if (horarioInput) {
      horarioInput.value = timeStr;
      horarioInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  if (horarioInput) {
    horarioInput.addEventListener('change', () => {
      if (horarioInput.value) {
        selectedTimeStr = horarioInput.value;
        setGroupError('group-resPubHorario', false);
      }
    });
  }

  setDateValue(selectedDateStr);
  setTimeValue(selectedTimeStr);

  // =========================================================================
  // Picker de Calendário Estilo iOS
  // =========================================================================

  function renderIosCalendar() {
    iosCalMonthTitle.textContent = `${MONTH_NAMES[calViewMonth]} ${calViewYear}`;
    const firstWeekday = new Date(calViewYear, calViewMonth, 1).getDay();
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
    const todayStr = formatLocalDate(todayZero);

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < firstWeekday; i++) {
      const empty = document.createElement('span');
      empty.className = 'ios-cal-empty';
      fragment.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dObj = new Date(calViewYear, calViewMonth, day);
      const dStr = formatLocalDate(dObj);
      const isBlocked = isDateBlocked(dStr);
      const blockedReason = blockedDatesMap.get(dStr) || '';
      const isDisabled = dObj < todayZero || isBlocked || getAvailableTimesForDate(dStr).length === 0;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ios-cal-day';
      btn.textContent = String(day);
      btn.disabled = isDisabled;

      if (isBlocked) {
        btn.classList.add('is-blocked');
        btn.title = blockedReason
          ? `Data bloqueada: ${blockedReason}`
          : 'Data indisponível para reservas';
      }
      if (dStr === todayStr) btn.classList.add('is-today');
      if (dStr === selectedDateStr) btn.classList.add('is-selected');

      btn.addEventListener('click', () => {
        if (isDisabled) return;
        setDateValue(dStr);
        closeIosDatePicker();
      });

      fragment.appendChild(btn);
    }

    iosCalGrid.replaceChildren(fragment);
  }

  function syncSiteModalLock() {
    const anyOpen = Boolean(
      document.querySelector('.ios-picker-overlay:not(.is-hidden), .success-modal-overlay:not(.is-hidden)')
    );
    document.documentElement.classList.toggle('has-site-modal', anyOpen);
    document.body.classList.toggle('has-site-modal', anyOpen);

    if (window.__lenis) {
      if (anyOpen) window.__lenis.stop();
      else window.__lenis.start();
    }

    document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
      if (anyOpen) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }

  function openIosDatePicker() {
    const baseStr = selectedDateStr || getDefaultValidDateStr();
    calViewYear = Number(baseStr.slice(0, 4));
    calViewMonth = Number(baseStr.slice(5, 7)) - 1;
    renderIosCalendar();
    iosDateModal.classList.remove('is-hidden');
    dataBtn.setAttribute('aria-expanded', 'true');
    syncSiteModalLock();
  }

  function closeIosDatePicker() {
    iosDateModal.classList.add('is-hidden');
    dataBtn.setAttribute('aria-expanded', 'false');
    syncSiteModalLock();
  }

  dataBtn.addEventListener('click', openIosDatePicker);

  iosDateModal.addEventListener('click', (e) => {
    if (e.target === iosDateModal) closeIosDatePicker();
  });
  iosDateModal.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  iosDateModal.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  btnIosCalPrev.addEventListener('click', () => {
    if (calViewMonth === 0) {
      calViewMonth = 11;
      calViewYear -= 1;
    } else {
      calViewMonth -= 1;
    }
    renderIosCalendar();
  });

  btnIosCalNext.addEventListener('click', () => {
    if (calViewMonth === 11) {
      calViewMonth = 0;
      calViewYear += 1;
    } else {
      calViewMonth += 1;
    }
    renderIosCalendar();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!iosDateModal.classList.contains('is-hidden')) closeIosDatePicker();
    }
  });

  // =========================================================================
  // Máscara, Validações e Envio do Formulário
  // =========================================================================

  function setGroupError(groupId, hasError, customMsg) {
    const group = document.getElementById(groupId);
    if (!group) return;
    group.classList.toggle('has-error', hasError);
    if (customMsg) {
      const msgEl = group.querySelector('.field-error-msg');
      if (msgEl) msgEl.textContent = customMsg;
    }
  }

  function applyPhoneMask() {
    const digits = phoneInput.value.replace(/\D/g, '').slice(0, 11);
    if (digits.length > 6) {
      phoneInput.value = `(${digits.slice(0, 2)}) ${digits.slice(2, digits.length - 4)}-${digits.slice(digits.length - 4)}`;
    } else if (digits.length > 2) {
      phoneInput.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    } else {
      phoneInput.value = digits;
    }
  }

  phoneInput.addEventListener('input', () => {
    if (phoneInput.readOnly) return;
    applyPhoneMask();
    const d = phoneInput.value.replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) {
      setGroupError('group-resPubPhone', false);
    }
  });

  function setIdentityLocked(locked) {
    [nameInput, phoneInput].forEach((el) => {
      if (!el) return;
      el.readOnly = locked;
      el.disabled = locked;
      el.tabIndex = locked ? -1 : 0;
      el.classList.toggle('is-locked', locked);
      if (locked) {
        el.setAttribute('aria-readonly', 'true');
      } else {
        el.removeAttribute('aria-readonly');
      }
    });
  }

  [nameInput, sexoSelect, perfilSelect, pessoasInput].forEach((el) => {
    if (!el) return;
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const group = el.closest('.form-group');
      if (group) group.classList.remove('has-error');
    });
  });

  function syncAniversarioVisibility() {
    const tipo = tipoSelect.value;
    const isCortesia = tipo === 'Cortesia';
    const isAniversario = tipo === 'Aniversário';

    cortesiaLookupGroup.classList.toggle('is-hidden', !isCortesia);

    if (isCortesia) {
      setIdentityLocked(true);
      mainFieldsWrap.classList.toggle('is-hidden', !verifiedCortesiaCode);
    } else {
      setIdentityLocked(false);
      mainFieldsWrap.classList.remove('is-hidden');
      verifiedCortesiaCode = '';
      verifiedCortesiaData = null;
      if (btnViewCortesiaInline) btnViewCortesiaInline.classList.add('is-hidden');
      if (cortesiaStatusEl) {
        cortesiaStatusEl.textContent = '';
        cortesiaStatusEl.className = 'cortesia-status-msg is-hidden';
      }
    }

    aniGroup.style.display = isAniversario ? '' : 'none';
    sexoSelect.required = isAniversario;
    perfilSelect.required = isAniversario;
    if (!isAniversario) {
      setGroupError('group-resPubSexo', false);
      setGroupError('group-resPubPerfil', false);
    }

    if (pessoasGroup) {
      pessoasGroup.style.display = isCortesia ? 'none' : '';
    }
    if (dateRow) {
      dateRow.classList.toggle('is-2col', isCortesia);
    }
    if (pessoasInput) {
      pessoasInput.required = !isCortesia;
      if (isCortesia) {
        pessoasInput.value = '1';
        setGroupError('group-resPubPessoas', false);
      }
    }
  }

  async function lookupCortesiaCode() {
    if (isSearchingCortesia) return;
    const code = (cortesiaCodeInput.value || '').replace(/\D/g, '').slice(0, 16);
    cortesiaCodeInput.value = code;
    if (!/^\d{3,16}$/.test(code) || INJECTION_RE.test(code)) {
      setGroupError('group-resPubCortesiaCode', true, 'Informe um código de cortesia válido (apenas números, 3 a 16 dígitos).');
      return;
    }

    setGroupError('group-resPubCortesiaCode', false);
    if (btnViewCortesiaInline) btnViewCortesiaInline.classList.add('is-hidden');

    const spinnerEl = document.createElement('span');
    spinnerEl.className = 'cortesia-spinner';
    spinnerEl.setAttribute('aria-hidden', 'true');
    const loadingText = document.createElement('span');
    loadingText.textContent = 'Carregando dados da cortesia...';
    cortesiaStatusEl.replaceChildren(spinnerEl, loadingText);
    cortesiaStatusEl.className = 'cortesia-status-msg is-loading';

    isSearchingCortesia = true;
    btnBuscarCortesia.disabled = true;

    try {
      const res = await fetch(`/api/reservas?codigo=${encodeURIComponent(code)}`);
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success || !data.cortesia) {
        verifiedCortesiaCode = '';
        verifiedCortesiaData = null;
        mainFieldsWrap.classList.add('is-hidden');
        cortesiaStatusEl.textContent = data.message || 'Cortesia não encontrada ou indisponível.';
        cortesiaStatusEl.className = 'cortesia-status-msg is-error';
        return;
      }

      const c = data.cortesia;
      verifiedCortesiaCode = c.codigo || code;
      verifiedCortesiaData = {
        codigo: verifiedCortesiaCode,
        nome: c.nome || '',
        telefone: c.telefone || ''
      };
      nameInput.value = verifiedCortesiaData.nome;
      phoneInput.value = verifiedCortesiaData.telefone;
      applyPhoneMask();
      setIdentityLocked(true);
      setGroupError('group-resPubName', false);
      setGroupError('group-resPubPhone', false);

      if (btnViewCortesiaInline) {
        btnViewCortesiaInline.href = `/consumacao/${encodeURIComponent(verifiedCortesiaCode)}`;
        btnViewCortesiaInline.classList.remove('is-hidden');
      }
      cortesiaStatusEl.textContent = '';
      cortesiaStatusEl.className = 'cortesia-status-msg is-hidden';
      mainFieldsWrap.classList.remove('is-hidden');
    } catch {
      verifiedCortesiaCode = '';
      verifiedCortesiaData = null;
      mainFieldsWrap.classList.add('is-hidden');
      cortesiaStatusEl.textContent = 'Erro ao consultar o código. Tente novamente.';
      cortesiaStatusEl.className = 'cortesia-status-msg is-error';
    } finally {
      isSearchingCortesia = false;
      btnBuscarCortesia.disabled = false;
    }
  }

  if (btnBuscarCortesia) {
    btnBuscarCortesia.addEventListener('click', lookupCortesiaCode);
  }

  if (cortesiaCodeInput) {
    cortesiaCodeInput.addEventListener('input', () => {
      const clean = cortesiaCodeInput.value.replace(/\D/g, '').slice(0, 16);
      if (cortesiaCodeInput.value !== clean) {
        cortesiaCodeInput.value = clean;
      }
      setGroupError('group-resPubCortesiaCode', false);
      if (verifiedCortesiaCode && clean !== verifiedCortesiaCode) {
        verifiedCortesiaCode = '';
        verifiedCortesiaData = null;
        if (btnViewCortesiaInline) btnViewCortesiaInline.classList.add('is-hidden');
        mainFieldsWrap.classList.add('is-hidden');
        cortesiaStatusEl.className = 'cortesia-status-msg is-hidden';
      }
    });
    cortesiaCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        lookupCortesiaCode();
      }
    });
  }

  tipoSelect.addEventListener('change', syncAniversarioVisibility);
  syncAniversarioVisibility();

  function closeAndRedirect() {
    modal.classList.add('is-hidden');
    window.location.href = '/';
  }

  btnCloseModal.addEventListener('click', closeAndRedirect);
  if (btnCloseModalX) {
    btnCloseModalX.addEventListener('click', closeAndRedirect);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusEl.textContent = '';
    statusEl.className = 'form-status-msg';

    const now = Date.now();
    if (isSubmitting || submitBtn.disabled || (now - lastSubmitAt < 5000)) {
      statusEl.textContent = 'Aguarde alguns segundos antes de tentar novamente.';
      statusEl.classList.add('is-error');
      return;
    }

    const tipo = tipoSelect.value;

    if (tipo === 'Cortesia' && !verifiedCortesiaCode) {
      setGroupError('group-resPubCortesiaCode', true, 'Busque e valide o código da cortesia antes de continuar.');
      return;
    }

    if (tipo === 'Cortesia' && verifiedCortesiaData) {
      nameInput.value = verifiedCortesiaData.nome || nameInput.value;
      if (verifiedCortesiaData.telefone) {
        phoneInput.value = verifiedCortesiaData.telefone;
        applyPhoneMask();
      }
      setIdentityLocked(true);
    }

    const nome = nameInput.value.trim();
    const phoneDigits = phoneInput.value.replace(/\D/g, '');
    const sexo = sexoSelect.value;
    const perfil = perfilSelect.value;
    const dataVal = dataInput.value;
    const horario = horarioInput.value;
    const pessoas = Number(pessoasInput.value);
    const observacoes = obsInput.value.trim();

    let valid = true;

    if (!nome || !SAFE_NAME_RE.test(nome) || INJECTION_RE.test(nome)) {
      setGroupError('group-resPubName', true);
      valid = false;
    } else {
      setGroupError('group-resPubName', false);
    }

    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      setGroupError('group-resPubPhone', true);
      valid = false;
    } else {
      setGroupError('group-resPubPhone', false);
    }

    if (tipo === 'Aniversário') {
      if (!sexo) {
        setGroupError('group-resPubSexo', true);
        valid = false;
      } else {
        setGroupError('group-resPubSexo', false);
      }

      if (!perfil) {
        setGroupError('group-resPubPerfil', true);
        valid = false;
      } else {
        setGroupError('group-resPubPerfil', false);
      }
    }

    const parsedDate = dataVal ? new Date(`${dataVal}T00:00:00`) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate < todayZero) {
      setGroupError('group-resPubData', true, 'Escolha uma data igual ou posterior a hoje.');
      valid = false;
    } else if (isDateBlocked(dataVal)) {
      const reason = blockedDatesMap.get(dataVal);
      setGroupError('group-resPubData', true, reason || 'Esta data está bloqueada para novas reservas.');
      valid = false;
    } else if (!isTimeAvailableForDate(dataVal, horario)) {
      setGroupError('group-resPubData', true, 'Reservas exigem no mínimo 2 horas de antecedência.');
      valid = false;
    } else {
      setGroupError('group-resPubData', false);
    }

    if (tipo !== 'Cortesia') {
      if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 150) {
        setGroupError('group-resPubPessoas', true);
        valid = false;
      } else {
        setGroupError('group-resPubPessoas', false);
      }
    }

    if (INJECTION_RE.test(observacoes)) {
      statusEl.textContent = 'Foram detectados caracteres não permitidos nas observações.';
      statusEl.classList.add('is-error');
      valid = false;
    }

    if (!valid) return;

    isSubmitting = true;
    lastSubmitAt = now;
    submitBtn.disabled = true;
    const btnText = submitBtn.querySelector('span');
    if (btnText) btnText.textContent = 'Enviando...';

    try {
      const res = await fetch('/api/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome,
          telefone: phoneDigits,
          tipo,
          codigoCortesia: tipo === 'Cortesia' ? verifiedCortesiaCode : '',
          sexo: tipo === 'Aniversário' ? sexo : '',
          perfil: tipo === 'Aniversário' ? perfil : '',
          data: dataVal,
          horario,
          pessoas: tipo === 'Cortesia' ? 1 : pessoas,
          observacoes,
          website_url: honeypotInput ? honeypotInput.value : ''
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Erro ao enviar solicitação.');
      }

      const createdCodigo = String(data.codigo || '').trim();
      if (createdCodigo) {
        window.location.href = `/reserva/${encodeURIComponent(createdCodigo)}`;
        return;
      }

      modalCode.textContent = `#${data.codigo || '0000'}`;
      if (modalNome) modalNome.textContent = nome;
      if (modalTipo) modalTipo.textContent = tipo;
      if (modalData) {
        const [y, m, d] = dataVal.split('-');
        modalData.textContent = d && m && y ? `${d}/${m}/${y}` : dataVal;
      }
      if (modalHora) modalHora.textContent = horario;
      if (modalPessoasItem) {
        modalPessoasItem.classList.toggle('is-hidden', tipo === 'Cortesia');
      }
      if (modalPessoas) modalPessoas.textContent = `${pessoas} pessoa(s)`;

      modal.classList.remove('is-hidden');
      syncSiteModalLock();
      form.reset();
      verifiedCortesiaCode = '';
      verifiedCortesiaData = null;
      setIdentityLocked(false);
      pessoasInput.value = '1';
      const defaultAfterReset = getDefaultValidDateStr();
      const timesAfterReset = getAvailableTimesForDate(defaultAfterReset);
      setDateValue(defaultAfterReset);
      setTimeValue(timesAfterReset.includes('19:00') ? '19:00' : (timesAfterReset[0] || '19:00'));
      syncAniversarioVisibility();
    } catch (err) {
      statusEl.textContent = err.message || 'Não foi possível enviar sua reserva. Tente novamente.';
      statusEl.classList.add('is-error');
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      if (btnText) btnText.textContent = 'Solicitar Reserva';
    }
  });

  function applyQueryPrefill() {
    const params = new URLSearchParams(window.location.search);
    const qTipo = (params.get('tipo') || '').trim();
    const qCodigo = (params.get('codigo') || '').replace(/\D/g, '').slice(0, 16);
    const qNome = (params.get('nome') || '').trim();
    const qTelefone = (params.get('telefone') || '').replace(/\D/g, '').slice(0, 11);

    if (qNome && nameInput) {
      nameInput.value = qNome;
      setGroupError('group-resPubName', false);
    }

    if (qTelefone && phoneInput) {
      phoneInput.value = qTelefone;
      applyPhoneMask();
      setGroupError('group-resPubPhone', false);
    }

    if (qTipo === 'Cortesia' || qCodigo) {
      tipoSelect.value = 'Cortesia';
      tipoSelect.dispatchEvent(new Event('change'));

      if (qCodigo && cortesiaCodeInput) {
        cortesiaCodeInput.value = qCodigo;
        lookupCortesiaCode();
      }
    }
  }

  async function loadPublicBlockedDates() {
    try {
      const res = await fetch('/api/reservas?action=blocked-dates');
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success || !Array.isArray(payload.datas)) return;

      blockedDatesMap.clear();
      payload.datas.forEach((item) => {
        if (item && item.data) {
          blockedDatesMap.set(item.data, item.motivo || '');
        }
      });

      if (isDateBlocked(selectedDateStr)) {
        const nextValid = getDefaultValidDateStr();
        setDateValue(nextValid);
      }
      if (iosDateModal && !iosDateModal.classList.contains('is-hidden')) {
        renderIosCalendar();
      }
    } catch {
      // Silencioso: validação no backend/RPC garante integridade mesmo sem resposta prévia
    }
  }

  applyQueryPrefill();
  loadPublicBlockedDates();

  if (btnPrintReservaModal) {
    btnPrintReservaModal.addEventListener('click', () => {
      document.body.classList.add('is-printing-reserva-modal');
      window.print();
    });
  }

  window.addEventListener('afterprint', () => {
    document.body.classList.remove('is-printing-reserva-modal');
  });
})();
