(() => {
  if (window.BossConfirm && typeof window.BossConfirm.ask === 'function') return;

  let backdrop = null;
  let titleEl = null;
  let messageEl = null;
  let cancelBtn = null;
  let confirmBtn = null;
  let activeResolve = null;

  function ensureModal() {
    if (backdrop) return;

    backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop is-confirm-layer';
    backdrop.id = 'bossConfirmBackdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'bossConfirmTitle');

    const box = document.createElement('div');
    box.className = 'modal-box modal-box-confirm';

    const header = document.createElement('div');
    header.className = 'modal-header';

    titleEl = document.createElement('h2');
    titleEl.className = 'modal-title';
    titleEl.id = 'bossConfirmTitle';
    titleEl.textContent = 'Confirmar ação';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close';
    closeBtn.setAttribute('aria-label', 'Fechar confirmação');
    closeBtn.textContent = '\u00d7';
    closeBtn.addEventListener('click', () => finish(false));

    header.append(titleEl, closeBtn);

    const body = document.createElement('div');
    body.className = 'modal-body';

    messageEl = document.createElement('p');
    messageEl.className = 'confirm-message';
    messageEl.textContent = '';

    const actions = document.createElement('div');
    actions.className = 'confirm-actions';

    cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-flat';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', () => finish(false));

    confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn-primary';
    confirmBtn.textContent = 'Confirmar';
    confirmBtn.addEventListener('click', () => finish(true));

    actions.append(cancelBtn, confirmBtn);
    body.append(messageEl, actions);
    box.append(header, body);
    backdrop.appendChild(box);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
        finish(false);
      }
    });

    document.body.appendChild(backdrop);
  }

  function finish(result) {
    if (!backdrop) return;
    backdrop.classList.remove('is-open');
    const resolve = activeResolve;
    activeResolve = null;
    if (typeof resolve === 'function') resolve(Boolean(result));
  }

  function ask(options = {}) {
    ensureModal();
    if (typeof activeResolve === 'function') {
      activeResolve(false);
      activeResolve = null;
    }

    titleEl.textContent = options.title || 'Confirmar ação';
    messageEl.textContent = options.message || 'Deseja continuar?';
    cancelBtn.textContent = options.cancelLabel || options.cancelText || 'Cancelar';
    confirmBtn.textContent = options.confirmLabel || options.confirmText || 'Confirmar';

    confirmBtn.className = options.danger ? 'btn-danger-outline' : 'btn-primary';

    backdrop.classList.add('is-open');
    confirmBtn.focus();

    return new Promise((resolve) => {
      activeResolve = resolve;
    });
  }

  window.BossConfirm = { ask };
})();
