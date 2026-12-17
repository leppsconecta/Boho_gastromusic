'use strict';

window.AuthUI = (function () {
  const formEl = document.getElementById('authForm');
  const emailEl = document.getElementById('authEmail');
  const passwordEl = document.getElementById('authPassword');
  const errorEl = document.getElementById('authError');
  const submitEl = document.getElementById('authSubmit');

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function clearError() {
    if (!errorEl) return;
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  function setLoading(loading) {
    if (!submitEl) return;
    submitEl.disabled = loading;
    submitEl.textContent = loading ? 'Entrando...' : 'Entrar';
  }

  function getCredentials() {
    return {
      email: emailEl ? emailEl.value.trim() : '',
      password: passwordEl ? passwordEl.value : ''
    };
  }

  return {
    formEl,
    showError,
    clearError,
    setLoading,
    getCredentials
  };
})();
