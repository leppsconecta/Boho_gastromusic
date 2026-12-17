(function () {
  'use strict';

  const STORE_PREFIX = 'consumacoes:list:';
  const FEEDBACKS_CACHE_KEY = 'consumacoes:feedbacks:com_telefone';

  async function requestJson(url, options) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  function buildCacheKey({ page, status, q }) {
    const normalizedQ = String(q || '').trim().toLowerCase();
    return `${STORE_PREFIX}p=${page}:s=${status}:q=${encodeURIComponent(normalizedQ)}`;
  }

  async function fetchList({ page, limit, status, q }) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      status: String(status || 'all')
    });
    const trimmedQ = String(q || '').trim();
    if (trimmedQ) params.set('q', trimmedQ);

    const { res, data } = await requestJson(`/api/painel/consumacoes?${params.toString()}`);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Não foi possível carregar as consumações.');
    }
    return data;
  }

  function subscribeList({ key, params, onData, onError }) {
    const fetcher = () => fetchList(params);
    const hasCache = Boolean(window.BossStore && window.BossStore.getCached(key));

    if (window.BossStore) {
      const unsubscribe = window.BossStore.subscribe(
        key,
        fetcher,
        onData,
        {
          staleTimeMs: 30000,
          onError
        }
      );
      return { unsubscribe, hasCache };
    }

    fetcher()
      .then(onData)
      .catch(onError);
    return { unsubscribe: null, hasCache: false };
  }

  async function create(payloadBody) {
    const { res, data } = await requestJson('/api/painel/consumacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payloadBody)
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao cadastrar consumação.');
    }
    return data;
  }

  async function update(payloadBody) {
    const { res, data } = await requestJson('/api/painel/consumacoes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify(payloadBody)
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao atualizar consumação.');
    }
    return data;
  }

  async function remove(id) {
    const { res, data } = await requestJson('/api/painel/consumacoes', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ id })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao excluir consumação.');
    }
    return data;
  }

  function logHistorico(payloadBody) {
    return fetch('/api/painel/consumacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        action: 'log_historico',
        ...payloadBody
      })
    }).catch(() => {});
  }

  async function fetchHistorico() {
    const { res, data } = await requestJson('/api/painel/consumacoes?resource=historico');
    if (res.ok && data.success && Array.isArray(data.items)) {
      return data.items;
    }
    return null;
  }

  async function fetchFeedbacksComTelefone() {
    const { res, data } = await requestJson('/api/painel/feedbacks?page=1&limit=20&tipo=all&fonte=all&com_telefone=1');
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao carregar feedbacks.');
    }
    return data;
  }

  function subscribeFeedbacks({ onData, onError }) {
    if (window.BossStore) {
      window.BossStore.subscribe(
        FEEDBACKS_CACHE_KEY,
        fetchFeedbacksComTelefone,
        onData,
        {
          staleTimeMs: 30000,
          onError
        }
      );
      return;
    }

    fetchFeedbacksComTelefone()
      .then(onData)
      .catch(onError);
  }

  async function fetchReservasForPrint() {
    const { res, data } = await requestJson('/api/painel/reservas?page=1&limit=20&status=all');
    if (res.ok && data.success && Array.isArray(data.items)) {
      return data.items;
    }
    return null;
  }

  function hasStore() {
    return Boolean(window.BossStore);
  }

  function mutate(options) {
    if (!window.BossStore) return null;
    return window.BossStore.mutate(STORE_PREFIX, options);
  }

  window.ConsumacoesService = {
    STORE_PREFIX,
    buildCacheKey,
    fetchList,
    subscribeList,
    create,
    update,
    remove,
    logHistorico,
    fetchHistorico,
    subscribeFeedbacks,
    fetchReservasForPrint,
    hasStore,
    mutate
  };
})();
