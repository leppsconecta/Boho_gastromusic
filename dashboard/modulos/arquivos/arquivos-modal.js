(function initArquivosModal() {
  const backdrop = document.getElementById('arquivoModalBackdrop');
  const titleEl = document.getElementById('arquivoModalTitle');
  const subtitleEl = document.getElementById('arquivoModalSubtitle');
  const bodyEl = document.getElementById('arquivoModalBody');
  const closeBtn = document.getElementById('arquivoModalClose');

  function syncModalLock() {
    const anyOpen = Boolean(document.querySelector('.modal-backdrop.is-open'));
    document.documentElement.classList.toggle('has-modal-open', anyOpen);
    document.body.classList.toggle('has-modal-open', anyOpen);
    const shell = document.querySelector('.painel-shell');
    if (shell) {
      if (anyOpen) shell.setAttribute('inert', '');
      else shell.removeAttribute('inert');
    }
  }

  function close() {
    if (!backdrop) return;
    backdrop.classList.remove('is-open');
    if (bodyEl) bodyEl.replaceChildren();
    syncModalLock();
  }

  function open(file) {
    if (!backdrop || !bodyEl || !file) return;
    if (titleEl) titleEl.textContent = file.nome || 'Arquivo';
    if (subtitleEl) {
      const size = window.ArquivosUi ? window.ArquivosUi.formatBytes(file.tamanho_bytes) : '';
      const date = window.ArquivosUi ? window.ArquivosUi.formatDate(file.created_at) : '';
      subtitleEl.textContent = [size, date].filter(Boolean).join(' • ');
    }

    const mime = String(file.mime_type || '').toLowerCase();
    const nodes = [];

    const previewBox = document.createElement('div');
    previewBox.className = 'arquivo-preview-box';

    if (mime.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = file.url;
      img.alt = file.nome || 'Imagem';
      img.className = 'arquivo-preview-img';
      previewBox.appendChild(img);
    } else if (mime === 'application/pdf') {
      const frame = document.createElement('iframe');
      frame.src = file.url;
      frame.title = file.nome || 'PDF';
      frame.className = 'arquivo-preview-frame';
      previewBox.appendChild(frame);
    } else {
      const info = document.createElement('p');
      info.className = 'arquivo-preview-fallback';
      info.textContent = 'Pré-visualização indisponível para este formato. Use os botões abaixo para baixar ou abrir.';
      previewBox.appendChild(info);
    }
    nodes.push(previewBox);

    const footer = document.createElement('div');
    footer.className = 'arquivo-modal-actions';

    const downloadLink = document.createElement('a');
    downloadLink.href = file.url;
    downloadLink.download = file.nome_original || file.nome || 'arquivo';
    downloadLink.target = '_blank';
    downloadLink.rel = 'noopener noreferrer';
    downloadLink.className = 'btn-flat';
    downloadLink.textContent = 'Download';

    const openLink = document.createElement('a');
    openLink.href = file.url;
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.className = 'btn-primary';
    openLink.textContent = 'Abrir em nova aba';
    footer.append(downloadLink, openLink);
    nodes.push(footer);

    bodyEl.replaceChildren(...nodes);
    backdrop.classList.add('is-open');
    syncModalLock();
  }

  if (closeBtn) closeBtn.addEventListener('click', close);
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop && backdrop.classList.contains('is-open')) {
      close();
    }
  });

  window.ArquivosModal = { open, close };

  // Modal de criação/edição de categoria
  const catBackdrop = document.getElementById('categoryModalBackdrop');
  const catTitle = document.getElementById('categoryModalTitle');
  const catClose = document.getElementById('categoryModalClose');
  const catCancel = document.getElementById('categoryCancelBtn');
  const catForm = document.getElementById('categoryForm');
  const catNameInput = document.getElementById('categoryNameInput');
  const catSwatches = document.getElementById('categoryColorSwatches');
  const catColorPicker = document.getElementById('categoryColorPicker');

  const PRESET_COLORS = [
    '#FBBF24', // Âmbar (padrão)
    '#86EFAC', // Verde
    '#FFF2B4', // Bege
    '#7DD3FC', // Azul
    '#C4B5FD', // Roxo
    '#FDBA74', // Laranja
    '#F9A8D4', // Rosa
    '#FCA5A5'  // Vermelho
  ];

  let selectedColor = '#FBBF24';
  let onCategorySubmit = null;

  function renderSwatches() {
    if (!catSwatches) return;
    const btns = PRESET_COLORS.map((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `category-color-swatch${selectedColor.toUpperCase() === hex ? ' is-selected' : ''}`;
      btn.style.backgroundColor = hex;
      btn.setAttribute('aria-label', `Cor ${hex}`);
      btn.addEventListener('click', () => {
        selectedColor = hex;
        if (catColorPicker) catColorPicker.value = hex;
        renderSwatches();
      });
      return btn;
    });
    catSwatches.replaceChildren(...btns);
  }

  function closeCategory() {
    if (!catBackdrop) return;
    catBackdrop.classList.remove('is-open');
    onCategorySubmit = null;
    syncModalLock();
  }

  function openCategory(options = {}) {
    if (!catBackdrop) return;
    const isEdit = Boolean(options.category);
    if (catTitle) catTitle.textContent = isEdit ? 'Editar Categoria' : 'Nova Categoria';
    if (catNameInput) catNameInput.value = isEdit ? options.category.nome || '' : '';
    selectedColor = (isEdit && options.category.cor ? options.category.cor : '#FBBF24').toUpperCase();
    if (catColorPicker) catColorPicker.value = selectedColor;
    onCategorySubmit = options.onSubmit || null;
    renderSwatches();
    catBackdrop.classList.add('is-open');
    syncModalLock();
    if (catNameInput) {
      catNameInput.focus();
      catNameInput.select();
    }
  }

  if (catColorPicker) {
    catColorPicker.addEventListener('input', () => {
      selectedColor = catColorPicker.value.toUpperCase();
      renderSwatches();
    });
  }
  if (catClose) catClose.addEventListener('click', closeCategory);
  if (catCancel) catCancel.addEventListener('click', closeCategory);
  if (catBackdrop) {
    catBackdrop.addEventListener('click', (e) => {
      if (e.target === catBackdrop) closeCategory();
    });
  }
  if (catForm) {
    catForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = catNameInput ? catNameInput.value.trim() : '';
      if (!nome || typeof onCategorySubmit !== 'function') return;
      const cb = onCategorySubmit;
      await cb({ nome, cor: selectedColor });
      closeCategory();
    });
  }

  window.ArquivosCategoryModal = { open: openCategory, close: closeCategory };
})();
