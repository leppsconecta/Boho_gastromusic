(function initParceriasService() {
  const API_URL = '/api/painel/parcerias';

  async function request(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.message || 'Erro ao comunicar com o servidor.');
    }
    return data;
  }

  async function list({ limit = 20, offset = 0, status = 'all', tipo = 'all', search = '' } = {}) {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    if (status && status !== 'all') params.set('status', status);
    if (tipo && tipo !== 'all') params.set('tipo', tipo);
    if (search) params.set('search', search);
    return request(`${API_URL}?${params.toString()}`, { method: 'GET' });
  }

  async function updateStatus(id, status) {
    return request(API_URL, {
      method: 'PATCH',
      body: JSON.stringify({ id, status })
    });
  }

  async function remove(id) {
    return request(`${API_URL}?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  window.ParceriasService = {
    list,
    updateStatus,
    remove
  };
})();
