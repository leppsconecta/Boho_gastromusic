'use strict';

(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CuponsService = window.CuponsService;

  let searchTerm = '';
  let editingCupomId = null;
  let forwardingCupomId = null;
  let selectedPersonId = null;
  let selectedPersonName = '';
  let forwardSearchTerm = '';
  let forwardSearchTimer = null;
  let historySearchTerm = '';
  let copiedCupomId = null;
  let copyResetTimer = null;
  let isLoadingCupons = true;
  let isSavingCupom = false;

  const state = {
    cupons: [],
    pesquisas: [],
    pesquisasLoaded: false,
    historico: [],
    historicoLoaded: false
  };

  // DOM
  const searchInput = document.getElementById('cuponsSearchInput');
  const btnOpenHistoryDrawer = document.getElementById('btnOpenHistoryDrawer');
  const btnOpenNewCupom = document.getElementById('btnOpenNewCupom');
  const cuponsGrid = document.getElementById('cuponsGrid');

  // Modal Novo / Editar Cupom
  const cupomModalBackdrop = document.getElementById('cupomModalBackdrop');
  const cupomModalTitle = document.getElementById('cupomModalTitle');
  const btnCloseCupomModal = document.getElementById('btnCloseCupomModal');
  const btnCancelCupomModal = document.getElementById('btnCancelCupomModal');
  const cupomForm = document.getElementById('cupomForm');
  const cupomTituloInput = document.getElementById('cupomTitulo');
  const cupomDescricaoInput = document.getElementById('cupomDescricao');
  const cupomCodigoLinkInput = document.getElementById('cupomCodigoLink');
  const cupomFormMsg = document.getElementById('cupomFormMsg');

  // Modal Encaminhar Cupom
  const forwardModalBackdrop = document.getElementById('forwardModalBackdrop');
  const btnCloseForwardModal = document.getElementById('btnCloseForwardModal');
  const btnCancelForwardModal = document.getElementById('btnCancelForwardModal');
  const forwardStepSelect = document.getElementById('forwardStepSelect');
  const forwardStepCompose = document.getElementById('forwardStepCompose');
  const forwardCupomTitle = document.getElementById('forwardCupomTitle');
  const forwardCupomCode = document.getElementById('forwardCupomCode');
  const forwardSearchInput = document.getElementById('forwardSearchInput');
  const forwardPeopleList = document.getElementById('forwardPeopleList');
  const forwardPhoneInput = document.getElementById('forwardPhoneInput');
  const forwardSelectMsg = document.getElementById('forwardSelectMsg');
  const btnContinueForward = document.getElementById('btnContinueForward');
  const forwardEditPhone = document.getElementById('forwardEditPhone');
  const forwardMessageText = document.getElementById('forwardMessageText');
  const forwardComposeMsg = document.getElementById('forwardComposeMsg');
  const btnForwardBack = document.getElementById('btnForwardBack');

  // Drawer Histórico
  const historyDrawerBackdrop = document.getElementById('historyDrawerBackdrop');
  const btnCloseHistoryDrawer = document.getElementById('btnCloseHistoryDrawer');
  const historySearchInput = document.getElementById('historySearchInput');
  const historyList = document.getElementById('historyList');

  // =========================================================================
  // Utilitários
  // =========================================================================

  function formatIsoToBrDateTime(isoStr) {
    if (!isoStr) return '--/--/---- • --:--';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '--/--/---- • --:--';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
  }

  function formatFeedbackDate(raw) {
    if (!raw) return '--/--/----';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(raw))) return String(raw);
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function mapDbCupomToUi(row) {
    return {
      id: row.id,
      codigo: row.codigo || '',
      titulo: row.titulo || '',
      descricao: row.descricao || '',
      codigoLink: row.codigo_link || '',
      ativo: row.ativo !== false
    };
  }

  function mapDbHistoricoToUi(row) {
    return {
      id: row.id,
      cupomId: row.cupom_id || null,
      cupomCodigo: row.cupom_codigo || '',
      cupomTitulo: row.cupom_titulo || '',
      codigoLink: row.codigo_link || '',
      acao: row.acao || 'Atualizado',
      destinatario: row.destinatario || '',
      telefone: row.telefone || '',
      detalhe: row.detalhe || '',
      usuarioNome: row.usuario_nome || '',
      usuarioEmail: row.usuario_email || '',
      enviadoEm: formatIsoToBrDateTime(row.enviado_em)
    };
  }

  function mapFeedbackToPesquisa(row) {
    const estrelas = Number.isFinite(Number(row.estrelas)) ? `${row.estrelas}★` : '';
    const tipoLabel = row.tipo || 'Feedback';
    return {
      id: row.id,
      nome: row.nome || 'Cliente',
      telefone: String(row.contato || '').replace(/\D/g, ''),
      tipo: estrelas ? `${tipoLabel} • ${estrelas}` : tipoLabel,
      data: formatFeedbackDate(row.data || row.created_at)
    };
  }

  function notifyToast(message, type = 'success') {
    if (window.BossToast && typeof window.BossToast.show === 'function') {
      window.BossToast.show(message, type);
    }
  }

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

  function generateUniqueCode() {
    const used = new Set(state.cupons.map((c) => c.codigo));
    let code = '';
    do {
      code = String(Math.floor(1000 + Math.random() * 9000));
    } while (used.has(code));
    return code;
  }

  function isHttpUrl(value) {
    return /^https?:\/\//i.test(String(value || '').trim());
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

  function createTicketIcon() {
    return createSvgIcon([
      { tag: 'path', attrs: { d: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z' } },
      { tag: 'path', attrs: { d: 'M13 5v2' } },
      { tag: 'path', attrs: { d: 'M13 17v2' } },
      { tag: 'path', attrs: { d: 'M13 11v2' } }
    ]);
  }

  function createExternalLinkIcon() {
    return createSvgIcon([
      { tag: 'path', attrs: { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' } },
      { tag: 'polyline', attrs: { points: '15 3 21 3 21 9' } },
      { tag: 'line', attrs: { x1: '10', y1: '14', x2: '21', y2: '3' } }
    ]);
  }

  function createCopyIcon() {
    return createSvgIcon([
      { tag: 'rect', attrs: { x: '9', y: '9', width: '13', height: '13', rx: '2', ry: '2' } },
      { tag: 'path', attrs: { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' } }
    ]);
  }

  function createCheckIcon() {
    return createSvgIcon([
      { tag: 'polyline', attrs: { points: '20 6 9 17 4 12' } }
    ]);
  }

  function createWhatsAppIcon() {
    const svg = createSvgIcon([
      {
        tag: 'path',
        attrs: {
          d: 'M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-1.984 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3-1.297-4.953-4.328-5.109-4.531-.156-.203-1.219-1.625-1.219-3.094s.766-2.188 1.047-2.484c.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.453.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.703.813 2 .953.297.141.484.219.563.344.078.125.078.719-.172 1.422z'
        }
      }
    ]);
    svg.setAttribute('class', 'icon-wa-fill');
    return svg;
  }

  function createPencilIcon() {
    return createSvgIcon([
      { tag: 'path', attrs: { d: 'M12 20h9' } },
      { tag: 'path', attrs: { d: 'M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z' } }
    ]);
  }

  function createTrashIcon() {
    return createSvgIcon([
      { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
      { tag: 'path', attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' } },
      { tag: 'path', attrs: { d: 'M10 11v6' } },
      { tag: 'path', attrs: { d: 'M14 11v6' } },
      { tag: 'path', attrs: { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' } }
    ]);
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

  function showFormMsg(el, text) {
    el.textContent = text;
    el.classList.remove('is-hidden');
  }

  function clearFormMsg(el) {
    el.textContent = '';
    el.classList.add('is-hidden');
  }

  // =========================================================================
  // Filtro e Renderização dos Cards
  // =========================================================================

  function getFilteredCupons() {
    const query = normalizeText(searchTerm.trim());
    if (!query) return state.cupons;

    return state.cupons.filter((cupom) => {
      const hay = normalizeText(`${cupom.codigo} ${cupom.titulo} ${cupom.descricao} ${cupom.codigoLink}`);
      return hay.includes(query);
    });
  }

  async function copyCupomLink(cupom) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(cupom.codigoLink);
      }
      copiedCupomId = cupom.id;
      renderCupons();
      if (copyResetTimer) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        copiedCupomId = null;
        renderCupons();
      }, 1600);
    } catch (_) {
      // Fallback silencioso caso o navegador bloqueie clipboard em contexto não-seguro
    }
  }

  function renderCupons() {
    const list = getFilteredCupons();

    if (!list.length) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'surface-card cupons-empty-card';
      emptyCard.style.gridColumn = '1 / -1';
      if (isLoadingCupons) {
        emptyCard.textContent = 'Carregando cupons...';
      } else {
        emptyCard.textContent = searchTerm.trim()
          ? 'Nenhum cupom encontrado para esta busca.'
          : 'Nenhum cupom cadastrado. Clique em "+ Novo Cupom" para criar o primeiro.';
      }
      cuponsGrid.replaceChildren(emptyCard);
      return;
    }

    const fragment = document.createDocumentFragment();

    list.forEach((cupom, index) => {
      const card = document.createElement('article');
      card.className = `surface-card cupom-card ${cupom.ativo ? 'is-active' : 'is-inactive'}`;

      // Cabeçalho do card
      const header = document.createElement('div');
      header.className = 'cupom-card-header';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'cupom-title-group';

      const codeBadge = document.createElement('span');
      codeBadge.className = 'cupom-index tabular';
      codeBadge.textContent = `#${cupom.codigo}`;
      codeBadge.title = `Código do cupom: ${cupom.codigo}`;

      const iconWrap = document.createElement('span');
      iconWrap.className = 'cupom-title-icon';
      iconWrap.appendChild(createTicketIcon());

      const titleEl = document.createElement('h2');
      titleEl.className = 'cupom-title';
      titleEl.textContent = cupom.titulo;
      titleEl.title = cupom.titulo;

      titleGroup.append(codeBadge, iconWrap, titleEl);

      const switchBtn = document.createElement('button');
      switchBtn.type = 'button';
      switchBtn.className = `cupom-switch${cupom.ativo ? ' is-on' : ''}`;
      switchBtn.setAttribute('role', 'switch');
      switchBtn.setAttribute('aria-checked', String(cupom.ativo));
      switchBtn.setAttribute('aria-label', cupom.ativo ? `Desativar ${cupom.titulo}` : `Ativar ${cupom.titulo}`);
      switchBtn.title = cupom.ativo ? 'Desativar cupom' : 'Ativar cupom';
      switchBtn.addEventListener('click', () => handleToggleAtivo(cupom));

      header.append(titleGroup, switchBtn);

      // Descrição
      const descEl = document.createElement('p');
      descEl.className = 'cupom-desc';
      descEl.textContent = cupom.descricao;

      // Caixa de Link / Código + Copiar
      const linkBox = document.createElement('div');
      linkBox.className = 'cupom-link-box';

      const linkMain = document.createElement('div');
      linkMain.className = 'cupom-link-main';

      const linkIcon = document.createElement('span');
      linkIcon.className = 'cupom-link-icon';
      linkIcon.appendChild(createExternalLinkIcon());

      let linkTextEl;
      if (isHttpUrl(cupom.codigoLink)) {
        linkTextEl = document.createElement('a');
        linkTextEl.href = cupom.codigoLink;
        linkTextEl.target = '_blank';
        linkTextEl.rel = 'noopener noreferrer';
      } else {
        linkTextEl = document.createElement('span');
      }
      linkTextEl.className = 'cupom-link-text';
      linkTextEl.textContent = cupom.codigoLink;
      linkTextEl.title = cupom.codigoLink;

      linkMain.append(linkIcon, linkTextEl);

      const isCopied = copiedCupomId === cupom.id;
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = `table-icon-btn${isCopied ? ' has-obs' : ''}`;
      copyBtn.title = isCopied ? 'Copiado!' : 'Copiar link ou código';
      copyBtn.setAttribute('aria-label', isCopied ? 'Copiado' : `Copiar ${cupom.titulo}`);
      copyBtn.appendChild(isCopied ? createCheckIcon() : createCopyIcon());
      copyBtn.addEventListener('click', () => {
        copyCupomLink(cupom);
      });

      linkBox.append(linkMain, copyBtn);

      // Rodapé do card (Status + Encaminhar, Editar, Excluir — sem botão Ver)
      const footer = document.createElement('div');
      footer.className = 'cupom-card-footer';

      const statusLabel = document.createElement('span');
      statusLabel.className = `cupom-status-label${cupom.ativo ? ' is-active' : ''}`;
      statusLabel.textContent = cupom.ativo ? 'Ativo' : 'Inativo';

      const actions = document.createElement('div');
      actions.className = 'table-actions-group';

      const forwardBtn = document.createElement('button');
      forwardBtn.type = 'button';
      forwardBtn.className = 'btn-whatsapp';
      forwardBtn.title = `Enviar ${cupom.titulo} no WhatsApp`;
      forwardBtn.setAttribute('aria-label', `Enviar ${cupom.titulo} no WhatsApp`);
      const forwardLabel = document.createElement('span');
      forwardLabel.textContent = 'Enviar agora';
      forwardBtn.append(createWhatsAppIcon(), forwardLabel);
      forwardBtn.addEventListener('click', () => openForwardModal(cupom.id));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'table-icon-btn';
      editBtn.title = 'Editar cupom';
      editBtn.setAttribute('aria-label', `Editar ${cupom.titulo}`);
      editBtn.appendChild(createPencilIcon());
      editBtn.addEventListener('click', () => openCupomModal(cupom.id));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'table-icon-btn is-danger';
      deleteBtn.title = 'Excluir cupom';
      deleteBtn.setAttribute('aria-label', `Excluir ${cupom.titulo}`);
      deleteBtn.appendChild(createTrashIcon());
      deleteBtn.addEventListener('click', () => handleDeleteCupom(cupom));

      actions.append(forwardBtn, editBtn, deleteBtn);
      footer.append(statusLabel, actions);

      card.append(header, descEl, linkBox, footer);
      fragment.appendChild(card);
    });

    cuponsGrid.replaceChildren(fragment);
  }

  // =========================================================================
  // Modal Novo / Editar Cupom
  // =========================================================================

  function openCupomModal(cupomId) {
    editingCupomId = cupomId || null;
    clearFormMsg(cupomFormMsg);

    if (editingCupomId) {
      const target = state.cupons.find((c) => c.id === editingCupomId);
      if (!target) return;
      cupomModalTitle.textContent = 'Editar Cupom';
      cupomTituloInput.value = target.titulo;
      cupomDescricaoInput.value = target.descricao;
      cupomCodigoLinkInput.value = target.codigoLink;
    } else {
      cupomModalTitle.textContent = 'Novo Cupom';
      cupomForm.reset();
    }

    cupomModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    cupomTituloInput.focus();
  }

  function closeCupomModal() {
    cupomModalBackdrop.classList.remove('is-open');
    editingCupomId = null;
    clearFormMsg(cupomFormMsg);
    syncGlobalModalLock();
  }

  async function handleToggleAtivo(cupom) {
    const prev = cupom.ativo;
    const next = !prev;
    cupom.ativo = next;
    renderCupons();

    try {
      const res = await CuponsService.update({ id: cupom.id, ativo: next });
      if (res.cupom) {
        Object.assign(cupom, mapDbCupomToUi(res.cupom));
      }
      CuponsService.invalidateListCache();
      renderCupons();
      notifyToast(next ? 'Cupom ativado.' : 'Cupom desativado.');
    } catch (err) {
      cupom.ativo = prev;
      renderCupons();
      notifyToast(err.message || 'Erro ao atualizar status do cupom.', 'error');
    }
  }

  async function handleCupomSubmit(event) {
    event.preventDefault();
    if (isSavingCupom) return;
    clearFormMsg(cupomFormMsg);

    const titulo = cupomTituloInput.value.trim();
    const descricao = cupomDescricaoInput.value.trim();
    const codigoLink = cupomCodigoLinkInput.value.trim();

    if (!titulo) {
      showFormMsg(cupomFormMsg, 'Informe o título do cupom.');
      cupomTituloInput.focus();
      return;
    }

    if (!descricao) {
      showFormMsg(cupomFormMsg, 'Informe a descrição / regras do cupom.');
      cupomDescricaoInput.focus();
      return;
    }

    if (!codigoLink) {
      showFormMsg(cupomFormMsg, 'Informe o link ou código do cupom.');
      cupomCodigoLinkInput.focus();
      return;
    }

    isSavingCupom = true;
    const submitBtn = cupomForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (editingCupomId) {
        const res = await CuponsService.update({
          id: editingCupomId,
          titulo,
          descricao,
          codigo_link: codigoLink
        });
        const target = state.cupons.find((c) => c.id === editingCupomId);
        if (target && res.cupom) {
          Object.assign(target, mapDbCupomToUi(res.cupom));
        }
        notifyToast('Cupom atualizado com sucesso.');
      } else {
        const res = await CuponsService.create({
          titulo,
          descricao,
          codigo_link: codigoLink,
          ativo: true
        });
        if (res.cupom) {
          state.cupons.unshift(mapDbCupomToUi(res.cupom));
        }
        notifyToast('Cupom cadastrado com sucesso.');
      }

      CuponsService.invalidateListCache();
      closeCupomModal();
      renderCupons();
    } catch (err) {
      showFormMsg(cupomFormMsg, err.message || 'Erro ao salvar cupom.');
    } finally {
      isSavingCupom = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function handleDeleteCupom(cupom) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir cupom',
      message: `Deseja excluir o cupom "${cupom.titulo}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      danger: true
    });

    if (!confirmed) return;

    try {
      await CuponsService.remove(cupom.id);
      state.cupons = state.cupons.filter((item) => item.id !== cupom.id);
      CuponsService.invalidateListCache();
      renderCupons();
      notifyToast('Cupom excluído.');
    } catch (err) {
      notifyToast(err.message || 'Erro ao excluir cupom.', 'error');
    }
  }

  // =========================================================================
  // Modal Encaminhar Cupom (2 Etapas: Selecionar -> Revisar e Confirmar)
  // =========================================================================

  function buildForwardTemplate(firstName, cupom) {
    const greeting = firstName ? `Olá ${firstName}, tudo bem?` : 'Olá, tudo bem?';
    return `${greeting}\nHoje temos um mimo para você, um cupom para usar exclusivamente no delivery, aproveite (ele expira em 30 dias)\n\n${cupom.codigoLink}`;
  }

  function showForwardSelectStep() {
    forwardStepCompose.classList.add('is-hidden');
    forwardStepSelect.classList.remove('is-hidden');
    clearFormMsg(forwardSelectMsg);
    clearFormMsg(forwardComposeMsg);
  }

  function openForwardComposeStep(phoneDigits, fullName) {
    const cupom = state.cupons.find((c) => c.id === forwardingCupomId);
    if (!cupom) return;

    selectedPersonName = fullName ? String(fullName).trim() : '';
    const firstName = selectedPersonName ? selectedPersonName.split(/\s+/)[0] : '';
    forwardEditPhone.value = formatPhone(phoneDigits);
    forwardMessageText.value = buildForwardTemplate(firstName, cupom);

    clearFormMsg(forwardSelectMsg);
    clearFormMsg(forwardComposeMsg);
    forwardStepSelect.classList.add('is-hidden');
    forwardStepCompose.classList.remove('is-hidden');
    forwardMessageText.focus();
  }

  function renderForwardPeopleList() {
    const query = normalizeText(forwardSearchTerm.trim());
    const queryDigits = forwardSearchTerm.replace(/\D/g, '');

    const filtered = state.pesquisas.filter((person) => {
      if (!query && !queryDigits) return true;
      const matchText = normalizeText(`${person.nome} ${person.tipo}`).includes(query);
      const matchPhone = queryDigits ? person.telefone.includes(queryDigits) : false;
      return matchText || matchPhone;
    });

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = !state.pesquisasLoaded
        ? 'Carregando contatos das pesquisas...'
        : 'Nenhuma pessoa encontrada nas pesquisas.';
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

      const nameEl = document.createElement('span');
      nameEl.className = 'forward-person-name';
      nameEl.textContent = person.nome;

      const metaEl = document.createElement('span');
      metaEl.className = 'forward-person-meta tabular';
      metaEl.textContent = `${person.tipo} • ${person.data}`;

      info.append(nameEl, metaEl);

      const phoneEl = document.createElement('span');
      phoneEl.className = 'forward-person-phone tabular';
      phoneEl.textContent = formatPhone(person.telefone);

      row.append(info, phoneEl);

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

  function openForwardModal(cupomId) {
    const cupom = state.cupons.find((c) => c.id === cupomId);
    if (!cupom) return;

    forwardingCupomId = cupom.id;
    selectedPersonId = null;
    selectedPersonName = '';
    forwardSearchTerm = '';
    forwardSearchInput.value = '';
    forwardPhoneInput.value = '';

    forwardCupomTitle.textContent = `#${cupom.codigo} — ${cupom.titulo}`;
    forwardCupomCode.textContent = cupom.codigoLink;

    showForwardSelectStep();
    renderForwardPeopleList();

    forwardModalBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    forwardSearchInput.focus();

    if (!state.pesquisasLoaded) {
      CuponsService.subscribeFeedbacks({
        onData(data) {
          const rows = Array.isArray(data.items) ? data.items : [];
          state.pesquisas = rows
            .map(mapFeedbackToPesquisa)
            .filter((item) => item.telefone.length >= 10);
          state.pesquisasLoaded = true;
          if (forwardModalBackdrop.classList.contains('is-open')) {
            renderForwardPeopleList();
          }
        },
        onError() {
          state.pesquisasLoaded = true;
          if (forwardModalBackdrop.classList.contains('is-open')) {
            renderForwardPeopleList();
          }
        }
      });
    }
  }

  function closeForwardModal() {
    forwardModalBackdrop.classList.remove('is-open');
    forwardingCupomId = null;
    selectedPersonId = null;
    clearFormMsg(forwardSelectMsg);
    clearFormMsg(forwardComposeMsg);
    syncGlobalModalLock();
  }

  function handleContinueForward() {
    clearFormMsg(forwardSelectMsg);

    if (selectedPersonId) {
      const person = state.pesquisas.find((p) => p.id === selectedPersonId);
      if (person) {
        openForwardComposeStep(person.telefone, person.nome);
        return;
      }
    }

    const digits = forwardPhoneInput.value.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 11) {
      showFormMsg(forwardSelectMsg, 'Selecione uma pessoa das pesquisas ou informe um WhatsApp válido com DDD.');
      forwardPhoneInput.focus();
      return;
    }

    openForwardComposeStep(digits, '');
  }

  async function handleForwardSubmit(event) {
    event.preventDefault();
    clearFormMsg(forwardComposeMsg);

    const targetDigits = forwardEditPhone.value.replace(/\D/g, '');
    const message = forwardMessageText.value.trim();

    if (targetDigits.length < 10 || targetDigits.length > 11) {
      showFormMsg(forwardComposeMsg, 'Informe um telefone WhatsApp válido com DDD.');
      forwardEditPhone.focus();
      return;
    }

    if (!message) {
      showFormMsg(forwardComposeMsg, 'Informe o texto da mensagem antes de enviar.');
      forwardMessageText.focus();
      return;
    }

    const formattedPhone = formatPhone(targetDigits);
    const confirmed = await window.BossConfirm.ask({
      title: 'Confirmar envio',
      message: `Deseja enviar este cupom para ${formattedPhone} via WhatsApp?`,
      confirmLabel: 'Enviar agora'
    });

    if (!confirmed) return;

    const cupom = state.cupons.find((c) => c.id === forwardingCupomId);
    const url = `https://wa.me/55${targetDigits}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');

    if (cupom) {
      const destinatario = selectedPersonName || 'WhatsApp manual';
      try {
        const res = await CuponsService.logHistorico({
          cupom_id: cupom.id,
          cupom_codigo: cupom.codigo,
          cupom_titulo: cupom.titulo,
          codigo_link: cupom.codigoLink,
          destinatario,
          telefone: targetDigits,
          mensagem: message
        });
        if (res.item) {
          state.historico.unshift(mapDbHistoricoToUi(res.item));
          state.historicoLoaded = true;
        }
      } catch {
        // Não bloqueia o envio pelo WhatsApp caso o registro de histórico falhe
      }
    }

    closeForwardModal();
  }

  // =========================================================================
  // Drawer Lateral: Histórico de Cupons Enviados
  // =========================================================================

  function renderHistoryList() {
    const query = normalizeText(historySearchTerm.trim());
    const queryDigits = historySearchTerm.replace(/\D/g, '');

    const filtered = state.historico.filter((item) => {
      if (!query && !queryDigits) return true;
      const matchText = normalizeText([
        item.acao,
        item.cupomCodigo,
        item.cupomTitulo,
        item.destinatario,
        item.detalhe,
        item.usuarioNome,
        item.usuarioEmail,
        item.codigoLink
      ].join(' ')).includes(query);
      const matchPhone = queryDigits ? item.telefone.includes(queryDigits) : false;
      return matchText || matchPhone;
    });

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      if (!state.historicoLoaded) {
        empty.textContent = 'Carregando histórico...';
      } else {
        empty.textContent = historySearchTerm.trim()
          ? 'Nenhum registro encontrado para esta busca.'
          : 'Nenhuma ação registrada ainda.';
      }
      historyList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    filtered.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'history-item';

      const top = document.createElement('div');
      top.className = 'history-item-top';

      const titleEl = document.createElement('span');
      titleEl.className = 'history-cupom-name';
      const codePart = item.cupomCodigo ? `#${item.cupomCodigo}` : '';
      const labelText = codePart ? `${item.acao} | ${codePart}` : item.acao;
      titleEl.textContent = labelText;
      titleEl.title = labelText;

      const dateEl = document.createElement('span');
      dateEl.className = 'history-date tabular';
      dateEl.textContent = item.enviadoEm;

      top.append(titleEl, dateEl);

      const recipientEl = document.createElement('span');
      recipientEl.className = 'history-recipient tabular';
      const baseTitle = item.cupomTitulo || 'Cupom';
      if (item.destinatario || item.telefone) {
        const who = item.destinatario || 'WhatsApp';
        const phoneStr = item.telefone ? ` • ${formatPhone(item.telefone)}` : '';
        recipientEl.textContent = `${baseTitle} | ${who}${phoneStr}`;
      } else {
        recipientEl.textContent = item.detalhe ? `${baseTitle} | ${item.detalhe}` : baseTitle;
      }

      const actorEl = document.createElement('span');
      actorEl.className = 'history-actor';
      const actor = item.usuarioNome || item.usuarioEmail || 'Sistema';
      actorEl.textContent = `Resp.: ${actor}`;

      card.append(top, recipientEl, actorEl);
      fragment.appendChild(card);
    });

    historyList.replaceChildren(fragment);
  }

  async function openHistoryDrawer() {
    historySearchTerm = '';
    historySearchInput.value = '';
    renderHistoryList();
    historyDrawerBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    historySearchInput.focus();

    try {
      const data = await CuponsService.fetchHistorico();
      state.historico = (Array.isArray(data.items) ? data.items : []).map(mapDbHistoricoToUi);
      state.historicoLoaded = true;
      renderHistoryList();
    } catch (err) {
      state.historicoLoaded = true;
      renderHistoryList();
      notifyToast(err.message || 'Erro ao carregar histórico.', 'error');
    }
  }

  function closeHistoryDrawer() {
    historyDrawerBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  // =========================================================================
  // Eventos
  // =========================================================================

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    renderCupons();
  });

  btnOpenNewCupom.addEventListener('click', () => openCupomModal(null));
  btnCloseCupomModal.addEventListener('click', closeCupomModal);
  btnCancelCupomModal.addEventListener('click', closeCupomModal);
  cupomForm.addEventListener('submit', handleCupomSubmit);

  cupomModalBackdrop.addEventListener('click', (e) => {
    if (e.target === cupomModalBackdrop) closeCupomModal();
  });

  btnCloseForwardModal.addEventListener('click', closeForwardModal);
  btnCancelForwardModal.addEventListener('click', closeForwardModal);
  btnContinueForward.addEventListener('click', handleContinueForward);
  btnForwardBack.addEventListener('click', showForwardSelectStep);
  forwardStepCompose.addEventListener('submit', handleForwardSubmit);

  forwardSearchInput.addEventListener('input', () => {
    forwardSearchTerm = forwardSearchInput.value;
    renderForwardPeopleList();

    if (forwardSearchTimer) clearTimeout(forwardSearchTimer);
    const term = forwardSearchTerm.trim();
    if (term.length >= 2) {
      forwardSearchTimer = setTimeout(async () => {
        try {
          const data = await CuponsService.fetchFeedbacksComTelefone(term);
          const rows = Array.isArray(data.items) ? data.items : [];
          const mapped = rows
            .map(mapFeedbackToPesquisa)
            .filter((item) => item.telefone.length >= 10);
          if (mapped.length) {
            const byId = new Map(state.pesquisas.map((p) => [p.id, p]));
            mapped.forEach((p) => byId.set(p.id, p));
            state.pesquisas = Array.from(byId.values());
            renderForwardPeopleList();
          }
        } catch {
          // Mantém busca local
        }
      }, 280);
    }
  });

  forwardPhoneInput.addEventListener('input', () => {
    applyPhoneMask(forwardPhoneInput);
    if (forwardPhoneInput.value.trim() && selectedPersonId) {
      selectedPersonId = null;
      renderForwardPeopleList();
    }
    clearFormMsg(forwardSelectMsg);
  });

  forwardEditPhone.addEventListener('input', () => {
    applyPhoneMask(forwardEditPhone);
    clearFormMsg(forwardComposeMsg);
  });

  forwardModalBackdrop.addEventListener('click', (e) => {
    if (e.target === forwardModalBackdrop) closeForwardModal();
  });

  btnOpenHistoryDrawer.addEventListener('click', openHistoryDrawer);
  btnCloseHistoryDrawer.addEventListener('click', closeHistoryDrawer);
  historySearchInput.addEventListener('input', () => {
    historySearchTerm = historySearchInput.value;
    renderHistoryList();
  });

  historyDrawerBackdrop.addEventListener('click', (e) => {
    if (e.target === historyDrawerBackdrop) closeHistoryDrawer();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (forwardModalBackdrop.classList.contains('is-open')) {
      closeForwardModal();
    } else if (cupomModalBackdrop.classList.contains('is-open')) {
      closeCupomModal();
    } else if (historyDrawerBackdrop.classList.contains('is-open')) {
      closeHistoryDrawer();
    }
  });

  // Inicialização
  function initCupons() {
    renderCupons();
    CuponsService.subscribeList({
      onData(data) {
        const rows = Array.isArray(data.items) ? data.items : [];
        state.cupons = rows.map(mapDbCupomToUi);
        isLoadingCupons = false;
        renderCupons();
      },
      onError(err) {
        isLoadingCupons = false;
        renderCupons();
        notifyToast(err.message || 'Erro ao carregar cupons.', 'error');
      }
    });
  }

  initCupons();
})();
