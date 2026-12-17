'use strict';

window.AuthService = (function () {
  async function checkSession() {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'same-origin'
    });
    if (!res.ok) return { authenticated: false };
    return res.json();
  }

  async function login(email, password) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 404) {
      throw new Error('API de login indisponível. Reinicie o npm run dev no terminal.');
    }
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'E-mail ou senha inválidos.');
    }
    return data;
  }

  return {
    checkSession,
    login
  };
})();
