'use strict';

(function () {
  const service = window.AuthService;
  const ui = window.AuthUI;

  if (!service || !ui || !ui.formEl) return;

  const passwordInput = document.getElementById('authPassword');
  const togglePasswordBtn = document.getElementById('authTogglePassword');
  if (passwordInput && togglePasswordBtn) {
    togglePasswordBtn.addEventListener('click', () => {
      const isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      togglePasswordBtn.setAttribute('aria-pressed', String(isHidden));
      togglePasswordBtn.setAttribute('aria-label', isHidden ? 'Ocultar senha' : 'Mostrar senha');
    });
  }

  service.checkSession()
    .then((data) => {
      if (data && data.authenticated) {
        window.location.replace('/dashboard');
      }
    })
    .catch(() => {});

  ui.formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    ui.clearError();

    const { email, password } = ui.getCredentials();
    if (!email || !password) {
      ui.showError('Preencha e-mail e senha.');
      return;
    }

    ui.setLoading(true);
    try {
      await service.login(email, password);
      window.location.replace('/dashboard');
    } catch (err) {
      ui.showError(err.message || 'Não foi possível entrar.');
      ui.setLoading(false);
    }
  });
})();
