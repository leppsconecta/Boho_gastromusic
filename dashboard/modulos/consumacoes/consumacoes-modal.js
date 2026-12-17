(function () {
  'use strict';

  function init(deps) {
    const {
      state,
      service,
      constants,
      helpers,
      callbacks
    } = deps;

    const {
      STATUS_OPTIONS,
      STATUS_LABELS,
      MONTH_SHORT_NAMES,
      MONTH_FULL_NAMES
    } = constants;

    const {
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
    } = helpers;

    const {
      renderAll,
      persistConsumacaoPatch,
      loadPesquisas,
      loadHistorico,
      loadReservasForPrint,
      setPageOne,
      buildPrintDevFooterText,
      getReservasForDate,
      getConsumacoesForDate,
      buildPrintReservasSection,
      buildPrintConsumacoesSection
    } = callbacks;

    // Estado interno dos modais
    let editingConsumacaoId = null;
    let viewingDetailId = null;
    let viewingDescId = null;
    let viewingUsoId = null;
    let forwardingConsumacaoId = null;
    let selectedPersonId = null;
    let selectedPersonName = '';
    let forwardSearchTerm = '';
    let historySearchTerm = '';
    let draftRecorrencia = null;

    let recModalTab = 'datas';
    let recCalYear = new Date().getFullYear();
    let recCalMonth = new Date().getMonth();
    let recDatesMap = {};
    let recPickerYear = new Date().getFullYear();
    let recSelectedMonths = [];
    let recMensalQty = 4;

    const selectedBeneficioProdutos = new Set();

    const CARDAPIO_VOUCHER_ITEMS = [
      { id: 'the-boss-burger', nome: 'The Boss Burger' },
      { id: 'boss-smash', nome: 'Boss Smash' },
      { id: 'cheddar-bacon', nome: 'Cheddar & Bacon' },
      { id: 'costela-defumada', nome: 'Costela Defumada' },
      { id: 'frango-crispy', nome: 'Frango Crispy' },
      { id: 'batata-rustica', nome: 'Batata Rústica' },
      { id: 'aneis-cebola', nome: 'Anéis de Cebola' },
      { id: 'refrigerante-lata', nome: 'Refrigerante Lata' },
      { id: 'suco-natural', nome: 'Suco Natural' },
      { id: 'chopp-artesanal', nome: 'Chopp Artesanal' },
      { id: 'brownie-sorvete', nome: 'Brownie com Sorvete' }
    ];

    // DOM — Botões de abertura na toolbar
    const btnOpenHistoryDrawer = document.getElementById('btnOpenHistoryDrawer');
    const btnOpenPrintListModal = document.getElementById('btnOpenPrintListModal');
    const btnOpenNewConsumacao = document.getElementById('btnOpenNewConsumacao');

    // DOM — Modal Nova / Editar Consumação
    const consumacaoModalBackdrop = document.getElementById('consumacaoModalBackdrop');
    const consumacaoModalTitle = document.getElementById('consumacaoModalTitle');
    const btnCloseConsumacaoModal = document.getElementById('btnCloseConsumacaoModal');
    const btnCancelConsumacaoModal = document.getElementById('btnCancelConsumacaoModal');
    const consumacaoForm = document.getElementById('consumacaoForm');
    const consNomeInput = document.getElementById('consNome');
    const consCodigoInput = document.getElementById('consCodigo');
    const consEventoInput = document.getElementById('consEvento');
    const consStatusSelect = document.getElementById('consStatus');
    const consValidadeInput = document.getElementById('consValidade');
    const consDescricaoInput = document.getElementById('consDescricao');
    const consModalidadeSelect = document.getElementById('consModalidade');
    const consValorField = document.getElementById('consValorField');
    const consValorTotalInput = document.getElementById('consValorTotal');
    const consProdutosField = document.getElementById('consProdutosField');
    const consProdutosSearchInput = document.getElementById('consProdutosSearch');
    const consProdutosListEl = document.getElementById('consProdutosList');
    const consumacaoFormMsg = document.getElementById('consumacaoFormMsg');
    const recorrenteSummaryBar = document.getElementById('recorrenteSummaryBar');
    const recorrenteSummaryText = document.getElementById('recorrenteSummaryText');
    const btnClearRecorrente = document.getElementById('btnClearRecorrente');
    const btnConfigRecorrente = document.getElementById('btnConfigRecorrente');

    // DOM — Modal Configurar Recorrência
    const recorrenteModalBackdrop = document.getElementById('recorrenteModalBackdrop');
    const btnCloseRecorrenteModal = document.getElementById('btnCloseRecorrenteModal');
    const btnCancelRecorrenteModal = document.getElementById('btnCancelRecorrenteModal');
    const recorrenteForm = document.getElementById('recorrenteForm');
    const recTabButtons = document.querySelectorAll('[data-rec-tab]');
    const recPanelDatas = document.getElementById('recPanelDatas');
    const recPanelMensal = document.getElementById('recPanelMensal');

    const recCalMonthTitle = document.getElementById('recCalMonthTitle');
    const btnRecCalPrev = document.getElementById('btnRecCalPrev');
    const btnRecCalNext = document.getElementById('btnRecCalNext');
    const recMiniCalGrid = document.getElementById('recMiniCalGrid');
    const recDatesList = document.getElementById('recDatesList');

    const recYearSelect = document.getElementById('recYearSelect');
    const btnRecPrevYear = document.getElementById('btnRecPrevYear');
    const btnRecNextYear = document.getElementById('btnRecNextYear');
    const recMonthsGrid = document.getElementById('recMonthsGrid');
    const btnRecMensalDec = document.getElementById('btnRecMensalDec');
    const btnRecMensalInc = document.getElementById('btnRecMensalInc');
    const recMensalQtyVal = document.getElementById('recMensalQtyVal');

    const recLiveSummary = document.getElementById('recLiveSummary');
    const recorrenteFormMsg = document.getElementById('recorrenteFormMsg');

    // DOM — Modal Detalhes da Consumação
    const detailModalBackdrop = document.getElementById('detailModalBackdrop');
    const btnCloseDetailModal = document.getElementById('btnCloseDetailModal');
    const btnDetailEdit = document.getElementById('btnDetailEdit');
    const btnDetailClose = document.getElementById('btnDetailClose');
    const detailCliente = document.getElementById('detailCliente');
    const detailCodigo = document.getElementById('detailCodigo');
    const detailCriadoEm = document.getElementById('detailCriadoEm');
    const detailCodContato = document.getElementById('detailCodContato');
    const detailEvento = document.getElementById('detailEvento');
    const detailValidade = document.getElementById('detailValidade');
    const detailStatus = document.getElementById('detailStatus');
    const detailRecorrenteBlock = document.getElementById('detailRecorrenteBlock');
    const detailRecorrenteText = document.getElementById('detailRecorrenteText');
    const detailDescricao = document.getElementById('detailDescricao');

    // DOM — Modal Informações (Benefícios e Descrição)
    const descModalBackdrop = document.getElementById('descModalBackdrop');
    const infoBeneficioContent = document.getElementById('infoBeneficioContent');
    const descModalContent = document.getElementById('descModalContent');
    const btnCloseDescModal = document.getElementById('btnCloseDescModal');
    const btnDescOk = document.getElementById('btnDescOk');

    // DOM — Modal Consumos da Recorrência
    const usoRecorrenciaModalBackdrop = document.getElementById('usoRecorrenciaModalBackdrop');
    const btnCloseUsoModal = document.getElementById('btnCloseUsoModal');
    const btnUsoOk = document.getElementById('btnUsoOk');
    const usoRecCliente = document.getElementById('usoRecCliente');
    const usoRecResumo = document.getElementById('usoRecResumo');
    const usoRecMensalInfo = document.getElementById('usoRecMensalInfo');
    const usoRecNotice = document.getElementById('usoRecNotice');
    const usoRecList = document.getElementById('usoRecList');

    // DOM — Modal Notificar / Enviar Consumação
    const forwardModalBackdrop = document.getElementById('forwardModalBackdrop');
    const btnCloseForwardModal = document.getElementById('btnCloseForwardModal');
    const btnCancelForwardModal = document.getElementById('btnCancelForwardModal');
    const forwardStepSelect = document.getElementById('forwardStepSelect');
    const forwardStepCompose = document.getElementById('forwardStepCompose');
    const forwardConsumacaoTitle = document.getElementById('forwardConsumacaoTitle');
    const forwardConsumacaoCode = document.getElementById('forwardConsumacaoCode');
    const forwardSearchInput = document.getElementById('forwardSearchInput');
    const forwardPeopleList = document.getElementById('forwardPeopleList');
    const forwardPhoneInput = document.getElementById('forwardPhoneInput');
    const forwardSelectMsg = document.getElementById('forwardSelectMsg');
    const btnContinueForward = document.getElementById('btnContinueForward');
    const forwardEditPhone = document.getElementById('forwardEditPhone');
    const forwardMessageText = document.getElementById('forwardMessageText');
    const forwardComposeMsg = document.getElementById('forwardComposeMsg');
    const btnForwardBack = document.getElementById('btnForwardBack');

    // DOM — Drawer Histórico
    const historyDrawerBackdrop = document.getElementById('historyDrawerBackdrop');
    const btnCloseHistoryDrawer = document.getElementById('btnCloseHistoryDrawer');
    const historySearchInput = document.getElementById('historySearchInput');
    const historyList = document.getElementById('historyList');

    // DOM — Histórico Drawer

    // =========================================================================
    // Bloqueio de scroll/fundo para modais e drawers
    // =========================================================================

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
    // Benefícios (Modalidade / Produtos)
    // =========================================================================

    function renderBeneficioProdutosList() {
      if (!consProdutosListEl) return;
      const term = normalizeText(consProdutosSearchInput ? consProdutosSearchInput.value : '');
      consProdutosListEl.textContent = '';
      CARDAPIO_VOUCHER_ITEMS
        .filter((item) => !term || normalizeText(item.nome).includes(term))
        .forEach((item) => {
          const label = document.createElement('label');
          label.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;padding:3px 4px;';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = selectedBeneficioProdutos.has(item.id);
          cb.addEventListener('change', () => {
            if (cb.checked) selectedBeneficioProdutos.add(item.id);
            else selectedBeneficioProdutos.delete(item.id);
          });
          const span = document.createElement('span');
          span.textContent = item.nome;
          label.appendChild(cb);
          label.appendChild(span);
          consProdutosListEl.appendChild(label);
        });
    }

    function syncBeneficioModalidadeUI() {
      if (!consModalidadeSelect) return;
      const mod = consModalidadeSelect.value || 'livre';
      if (consValorField) consValorField.classList.toggle('is-hidden', mod !== 'valor');
      if (consProdutosField) consProdutosField.classList.toggle('is-hidden', mod !== 'produtos');
      if (mod === 'produtos') renderBeneficioProdutosList();
    }

    function parseBrlCurrencyInput(raw) {
      const cleaned = String(raw || '').replace(/[^\d.,]/g, '').trim();
      if (!cleaned) return 0;

      const lastComma = cleaned.lastIndexOf(',');
      const lastDot = cleaned.lastIndexOf('.');
      let normalized = cleaned;

      if (lastComma !== -1 && lastDot !== -1) {
        if (lastComma > lastDot) {
          normalized = cleaned.replace(/\./g, '').replace(',', '.');
        } else {
          normalized = cleaned.replace(/,/g, '');
        }
      } else if (lastComma !== -1) {
        const after = cleaned.slice(lastComma + 1);
        if (after.length <= 2) {
          normalized = cleaned.replace(/\./g, '').replace(',', '.');
        } else {
          normalized = cleaned.replace(/,/g, '');
        }
      } else if (lastDot !== -1) {
        const after = cleaned.slice(lastDot + 1);
        if (after.length > 2) {
          normalized = cleaned.replace(/\./g, '');
        }
      }

      const num = parseFloat(normalized);
      return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
    }

    function buildRegraBeneficioFromForm() {
      const mod = consModalidadeSelect ? consModalidadeSelect.value : 'livre';
      if (mod === 'valor') {
        const val = parseBrlCurrencyInput(consValorTotalInput ? consValorTotalInput.value : '');
        return { modalidade: 'valor', valor_total: val };
      }
      if (mod === 'produtos') {
        const itens = CARDAPIO_VOUCHER_ITEMS
          .filter((i) => selectedBeneficioProdutos.has(i.id))
          .map((i) => ({ id: i.id, nome: i.nome, qtd: 1 }));
        return { modalidade: 'produtos', itens };
      }
      return { modalidade: 'livre' };
    }

    function restoreRegraBeneficioToForm(regra) {
      selectedBeneficioProdutos.clear();
      if (consProdutosSearchInput) consProdutosSearchInput.value = '';
      if (!regra || typeof regra !== 'object' || !regra.modalidade) {
        if (consModalidadeSelect) consModalidadeSelect.value = 'livre';
        if (consValorTotalInput) consValorTotalInput.value = '';
        syncBeneficioModalidadeUI();
        return;
      }
      const mod = regra.modalidade;
      if (consModalidadeSelect) consModalidadeSelect.value = mod;
      if (consValorTotalInput) {
        const num = Number(regra.valor_total);
        consValorTotalInput.value =
          mod === 'valor' && Number.isFinite(num) && num > 0
            ? num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : '';
      }
      if (mod === 'produtos' && Array.isArray(regra.itens)) {
        regra.itens.forEach((it) => {
          if (it && it.id) selectedBeneficioProdutos.add(it.id);
        });
      }
      syncBeneficioModalidadeUI();
    }

    function formatRegraBeneficio(regra) {
      if (!regra || typeof regra !== 'object' || !regra.modalidade || regra.modalidade === 'livre') {
        return 'Uso Livre';
      }
      if (regra.modalidade === 'valor') {
        const val = Number(regra.valor_total || 0);
        const formatted = val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        return `Valor de Consumo: ${formatted}`;
      }
      if (regra.modalidade === 'produtos') {
        const itens = Array.isArray(regra.itens) ? regra.itens : [];
        if (!itens.length) return 'Produtos do Cardápio (nenhum item selecionado)';
        const nomes = itens.map((i) => {
          const qtd = Number(i.qtd || 1);
          const nome = i.nome || i.id || 'Item';
          return qtd > 1 ? `${qtd}x ${nome}` : nome;
        });
        return `Produtos do Cardápio: ${nomes.join(', ')}`;
      }
      return 'Uso Livre';
    }

    // =========================================================================
    // Modal Nova / Editar Consumação
    // =========================================================================

    function setFormFeedback(message) {
      if (!message) {
        consumacaoFormMsg.textContent = '';
        consumacaoFormMsg.classList.add('is-hidden');
        return;
      }
      consumacaoFormMsg.textContent = message;
      consumacaoFormMsg.classList.remove('is-hidden');
    }

    function syncValidadeWithRecorrencia() {
      if (draftRecorrencia && draftRecorrencia.modo === 'mensal') {
        consValidadeInput.value = '';
        consValidadeInput.disabled = true;
        consValidadeInput.required = false;
        return;
      }

      consValidadeInput.disabled = false;
      consValidadeInput.required = true;

      if (draftRecorrencia && draftRecorrencia.modo === 'datas') {
        const datas = draftRecorrencia.datas || [];
        if (datas.length) {
          const last = datas[datas.length - 1];
          consValidadeInput.value = typeof last === 'string' ? last : last.dateKey;
        }
        return;
      }

      if (!consValidadeInput.value) {
        consValidadeInput.value = toDateKeyLocal(new Date());
      }
    }

    function syncRecorrenteSummaryBar() {
      recorrenteSummaryBar.classList.remove('is-hidden');
      recorrenteSummaryText.textContent = formatRecorrenciaSummary(draftRecorrencia);
      btnClearRecorrente.classList.toggle('is-hidden', !draftRecorrencia);
      syncValidadeWithRecorrencia();
    }

    function openConsumacaoModal(consumacaoId) {
      editingConsumacaoId = consumacaoId || null;
      setFormFeedback('');
      const todayKey = toDateKeyLocal(new Date());
      consValidadeInput.min = todayKey;

      if (editingConsumacaoId) {
        const item = state.consumacoes.find((c) => c.id === editingConsumacaoId);
        if (!item) return;

        consumacaoModalTitle.textContent = 'Editar Voucher';
        consNomeInput.value = item.nome;
        consCodigoInput.value = item.codigo;
        consEventoInput.value = item.evento || '';
        consStatusSelect.value = item.status;
        consValidadeInput.value = item.validade || '';
        consDescricaoInput.value = item.descricao || '';
        restoreRegraBeneficioToForm(item.regraBeneficio);
        draftRecorrencia = cloneRecorrencia(item.recorrencia);
      } else {
        consumacaoModalTitle.textContent = 'Novo Voucher';
        consumacaoForm.reset();
        consStatusSelect.value = 'pendente';
        restoreRegraBeneficioToForm(null);
        draftRecorrencia = null;
        const now = new Date();
        consValidadeInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      }

      syncRecorrenteSummaryBar();
      consumacaoModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
      consNomeInput.focus();
    }

    function closeConsumacaoModal() {
      consumacaoModalBackdrop.classList.remove('is-open');
      editingConsumacaoId = null;
      draftRecorrencia = null;
      setFormFeedback('');
      syncRecorrenteSummaryBar();
      syncGlobalModalLock();
    }

    // =========================================================================
    // Modal Configurar Recorrência
    // =========================================================================

    function joinListPt(items) {
      if (items.length <= 1) return items[0] || '';
      if (items.length === 2) return `${items[0]} e ${items[1]}`;
      return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
    }

    function computeRecorrenciaSummaryData() {
      if (recModalTab === 'datas') {
        const keys = Object.keys(recDatesMap).sort();
        if (!keys.length) {
          return { valid: false, total: 0, text: 'selecione ao menos uma data.' };
        }
        const parts = keys.map((k) => formatShortDate(k));
        const total = keys.length;
        return {
          valid: true,
          total,
          text: `${joinListPt(parts)} · ${total} ${total === 1 ? 'uso' : 'usos'} no total`
        };
      }

      if (!recSelectedMonths.length) {
        return { valid: false, total: 0, text: 'selecione ao menos um mês.' };
      }

      const sortedMonths = [...recSelectedMonths].sort((a, b) => a - b);
      const monthsText = sortedMonths.map((m) => `${MONTH_SHORT_NAMES[m]}/${recPickerYear}`).join(', ');
      const total = recMensalQty * sortedMonths.length;
      return {
        valid: true,
        total,
        text: `${recMensalQty} ${recMensalQty === 1 ? 'uso' : 'usos'}/mês em ${monthsText} · ${total} ${total === 1 ? 'uso' : 'usos'} no total`
      };
    }

    function updateLiveSummary() {
      const data = computeRecorrenciaSummaryData();
      recLiveSummary.replaceChildren();
      const strong = document.createElement('strong');
      strong.textContent = 'Resumo: ';
      recLiveSummary.append(strong, document.createTextNode(data.text));
    }

    function switchRecTab(tab) {
      recModalTab = tab;
      recTabButtons.forEach((btn) => {
        const active = btn.dataset.recTab === tab;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      recPanelDatas.classList.toggle('is-hidden', tab !== 'datas');
      recPanelMensal.classList.toggle('is-hidden', tab !== 'mensal');
      clearMsg(recorrenteFormMsg);
      updateLiveSummary();
    }

    function renderRecMiniCalendar() {
      recCalMonthTitle.textContent = `${MONTH_FULL_NAMES[recCalMonth]} ${recCalYear}`;
      recMiniCalGrid.replaceChildren();

      const firstDay = new Date(recCalYear, recCalMonth, 1).getDay();
      const daysInMonth = new Date(recCalYear, recCalMonth + 1, 0).getDate();
      const todayKey = toDateKeyLocal(new Date());

      for (let i = 0; i < firstDay; i++) {
        const emptyBtn = document.createElement('button');
        emptyBtn.type = 'button';
        emptyBtn.className = 'rec-mini-day is-outside';
        emptyBtn.disabled = true;
        emptyBtn.textContent = '';
        recMiniCalGrid.appendChild(emptyBtn);
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = `${recCalYear}-${String(recCalMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isPast = dateKey < todayKey;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rec-mini-day tabular';
        if (isPast) {
          btn.classList.add('is-outside');
          btn.disabled = true;
        }
        if (dateKey === todayKey) btn.classList.add('is-today');
        if (Object.prototype.hasOwnProperty.call(recDatesMap, dateKey)) {
          btn.classList.add('is-selected');
        }
        btn.textContent = String(day);
        btn.addEventListener('click', () => {
          if (Object.prototype.hasOwnProperty.call(recDatesMap, dateKey)) {
            delete recDatesMap[dateKey];
          } else {
            recDatesMap[dateKey] = 1;
          }
          renderRecMiniCalendar();
          renderRecDatesList();
          updateLiveSummary();
        });
        recMiniCalGrid.appendChild(btn);
      }
    }

    function renderRecDatesList() {
      const keys = Object.keys(recDatesMap).sort();
      recDatesList.replaceChildren();

      if (!keys.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'Clique no calendário para adicionar datas.';
        recDatesList.appendChild(empty);
        return;
      }

      keys.forEach((dateKey) => {
        const row = document.createElement('div');
        row.className = 'rec-item-row';

        const labelWrap = document.createElement('div');
        labelWrap.className = 'rec-item-label tabular';
        const dateSpan = document.createElement('span');
        dateSpan.textContent = formatShortDate(dateKey);
        const wdSpan = document.createElement('span');
        wdSpan.className = 'rec-item-sub';
        wdSpan.textContent = getWeekdayFromDateKey(dateKey);
        labelWrap.append(dateSpan, wdSpan);

        const controls = document.createElement('div');
        controls.className = 'rec-item-controls';

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'rec-remove-btn';
        removeBtn.textContent = '×';
        removeBtn.setAttribute('aria-label', `Remover ${formatShortDate(dateKey)}`);
        removeBtn.addEventListener('click', () => {
          delete recDatesMap[dateKey];
          renderRecMiniCalendar();
          renderRecDatesList();
          updateLiveSummary();
        });

        controls.appendChild(removeBtn);
        row.append(labelWrap, controls);
        recDatesList.appendChild(row);
      });
    }

    function populateRecYearSelect() {
      const currentYear = new Date().getFullYear();
      const maxYear = Math.max(currentYear + 5, recPickerYear);
      recYearSelect.replaceChildren();
      for (let y = currentYear; y <= maxYear; y++) {
        const opt = document.createElement('option');
        opt.value = String(y);
        opt.textContent = String(y);
        if (y === recPickerYear) opt.selected = true;
        recYearSelect.appendChild(opt);
      }
      btnRecPrevYear.disabled = recPickerYear <= currentYear;
    }

    function renderRecMonthsGrid() {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();

      if (recPickerYear < currentYear) recPickerYear = currentYear;
      if (recPickerYear === currentYear) {
        recSelectedMonths = recSelectedMonths.filter((m) => m >= currentMonth);
      }

      populateRecYearSelect();
      recMonthsGrid.replaceChildren();

      MONTH_SHORT_NAMES.forEach((label, idx) => {
        const isPastMonth = recPickerYear === currentYear && idx < currentMonth;
        const checked = !isPastMonth && recSelectedMonths.includes(idx);
        const itemLabel = document.createElement('label');
        itemLabel.className = `month-check-item${checked ? ' is-checked' : ''}`;

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = String(idx);
        checkbox.checked = checked;
        checkbox.disabled = isPastMonth;
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) {
            if (!recSelectedMonths.includes(idx)) recSelectedMonths.push(idx);
          } else {
            recSelectedMonths = recSelectedMonths.filter((m) => m !== idx);
          }
          itemLabel.classList.toggle('is-checked', checkbox.checked);
          updateLiveSummary();
        });

        const span = document.createElement('span');
        span.textContent = label;
        itemLabel.append(checkbox, span);
        recMonthsGrid.appendChild(itemLabel);
      });
    }

    function openRecorrenteModal() {
      clearMsg(recorrenteFormMsg);
      const now = new Date();

      recCalYear = now.getFullYear();
      recCalMonth = now.getMonth();

      if (draftRecorrencia && draftRecorrencia.modo === 'datas') {
        recModalTab = 'datas';
        recDatesMap = {};
        (draftRecorrencia.datas || []).forEach((d) => {
          const key = typeof d === 'string' ? d : d.dateKey;
          recDatesMap[key] = 1;
        });
        recPickerYear = now.getFullYear();
        recSelectedMonths = [];
        recMensalQty = 4;
      } else if (draftRecorrencia && draftRecorrencia.modo === 'mensal') {
        recModalTab = 'mensal';
        recPickerYear = draftRecorrencia.ano || now.getFullYear();
        recSelectedMonths = [...(draftRecorrencia.meses || [now.getMonth()])];
        recMensalQty = draftRecorrencia.livreQty || 4;
        recDatesMap = {};
      } else {
        recModalTab = 'datas';
        recDatesMap = {};
        recPickerYear = now.getFullYear();
        recSelectedMonths = [];
        recMensalQty = 4;
      }

      recMensalQtyVal.textContent = String(recMensalQty);
      renderRecMiniCalendar();
      renderRecDatesList();
      renderRecMonthsGrid();
      switchRecTab(recModalTab);

      recorrenteModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
    }

    function closeRecorrenteModal() {
      recorrenteModalBackdrop.classList.remove('is-open');
      clearMsg(recorrenteFormMsg);
      syncGlobalModalLock();
    }

    // =========================================================================
    // Modal Detalhes e Modal Informações
    // =========================================================================

    function openDetailModal(consumacaoId) {
      const item = state.consumacoes.find((c) => c.id === consumacaoId);
      if (!item) return;

      viewingDetailId = item.id;
      detailCliente.textContent = item.nome;
      detailCodigo.textContent = item.codigoConsumacao ? `#${item.codigoConsumacao}` : '—';
      detailCriadoEm.textContent = item.criadoEm || '—';
      detailCodContato.textContent = item.codigo || '—';
      detailEvento.textContent = item.evento || '—';
      detailValidade.textContent = formatDisplayDate(item.validade);
      detailStatus.textContent = STATUS_LABELS[item.status] || item.status;
      detailStatus.className = `consumacao-detail-value is-${item.status}`;

      if (item.recorrencia) {
        detailRecorrenteText.textContent = formatRecorrenciaSummary(item.recorrencia);
        detailRecorrenteBlock.classList.remove('is-hidden');
      } else {
        detailRecorrenteText.textContent = '—';
        detailRecorrenteBlock.classList.add('is-hidden');
      }

      detailDescricao.textContent = item.descricao && item.descricao.trim()
        ? item.descricao
        : 'Sem descrição cadastrada.';

      detailModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
    }

    function closeDetailModal() {
      detailModalBackdrop.classList.remove('is-open');
      viewingDetailId = null;
      syncGlobalModalLock();
    }

    function openDescModal(consumacaoId) {
      const item = state.consumacoes.find((c) => c.id === consumacaoId);
      if (!item) return;

      viewingDescId = item.id;
      if (infoBeneficioContent) {
        infoBeneficioContent.textContent = formatRegraBeneficio(item.regraBeneficio);
      }
      descModalContent.textContent = item.descricao && item.descricao.trim()
        ? item.descricao
        : 'Sem descrição cadastrada.';

      descModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
    }

    function closeDescModal() {
      descModalBackdrop.classList.remove('is-open');
      viewingDescId = null;
      syncGlobalModalLock();
    }

    // =========================================================================
    // Modal Consumos da Recorrência e Mensal
    // =========================================================================

    function renderUsoModalList(item) {
      const slots = getRecorrenciaSlots(item.recorrencia);
      if (!Array.isArray(item.usosConsumidos)) item.usosConsumidos = [];

      const usedCount = slots.filter((s) => item.usosConsumidos.includes(s.id)).length;
      usoRecResumo.textContent = `${usedCount}/${slots.length} consumidos`;
      usoRecList.replaceChildren();

      if (!slots.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'Nenhum uso configurado.';
        usoRecList.appendChild(empty);
        return;
      }

      slots.forEach((slot) => {
        const isUsed = item.usosConsumidos.includes(slot.id);
        const row = document.createElement('div');
        row.className = `rec-usage-item${isUsed ? ' is-used' : ''}`;

        const labelSpan = document.createElement('span');
        labelSpan.className = 'rec-usage-label tabular';
        labelSpan.textContent = slot.label;

        const slotSelect = document.createElement('select');
        slotSelect.className = `status-select is-table-pill ${isUsed ? 'is-utilizado' : 'is-consumacao-pendente'}`;
        slotSelect.setAttribute('aria-label', `Status de ${slot.label}`);

        const optPendente = document.createElement('option');
        optPendente.value = 'pendente';
        optPendente.textContent = 'Pendente';
        if (!isUsed) optPendente.selected = true;

        const optConsumido = document.createElement('option');
        optConsumido.value = 'consumido';
        optConsumido.textContent = 'Consumido';
        if (isUsed) optConsumido.selected = true;

        slotSelect.append(optPendente, optConsumido);
        slotSelect.addEventListener('change', () => {
          const nextUsos = slotSelect.value === 'consumido'
            ? (item.usosConsumidos.includes(slot.id) ? item.usosConsumidos.slice() : [...item.usosConsumidos, slot.id])
            : item.usosConsumidos.filter((id) => id !== slot.id);

          const updatedUsedCount = slots.filter((s) => nextUsos.includes(s.id)).length;
          let nextStatus = item.status;
          if (updatedUsedCount === slots.length && slots.length > 0) {
            nextStatus = 'utilizado';
            usoRecNotice.classList.add('is-hidden');
          } else if (item.status === 'utilizado') {
            nextStatus = 'pendente';
          }

          const prevStatus = item.status;
          persistConsumacaoPatch(
            item.id,
            { status: nextStatus, usos_consumidos: nextUsos },
            () => {
              item.usosConsumidos = nextUsos;
              if (nextStatus !== prevStatus) {
                if (Object.prototype.hasOwnProperty.call(state.counts, prevStatus)) {
                  state.counts[prevStatus] = Math.max(0, (state.counts[prevStatus] || 0) - 1);
                }
                if (Object.prototype.hasOwnProperty.call(state.counts, nextStatus)) {
                  state.counts[nextStatus] = (state.counts[nextStatus] || 0) + 1;
                }
                item.status = nextStatus;
              }
              renderUsoModalList(item);
            },
            () => {
              renderUsoModalList(item);
            }
          );
        });

        row.append(labelSpan, slotSelect);
        usoRecList.appendChild(row);
      });
    }

    function renderMensalStatusList(item) {
      const rec = item.recorrencia;
      const ano = rec.ano || new Date().getFullYear();
      const meses = [...(rec.meses || [])].sort((a, b) => a - b);
      usoRecList.replaceChildren();

      meses.forEach((m) => {
        const key = `${ano}-${m}`;
        const currentStatus = rec.statusPorMes[key] || 'pendente';

        const row = document.createElement('div');
        row.className = 'rec-usage-item';

        const labelSpan = document.createElement('span');
        labelSpan.className = 'rec-usage-label tabular';
        labelSpan.textContent = `${MONTH_FULL_NAMES[m]} / ${ano}`;

        const monthSelect = document.createElement('select');
        monthSelect.className = `status-select is-table-pill ${getStatusSelectClass(currentStatus)}`;
        monthSelect.setAttribute('aria-label', `Status de ${MONTH_FULL_NAMES[m]}/${ano}`);

        STATUS_OPTIONS.forEach((opt) => {
          const option = document.createElement('option');
          option.value = opt.value;
          option.textContent = opt.label;
          if (opt.value === currentStatus) option.selected = true;
          monthSelect.appendChild(option);
        });

        monthSelect.addEventListener('change', () => {
          const nextRec = cloneRecorrencia(rec);
          nextRec.statusPorMes[key] = monthSelect.value;
          monthSelect.className = `status-select is-table-pill ${getStatusSelectClass(monthSelect.value)}`;

          const allUsed = meses.every((idx) => (nextRec.statusPorMes[`${ano}-${idx}`] || 'pendente') === 'utilizado');
          let nextStatus = item.status;
          if (allUsed && meses.length > 0) {
            nextStatus = 'utilizado';
          } else if (item.status === 'utilizado') {
            nextStatus = 'pendente';
          }

          const prevStatus = item.status;
          persistConsumacaoPatch(
            item.id,
            { status: nextStatus, recorrencia: nextRec },
            () => {
              item.recorrencia = nextRec;
              if (nextStatus !== prevStatus) {
                if (Object.prototype.hasOwnProperty.call(state.counts, prevStatus)) {
                  state.counts[prevStatus] = Math.max(0, (state.counts[prevStatus] || 0) - 1);
                }
                if (Object.prototype.hasOwnProperty.call(state.counts, nextStatus)) {
                  state.counts[nextStatus] = (state.counts[nextStatus] || 0) + 1;
                }
                item.status = nextStatus;
              }
              renderMensalStatusList(item);
            },
            () => {
              renderMensalStatusList(item);
            }
          );
        });

        row.append(labelSpan, monthSelect);
        usoRecList.appendChild(row);
      });
    }

    function openMensalModal(consumacaoId) {
      const item = state.consumacoes.find((c) => c.id === consumacaoId);
      if (!item || !item.recorrencia || item.recorrencia.modo !== 'mensal') return;

      viewingUsoId = item.id;
      const rec = item.recorrencia;
      const ano = rec.ano || new Date().getFullYear();
      const meses = [...(rec.meses || [])].sort((a, b) => a - b);
      if (!rec.statusPorMes) rec.statusPorMes = {};

      usoRecCliente.textContent = item.nome;
      usoRecResumo.textContent = `${rec.livreQty || 1} ${(rec.livreQty || 1) === 1 ? 'uso' : 'usos'}/mês`;

      const mesesNomes = meses.map((m) => `${MONTH_FULL_NAMES[m]}/${ano}`);
      usoRecMensalInfo.textContent = `Válido para ${joinListPt(mesesNomes)} — cliente pode ir qualquer dia da semana.`;
      usoRecMensalInfo.classList.remove('is-hidden');
      usoRecNotice.classList.add('is-hidden');

      renderMensalStatusList(item);

      usoRecorrenciaModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
    }

    function openUsoModal(consumacaoId, requireAllNotice) {
      const item = state.consumacoes.find((c) => c.id === consumacaoId);
      if (!item || !item.recorrencia) return;

      viewingUsoId = item.id;
      usoRecCliente.textContent = item.nome;
      usoRecMensalInfo.textContent = '';
      usoRecMensalInfo.classList.add('is-hidden');

      if (requireAllNotice) {
        usoRecNotice.textContent = 'Para atualizar o status para Consumido, marque todos os usos abaixo como Consumido.';
        usoRecNotice.classList.remove('is-hidden');
      } else {
        usoRecNotice.textContent = '';
        usoRecNotice.classList.add('is-hidden');
      }

      renderUsoModalList(item);

      usoRecorrenciaModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
    }

    function closeUsoModal() {
      usoRecorrenciaModalBackdrop.classList.remove('is-open');
      usoRecMensalInfo.textContent = '';
      usoRecMensalInfo.classList.add('is-hidden');
      usoRecNotice.textContent = '';
      usoRecNotice.classList.add('is-hidden');
      viewingUsoId = null;
      syncGlobalModalLock();
    }

    // =========================================================================
    // Modal Notificar / Enviar Consumação (2 Etapas — Padrão Cupons)
    // =========================================================================

    function buildForwardTemplate(firstName, item) {
      const greeting = firstName ? `Olá, ${firstName}! Tudo bem? 😊` : 'Olá! Tudo bem? 😊';
      const benefit = item.descricao && item.descricao.trim()
        ? item.descricao.trim()
        : 'Cortesia especial THE BOSS Burger';

      let validadeStr = formatDisplayDate(item.validade);
      if (item.recorrencia && item.recorrencia.modo === 'mensal' && Array.isArray(item.recorrencia.meses) && item.recorrencia.meses.length) {
        const ano = item.recorrencia.ano || new Date().getFullYear();
        const mesesOrd = [...item.recorrencia.meses].sort((a, b) => a - b);
        validadeStr = mesesOrd.map((m) => `${MONTH_SHORT_NAMES[m]}/${ano}`).join(', ');
      }

      const codeSlug = encodeURIComponent(item.codigoConsumacao || item.codigo);
      const link = `${window.location.origin}/consumacao/${codeSlug}`;

      return [
        greeting,
        'Tenho uma boa notícia: preparamos uma cortesia especial para você!',
        '',
        `*Você ganhou:* ${benefit}`,
        `*Válido até:* ${validadeStr}`,
        '',
        '-------------------------------------------',
        'Toque no link abaixo para os detalhes da sua cortesia:',
        link
      ].join('\n');
    }

    function showForwardSelectStep() {
      forwardStepCompose.classList.add('is-hidden');
      forwardStepSelect.classList.remove('is-hidden');
      clearMsg(forwardSelectMsg);
      clearMsg(forwardComposeMsg);
    }

    function openForwardComposeStep(phoneDigits, fullName) {
      const item = state.consumacoes.find((c) => c.id === forwardingConsumacaoId);
      if (!item) return;

      const targetName = fullName ? String(fullName).trim() : item.nome;
      selectedPersonName = targetName;
      const firstName = targetName ? targetName.split(/\s+/)[0] : '';

      forwardEditPhone.value = formatPhone(phoneDigits);
      forwardMessageText.value = buildForwardTemplate(firstName, item);

      clearMsg(forwardSelectMsg);
      clearMsg(forwardComposeMsg);
      forwardStepSelect.classList.add('is-hidden');
      forwardStepCompose.classList.remove('is-hidden');
      forwardMessageText.focus();
    }

    function renderForwardPeopleList() {
      const query = normalizeText(forwardSearchTerm.trim());
      const queryDigits = forwardSearchTerm.replace(/\D/g, '');

      const filtered = state.pesquisas.filter((person) => {
        if (!query && !queryDigits) return true;
        const matchText = normalizeText(
          `${person.codigo} ${person.nome} ${person.tipo} ${person.descricao}`
        ).includes(query);
        const matchPhone = queryDigits ? person.telefone.includes(queryDigits) : false;
        return matchText || matchPhone;
      });

      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = !state.pesquisasLoaded
          ? 'Carregando feedbacks com telefone...'
          : 'Nenhum feedback com telefone encontrado.';
        forwardPeopleList.replaceChildren(empty);
        return;
      }

      const fragment = document.createDocumentFragment();

      filtered.forEach((person) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `forward-person-row${selectedPersonId === person.id ? ' is-selected' : ''}`;

        const info = document.createElement('div');
        info.className = 'forward-person-info';

        const line1El = document.createElement('span');
        line1El.className = 'forward-person-name tabular';
        const codePrefix = person.codigo ? `#${person.codigo} • ` : '';
        line1El.textContent = `${codePrefix}${person.nome} • ${formatPhone(person.telefone)} • ${person.data}`;

        const rawDesc = String(person.descricao || '').replace(/\s+/g, ' ').trim();
        const shortDesc = rawDesc.length > 90 ? `${rawDesc.slice(0, 87).trimEnd()}...` : rawDesc;
        const line2El = document.createElement('span');
        line2El.className = 'forward-person-meta';
        line2El.textContent = shortDesc ? `${person.tipo}: ${shortDesc}` : person.tipo;

        info.append(line1El, line2El);
        row.appendChild(info);

        row.addEventListener('click', () => {
          selectedPersonId = person.id;
          forwardPhoneInput.value = '';
          renderForwardPeopleList();
          openForwardComposeStep(person.telefone, person.nome);
        });

        fragment.appendChild(row);
      });

      forwardPeopleList.replaceChildren(fragment);
    }

    function openForwardModal(consumacaoId) {
      const item = state.consumacoes.find((c) => c.id === consumacaoId);
      if (!item) return;

      forwardingConsumacaoId = item.id;
      selectedPersonId = null;
      selectedPersonName = '';
      forwardSearchTerm = '';
      forwardSearchInput.value = '';

      const codeDigits = String(item.codigo || '').replace(/\D/g, '');
      forwardPhoneInput.value = codeDigits.length >= 10 && codeDigits.length <= 11
        ? formatPhone(codeDigits)
        : '';

      forwardConsumacaoTitle.textContent = `${item.nome} — Voucher`;
      forwardConsumacaoCode.textContent = `Código: ${item.codigo} • Validade: ${formatDisplayDate(item.validade)}`;

      showForwardSelectStep();
      renderForwardPeopleList();
      if (!state.pesquisasLoaded) {
        loadPesquisas();
      }

      forwardModalBackdrop.classList.add('is-open');
      syncGlobalModalLock();
      forwardSearchInput.focus();
    }

    function closeForwardModal() {
      forwardModalBackdrop.classList.remove('is-open');
      forwardingConsumacaoId = null;
      selectedPersonId = null;
      clearMsg(forwardSelectMsg);
      clearMsg(forwardComposeMsg);
      syncGlobalModalLock();
    }

    function handleContinueForward() {
      clearMsg(forwardSelectMsg);

      if (selectedPersonId) {
        const person = state.pesquisas.find((p) => p.id === selectedPersonId);
        if (person) {
          openForwardComposeStep(person.telefone, person.nome);
          return;
        }
      }

      const digits = forwardPhoneInput.value.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 11) {
        showMsg(forwardSelectMsg, 'Selecione uma pessoa das pesquisas ou informe um WhatsApp válido com DDD.');
        forwardPhoneInput.focus();
        return;
      }

      openForwardComposeStep(digits, '');
    }

    async function handleForwardSubmit(event) {
      event.preventDefault();
      clearMsg(forwardComposeMsg);

      const targetDigits = forwardEditPhone.value.replace(/\D/g, '');
      const message = forwardMessageText.value.trim();

      if (targetDigits.length < 10 || targetDigits.length > 11) {
        showMsg(forwardComposeMsg, 'Informe um telefone WhatsApp válido com DDD.');
        forwardEditPhone.focus();
        return;
      }

      if (!message) {
        showMsg(forwardComposeMsg, 'Informe o texto da mensagem antes de enviar.');
        forwardMessageText.focus();
        return;
      }

      const formattedPhone = formatPhone(targetDigits);
      const confirmed = await window.BossConfirm.ask({
        title: 'Confirmar envio',
        message: `Deseja enviar esta consumação para ${formattedPhone} via WhatsApp?`,
        confirmLabel: 'Enviar agora'
      });

      if (!confirmed) return;

      const item = state.consumacoes.find((c) => c.id === forwardingConsumacaoId);
      if (item) {
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yyyy = now.getFullYear();
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');

        const destinatario = selectedPersonName || item.nome || 'WhatsApp manual';
        state.historico.unshift({
          id: `hist-${Date.now()}`,
          consumacaoCodigo: item.codigoConsumacao || '',
          consumacaoNome: item.nome,
          tipo: item.tipo || 'Voucher',
          evento: item.evento || '',
          destinatario,
          telefone: targetDigits,
          enviadoEm: `${dd}/${mm}/${yyyy} • ${hh}:${min}`
        });

        service.logHistorico({
          consumacao_id: item.id,
          consumacao_codigo: item.codigoConsumacao || item.codigo || '',
          consumacao_nome: item.nome,
          tipo: item.tipo || 'Voucher',
          evento: item.evento || '',
          destinatario,
          telefone: targetDigits
        });
      }

      const url = `https://wa.me/55${targetDigits}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      closeForwardModal();
    }

    // =========================================================================
    // Drawer Lateral: Histórico de Consumações Enviadas
    // =========================================================================

    function renderHistoryList() {
      const query = normalizeText(historySearchTerm.trim());
      const queryDigits = historySearchTerm.replace(/\D/g, '');

      const filtered = state.historico.filter((entry) => {
        if (!query && !queryDigits) return true;
        const matchText = normalizeText(`${entry.consumacaoCodigo} ${entry.consumacaoNome} ${entry.acao || ''} ${entry.detalhe || ''} ${entry.evento} ${entry.destinatario} ${entry.usuarioNome || ''} ${entry.usuarioEmail || ''}`).includes(query);
        const matchPhone = queryDigits ? entry.telefone.includes(queryDigits) : false;
        return matchText || matchPhone;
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
        const acaoLabel = entry.acao || 'Enviado WhatsApp';
        const codePart = entry.consumacaoCodigo ? `#${entry.consumacaoCodigo}` : '';
        const labelText = codePart ? `${acaoLabel} | ${codePart}` : acaoLabel;
        titleEl.textContent = labelText;
        titleEl.title = labelText;

        const dateEl = document.createElement('span');
        dateEl.className = 'history-date tabular';
        dateEl.textContent = entry.enviadoEm;

        top.append(titleEl, dateEl);

        const recipientEl = document.createElement('span');
        recipientEl.className = 'history-recipient tabular';
        const localLabel = entry.consumacaoNome || entry.destinatario || 'Consumações';
        const changeLabel =
          entry.detalhe ||
          (entry.telefone ? `WhatsApp: ${formatPhone(entry.telefone)}` : '');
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

    function openHistoryDrawer() {
      historySearchTerm = '';
      historySearchInput.value = '';
      renderHistoryList();
      loadHistorico();
      historyDrawerBackdrop.classList.add('is-open');
      syncGlobalModalLock();
      historySearchInput.focus();
    }

    function closeHistoryDrawer() {
      historyDrawerBackdrop.classList.remove('is-open');
      syncGlobalModalLock();
    }

    // =========================================================================
    // Eventos dos Modais e Drawers
    // =========================================================================

    if (consModalidadeSelect) {
      consModalidadeSelect.addEventListener('change', syncBeneficioModalidadeUI);
    }
    if (consValorTotalInput) {
      consValorTotalInput.addEventListener('input', () => {
        consValorTotalInput.value = consValorTotalInput.value.replace(/[^\d.,]/g, '');
      });
    }
    if (consProdutosSearchInput) {
      consProdutosSearchInput.addEventListener('input', renderBeneficioProdutosList);
    }

    btnOpenNewConsumacao.addEventListener('click', () => openConsumacaoModal(null));
    btnCloseConsumacaoModal.addEventListener('click', closeConsumacaoModal);
    btnCancelConsumacaoModal.addEventListener('click', closeConsumacaoModal);

    consCodigoInput.addEventListener('input', () => {
      const raw = consCodigoInput.value;
      if (!raw.startsWith('@') && !/[a-zA-Z]/.test(raw) && /\d/.test(raw)) {
        applyPhoneMask(consCodigoInput);
      }
    });

    consumacaoModalBackdrop.addEventListener('click', (e) => {
      if (e.target === consumacaoModalBackdrop) closeConsumacaoModal();
    });

    consumacaoForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const nome = consNomeInput.value.trim();
      const codigo = consCodigoInput.value.trim();
      const evento = consEventoInput.value.trim();
      const status = consStatusSelect.value;
      let validade = consValidadeInput.value;
      const descricao = consDescricaoInput.value.trim();

      if (!nome) {
        setFormFeedback('Informe o nome do cliente.');
        consNomeInput.focus();
        return;
      }

      if (!codigo) {
        setFormFeedback('Informe o @/contato.');
        consCodigoInput.focus();
        return;
      }

      const isMensalRecorrente = Boolean(draftRecorrencia && draftRecorrencia.modo === 'mensal');

      if (!isMensalRecorrente && !validade) {
        setFormFeedback('Informe a data de validade.');
        consValidadeInput.focus();
        return;
      }

      if (isMensalRecorrente && !/^\d{4}-\d{2}-\d{2}$/.test(validade)) {
        const recYear = draftRecorrencia.ano || new Date().getFullYear();
        const sortedMonths = Array.isArray(draftRecorrencia.meses) && draftRecorrencia.meses.length
          ? [...draftRecorrencia.meses].sort((a, b) => a - b)
          : [new Date().getMonth()];
        const lastMonth = sortedMonths[sortedMonths.length - 1];
        const lastDay = new Date(recYear, lastMonth + 1, 0).getDate();
        validade = `${recYear}-${String(lastMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      }

      const todayKey = toDateKeyLocal(new Date());
      const editingTarget = editingConsumacaoId
        ? state.consumacoes.find((c) => c.id === editingConsumacaoId)
        : null;
      if (!isMensalRecorrente && validade < todayKey && (!editingTarget || editingTarget.validade !== validade)) {
        setFormFeedback('A data de validade não pode estar no passado.');
        consValidadeInput.focus();
        return;
      }

      if (!descricao) {
        setFormFeedback('Informe a descrição da consumação.');
        consDescricaoInput.focus();
        return;
      }

      const recorrenciaValue = draftRecorrencia
        ? cloneRecorrencia(draftRecorrencia)
        : null;

      if (status === 'utilizado' && recorrenciaValue) {
        const slots = getRecorrenciaSlots(recorrenciaValue);
        const usedIds = editingTarget && Array.isArray(editingTarget.usosConsumidos)
          ? editingTarget.usosConsumidos
          : [];
        const usedCount = slots.filter((s) => usedIds.includes(s.id)).length;
        if (slots.length > 0 && usedCount < slots.length) {
          setFormFeedback('Para marcar como Consumido, conclua todos os usos da recorrência.');
          consStatusSelect.focus();
          return;
        }
      }

      const snapshot = {
        consumacoes: state.consumacoes.slice(),
        counts: { ...state.counts },
        pagination: { ...state.pagination }
      };

      if (editingConsumacaoId && editingTarget) {
        const editId = editingConsumacaoId;
        const prevStatus = editingTarget.status;
        const payloadBody = {
          id: editId,
          nome,
          contato: codigo,
          tipo: editingTarget.tipo || 'Voucher',
          evento,
          regra_beneficio: buildRegraBeneficioFromForm(),
          status,
          validade,
          descricao,
          recorrencia: recorrenciaValue,
          usos_consumidos: Array.isArray(editingTarget.usosConsumidos) ? editingTarget.usosConsumidos : []
        };

        let modalClosed = false;
        const applyLocal = (cached) => {
          if (!modalClosed) {
            closeConsumacaoModal();
            modalClosed = true;
          }
          if (!cached || !Array.isArray(cached.items)) return cached;
          const target = cached.items.find((c) => c.id === editId);
          if (target) {
            target.nome = nome;
            target.contato = codigo;
            target.tipo = payloadBody.tipo;
            target.evento = evento;
            target.status = status;
            target.validade = validade;
            target.descricao = descricao;
            target.regra_beneficio = payloadBody.regra_beneficio;
            target.recorrencia = recorrenciaValue;
          }
          if (prevStatus !== status && cached.counts) {
            if (Object.prototype.hasOwnProperty.call(cached.counts, prevStatus)) {
              cached.counts[prevStatus] = Math.max(0, (cached.counts[prevStatus] || 0) - 1);
            }
            if (Object.prototype.hasOwnProperty.call(cached.counts, status)) {
              cached.counts[status] = (cached.counts[status] || 0) + 1;
            }
          }
          return cached;
        };

        const requestFn = () => service.update(payloadBody);

        if (service.hasStore()) {
          service.mutate({
            applyLocal,
            requestFn,
            reconcile: (cached, data) => {
              if (!cached || !Array.isArray(cached.items) || !data || !data.consumacao) return cached;
              const idx = cached.items.findIndex((c) => c.id === editId);
              if (idx >= 0) cached.items[idx] = data.consumacao;
              return cached;
            },
            onError: () => {
              state.consumacoes = snapshot.consumacoes;
              state.counts = snapshot.counts;
              state.pagination = snapshot.pagination;
              renderAll();
            }
          })
            .then(() => {
              if (window.BossToast) window.BossToast.success('Alterações na consumação salvas.');
            })
            .catch((err) => {
              if (window.BossToast) window.BossToast.error(err?.message || 'Erro ao atualizar consumação.');
            });
        } else {
          editingTarget.nome = nome;
          editingTarget.codigo = codigo;
          editingTarget.tipo = payloadBody.tipo;
          editingTarget.evento = evento;
          editingTarget.status = status;
          editingTarget.validade = validade;
          editingTarget.descricao = descricao;
          editingTarget.regraBeneficio = payloadBody.regra_beneficio;
          editingTarget.recorrencia = recorrenciaValue;
          closeConsumacaoModal();
          renderAll();
          await requestFn()
            .then(() => {
              if (window.BossToast) window.BossToast.success('Alterações na consumação salvas.');
            })
            .catch(() => {
              state.consumacoes = snapshot.consumacoes;
              renderAll();
            });
        }
        return;
      }

      const tempId = `temp-${Date.now()}`;
      const generatedCode = generateUniqueCode();
      const newDbItem = {
        id: tempId,
        codigo: generatedCode,
        criado_em: new Date().toISOString(),
        nome,
        contato: codigo,
        tipo: 'Voucher',
        evento,
        status,
        validade,
        descricao,
        regra_beneficio: buildRegraBeneficioFromForm(),
        recorrencia: recorrenciaValue,
        usos_consumidos: []
      };

      let createModalClosed = false;
      const applyLocalCreate = (cached) => {
        if (!createModalClosed) {
          setPageOne();
          closeConsumacaoModal();
          createModalClosed = true;
        }
        if (!cached || !Array.isArray(cached.items)) return cached;
        cached.items.unshift(newDbItem);
        if (cached.counts) {
          cached.counts.all = (cached.counts.all || 0) + 1;
          if (Object.prototype.hasOwnProperty.call(cached.counts, status)) {
            cached.counts[status] = (cached.counts[status] || 0) + 1;
          }
        }
        if (cached.pagination) {
          cached.pagination.total = (cached.pagination.total || 0) + 1;
        }
        return cached;
      };

      const requestCreate = () => service.create({
        codigo: generatedCode,
        nome,
        contato: codigo,
        tipo: 'Voucher',
        evento,
        regra_beneficio: buildRegraBeneficioFromForm(),
        status,
        validade,
        descricao,
        recorrencia: recorrenciaValue,
        usos_consumidos: []
      });

      if (service.hasStore()) {
        service.mutate({
          applyLocal: applyLocalCreate,
          requestFn: requestCreate,
          reconcile: (cached, data) => {
            if (!cached || !Array.isArray(cached.items) || !data || !data.consumacao) return cached;
            const idx = cached.items.findIndex((c) => c.id === tempId);
            if (idx >= 0) cached.items[idx] = data.consumacao;
            return cached;
          },
          onError: () => {
            state.consumacoes = snapshot.consumacoes;
            state.counts = snapshot.counts;
            state.pagination = snapshot.pagination;
            renderAll();
          }
        })
          .then(() => {
            if (window.BossToast) window.BossToast.success('Consumação cadastrada com sucesso.');
          })
          .catch((err) => {
            if (window.BossToast) window.BossToast.error(err?.message || 'Erro ao cadastrar consumação.');
          });
      } else {
        state.consumacoes.unshift(mapDbConsumacaoToUi(newDbItem));
        setPageOne();
        closeConsumacaoModal();
        renderAll();
        await requestCreate()
          .then(() => {
            if (window.BossToast) window.BossToast.success('Consumação cadastrada com sucesso.');
          })
          .catch(() => {
            state.consumacoes = snapshot.consumacoes;
            renderAll();
          });
      }
    });

    btnCloseDetailModal.addEventListener('click', closeDetailModal);
    btnDetailClose.addEventListener('click', closeDetailModal);
    btnDetailEdit.addEventListener('click', () => {
      const idToEdit = viewingDetailId;
      closeDetailModal();
      if (idToEdit) openConsumacaoModal(idToEdit);
    });

    detailModalBackdrop.addEventListener('click', (e) => {
      if (e.target === detailModalBackdrop) closeDetailModal();
    });

    // Eventos — Modal Informações
    btnCloseDescModal.addEventListener('click', closeDescModal);
    btnDescOk.addEventListener('click', closeDescModal);

    descModalBackdrop.addEventListener('click', (e) => {
      if (e.target === descModalBackdrop) closeDescModal();
    });

    // Eventos — Modal Consumos da Recorrência
    btnCloseUsoModal.addEventListener('click', closeUsoModal);
    btnUsoOk.addEventListener('click', closeUsoModal);
    usoRecorrenciaModalBackdrop.addEventListener('click', (e) => {
      if (e.target === usoRecorrenciaModalBackdrop) closeUsoModal();
    });

    // Eventos — Modal Notificar / Enviar
    btnCloseForwardModal.addEventListener('click', closeForwardModal);
    btnCancelForwardModal.addEventListener('click', closeForwardModal);
    btnForwardBack.addEventListener('click', showForwardSelectStep);
    btnContinueForward.addEventListener('click', handleContinueForward);
    forwardStepCompose.addEventListener('submit', handleForwardSubmit);

    forwardModalBackdrop.addEventListener('click', (e) => {
      if (e.target === forwardModalBackdrop) closeForwardModal();
    });

    forwardSearchInput.addEventListener('input', () => {
      forwardSearchTerm = forwardSearchInput.value;
      renderForwardPeopleList();
    });

    forwardPhoneInput.addEventListener('input', () => {
      applyPhoneMask(forwardPhoneInput);
      if (forwardPhoneInput.value.trim() && selectedPersonId) {
        selectedPersonId = null;
        renderForwardPeopleList();
      }
    });

    forwardEditPhone.addEventListener('input', () => {
      applyPhoneMask(forwardEditPhone);
    });

    // Eventos — Modal de Recorrência
    btnClearRecorrente.addEventListener('click', () => {
      draftRecorrencia = null;
      syncRecorrenteSummaryBar();
    });

    btnConfigRecorrente.addEventListener('click', openRecorrenteModal);
    btnCloseRecorrenteModal.addEventListener('click', closeRecorrenteModal);
    btnCancelRecorrenteModal.addEventListener('click', closeRecorrenteModal);

    recorrenteModalBackdrop.addEventListener('click', (e) => {
      if (e.target === recorrenteModalBackdrop) closeRecorrenteModal();
    });

    recTabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchRecTab(btn.dataset.recTab));
    });

    btnRecCalPrev.addEventListener('click', () => {
      recCalMonth -= 1;
      if (recCalMonth < 0) {
        recCalMonth = 11;
        recCalYear -= 1;
      }
      renderRecMiniCalendar();
    });

    btnRecCalNext.addEventListener('click', () => {
      recCalMonth += 1;
      if (recCalMonth > 11) {
        recCalMonth = 0;
        recCalYear += 1;
      }
      renderRecMiniCalendar();
    });

    btnRecPrevYear.addEventListener('click', () => {
      const currentYear = new Date().getFullYear();
      if (recPickerYear > currentYear) {
        recPickerYear -= 1;
        renderRecMonthsGrid();
        updateLiveSummary();
      }
    });

    btnRecNextYear.addEventListener('click', () => {
      recPickerYear += 1;
      renderRecMonthsGrid();
      updateLiveSummary();
    });

    recYearSelect.addEventListener('change', () => {
      recPickerYear = Number(recYearSelect.value);
      renderRecMonthsGrid();
      updateLiveSummary();
    });

    btnRecMensalDec.addEventListener('click', () => {
      if (recMensalQty > 1) {
        recMensalQty -= 1;
        recMensalQtyVal.textContent = String(recMensalQty);
        updateLiveSummary();
      }
    });

    btnRecMensalInc.addEventListener('click', () => {
      if (recMensalQty < 31) {
        recMensalQty += 1;
        recMensalQtyVal.textContent = String(recMensalQty);
        updateLiveSummary();
      }
    });

    recorrenteForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(recorrenteFormMsg);

      const summary = computeRecorrenciaSummaryData();
      if (!summary.valid) {
        showMsg(recorrenteFormMsg, `Regra incompleta: ${summary.text}`);
        return;
      }

      const tabNames = {
        datas: 'Datas específicas',
        mensal: 'Mensal'
      };

      const discardedTabs = [];
      if (recModalTab !== 'datas' && Object.keys(recDatesMap).length > 0) {
        discardedTabs.push(tabNames.datas);
      }
      if (recModalTab !== 'mensal' && recSelectedMonths.length > 0) {
        discardedTabs.push(tabNames.mensal);
      }

      const confirmMessage = discardedTabs.length
        ? `Apenas a aba "${tabNames[recModalTab]}" será considerada. Os dados preenchidos em ${joinListPt(discardedTabs)} serão descartados. Deseja confirmar?`
        : `Confirmar a regra "${tabNames[recModalTab]}" (${summary.text})?`;

      const confirmed = await window.BossConfirm.ask({
        title: 'Confirmar recorrência',
        message: confirmMessage,
        confirmLabel: 'Confirmar',
        cancelLabel: 'Voltar'
      });

      if (!confirmed) return;

      if (recModalTab !== 'datas') recDatesMap = {};
      if (recModalTab !== 'mensal') recSelectedMonths = [];

      if (recModalTab === 'datas') {
        const datas = Object.keys(recDatesMap).sort().map((k) => ({
          dateKey: k,
          qty: 1
        }));
        draftRecorrencia = {
          modo: 'datas',
          datas,
          resumo: summary.text
        };
      } else {
        const sortedMonths = [...recSelectedMonths].sort((a, b) => a - b);
        const prevStatusMap = (draftRecorrencia && draftRecorrencia.statusPorMes) || {};
        const statusPorMes = {};
        sortedMonths.forEach((m) => {
          const key = `${recPickerYear}-${m}`;
          statusPorMes[key] = prevStatusMap[key] || 'pendente';
        });
        draftRecorrencia = {
          modo: 'mensal',
          ano: recPickerYear,
          meses: sortedMonths,
          livreQty: recMensalQty,
          statusPorMes,
          resumo: summary.text
        };
      }

      syncRecorrenteSummaryBar();
      setFormFeedback('');
      closeRecorrenteModal();
    });

    btnOpenHistoryDrawer.addEventListener('click', openHistoryDrawer);
    btnCloseHistoryDrawer.addEventListener('click', closeHistoryDrawer);

    historyDrawerBackdrop.addEventListener('click', (e) => {
      if (e.target === historyDrawerBackdrop) closeHistoryDrawer();
    });
    historySearchInput.addEventListener('input', () => {
      historySearchTerm = historySearchInput.value;
      renderHistoryList();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (recorrenteModalBackdrop.classList.contains('is-open')) {
        closeRecorrenteModal();
      } else if (usoRecorrenciaModalBackdrop.classList.contains('is-open')) {
        closeUsoModal();
      } else if (forwardModalBackdrop.classList.contains('is-open')) {
        closeForwardModal();
      } else if (descModalBackdrop.classList.contains('is-open')) {
        closeDescModal();
      } else if (detailModalBackdrop.classList.contains('is-open')) {
        closeDetailModal();
      } else if (consumacaoModalBackdrop.classList.contains('is-open')) {
        closeConsumacaoModal();
      } else if (historyDrawerBackdrop.classList.contains('is-open')) {
        closeHistoryDrawer();
      }
    });

    return {
      openConsumacaoModal,
      openDetailModal,
      openDescModal,
      openMensalModal,
      openUsoModal,
      openForwardModal,
      openHistoryDrawer,
      renderForwardPeopleList,
      renderHistoryList,
      isForwardModalOpen: () => forwardModalBackdrop.classList.contains('is-open'),
      syncGlobalModalLock
    };
  }

  window.ConsumacoesModal = { init };
})();
