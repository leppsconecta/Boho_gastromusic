(function initParceriasModal() {
  const backdrop = document.getElementById('parceriaModalBackdrop');
  const closeBtn = document.getElementById('parceriaModalClose');
  const subtitleEl = document.getElementById('parceriaModalSubtitle');
  const bodyEl = document.getElementById('parceriaModalBody');
  const statusSelect = document.getElementById('modalStatusSelect');
  const saveBtn = document.getElementById('saveParceriaStatusBtn');
  const deleteBtn = document.getElementById('deleteParceriaBtn');
  const shellEl = document.querySelector('.painel-shell');

  let currentItem = null;
  let onSaveCallback = null;
  let onDeleteCallback = null;

  function createDetailRow(label, value, extraClass = '') {
    const row = document.createElement('div');
    row.className = `consumacao-detail-item ${extraClass}`.trim();

    const labelEl = document.createElement('span');
    labelEl.className = 'consumacao-detail-label';
    labelEl.textContent = label;

    const valueEl = document.createElement('span');
    valueEl.className = 'consumacao-detail-value';
    valueEl.textContent = value || '—';

    row.append(labelEl, valueEl);
    return row;
  }

  function renderBody(item) {
    const container = document.createElement('div');
    container.className = 'consumacao-detail-grid';

    container.append(
      createDetailRow('Contato (WhatsApp)', item.telefone),
      createDetailRow('Instagram', item.instagram || 'Não informado'),
      createDetailRow('TikTok', item.tiktok || 'Não informado')
    );

    if (Array.isArray(item.outros_links) && item.outros_links.length > 0) {
      container.appendChild(createDetailRow('Outros Links', item.outros_links.join(' | '), 'is-full'));
    }

    container.appendChild(createDetailRow('Descrição', item.descricao || '—', 'is-full'));
    bodyEl.replaceChildren(container);
  }

  function open(item, { onSave, onDelete }) {
    currentItem = item;
    onSaveCallback = onSave;
    onDeleteCallback = onDelete;

    if (subtitleEl) {
      subtitleEl.textContent = `${item.nome || 'Solicitante'} • #${item.codigo || '----'}`;
    }
    if (statusSelect) {
      statusSelect.value = item.status || 'Pendente';
    }

    renderBody(item);
    backdrop.classList.add('is-open');
    document.body.classList.add('modal-open');
    if (shellEl) shellEl.setAttribute('inert', '');
  }

  function close() {
    backdrop.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    if (shellEl) shellEl.removeAttribute('inert');
    currentItem = null;
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', close);
  }

  if (backdrop) {
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && backdrop && backdrop.classList.contains('is-open')) {
      close();
    }
  });

  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      if (!currentItem || !onSaveCallback) return;
      saveBtn.disabled = true;
      try {
        await onSaveCallback(currentItem.id, statusSelect.value);
        close();
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (!currentItem || !onDeleteCallback) return;
      if (!window.confirm(`Excluir a solicitação de parceria #${currentItem.codigo}?`)) return;
      deleteBtn.disabled = true;
      try {
        await onDeleteCallback(currentItem.id);
        close();
      } finally {
        deleteBtn.disabled = false;
      }
    });
  }

  window.ParceriasModal = {
    open,
    close
  };
})();
