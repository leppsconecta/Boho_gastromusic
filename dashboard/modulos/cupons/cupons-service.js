(function () {
  'use strict';

  const STORE_PREFIX = 'cupons:';
  const LIST_KEY = 'cupons:list';
  const HIST_KEY = 'cupons:historico';
  const FEEDBACKS_KEY = 'cupons:feedbacks:com_telefone';

  async function requestJson(url, options) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async function fetchList() {
    const { res, data } = await requestJson('/api/painel/cupons');
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Não foi possível carregar os cupons.');
    }
    return data;
  }

  function subscribeList({ onData, onError }) {
    if (window.BossStore) {
      const unsubscribe = window.BossStore.subscribe(
        LIST_KEY,
        fetchList,
        onData,
        { staleTimeMs: 30000, onError }
      );
      return { unsubscribe, hasCache: Boolean(window.BossStore.getCached(LIST_KEY)) };
    }
    fetchList().then(onData).catch(onError);
    return { unsubscribe: null, hasCache: false };
  }

  async function create(payload) {
    const { res, data } = await requestJson('/api/painel/cupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payload)
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao cadastrar cupom.');
    }
    return data;
  }

  async function update(payload) {
    const { res, data } = await requestJson('/api/painel/cupons', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payload)
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao atualizar cupom.');
    }
    return data;
  }

  async function remove(id) {
    const { res, data } = await requestJson('/api/painel/cupons', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ id })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao excluir cupom.');
    }
    return data;
  }

  async function fetchHistorico() {
    const { res, data } = await requestJson('/api/painel/cupons?resource=historico');
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao carregar histórico de cupons.');
    }
    return data;
  }

  async function logHistorico(payload) {
    const { res, data } = await requestJson('/api/painel/cupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        action: 'log_historico',
        ...payload
      })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao registrar envio no histórico.');
    }
    return data;
  }

  async function fetchFeedbacksComTelefone(q = '') {
    const params = new URLSearchParams({
      page: '1',
      limit: '20',
      tipo: 'all',
      fonte: 'all',
      com_telefone: '1'
    });
    const trimmed = String(q || '').trim();
    if (trimmed) params.set('q', trimmed);

    const { res, data } = await requestJson(`/api/painel/feedbacks?${params.toString()}`);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao carregar contatos das pesquisas.');
    }
    return data;
  }

  function subscribeFeedbacks({ onData, onError }) {
    if (window.BossStore) {
      window.BossStore.subscribe(
        FEEDBACKS_KEY,
        () => fetchFeedbacksComTelefone(''),
        onData,
        { staleTimeMs: 30000, onError }
      );
      return;
    }
    fetchFeedbacksComTelefone('').then(onData).catch(onError);
  }

  function invalidateListCache() {
    if (window.BossStore && typeof window.BossStore.invalidate === 'function') {
      window.BossStore.invalidate(STORE_PREFIX);
    }
  }

  window.CuponsService = {
    LIST_KEY,
    HIST_KEY,
    FEEDBACKS_KEY,
    fetchList,
    subscribeList,
    create,
    update,
    remove,
    fetchHistorico,
    logHistorico,
    fetchFeedbacksComTelefone,
    subscribeFeedbacks,
    invalidateListCache
  };
})();
