(() => {
  'use strict';

  async function fetchMenu() {
    const response = await fetch('/api/public-consultas?resource=menu', {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || !data.success) {
      throw new Error((data && data.message) || 'Erro ao carregar cardápio.');
    }
    return {
      categorias: Array.isArray(data.categorias) ? data.categorias : [],
      itens: Array.isArray(data.itens) ? data.itens : []
    };
  }

  async function submitFeedback(payload) {
    const response = await fetch('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || !data.success) {
      throw new Error((data && data.message) || 'Erro ao enviar avaliação.');
    }
    return data;
  }

  async function submitParceria(payload) {
    const response = await fetch('/api/parcerias', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || !data.success) {
      throw new Error((data && data.message) || 'Erro ao enviar proposta de parceria.');
    }
    return data;
  }

  async function submitReserva(payload) {
    const response = await fetch('/api/reservas', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || !data.success) {
      throw new Error((data && data.message) || 'Erro ao solicitar reserva.');
    }
    return data;
  }

  window.MenuService = {
    fetchMenu,
    submitFeedback,
    submitParceria,
    submitReserva
  };
})();
