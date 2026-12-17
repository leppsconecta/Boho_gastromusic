(function () {
  'use strict';

  const LIST_KEY = 'cardapio:list';

  async function requestJson(url, options) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async function fetchList() {
    const { res, data } = await requestJson('/api/painel/cardapio');
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Não foi possível carregar o cardápio.');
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

  function invalidateCache() {
    if (window.BossStore && typeof window.BossStore.invalidate === 'function') {
      window.BossStore.invalidate(LIST_KEY);
    }
  }

  async function createCategory(name) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ action: 'create_category', name })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao criar categoria.');
    }
    invalidateCache();
    return data;
  }

  async function createSubcategory(categoryId, name) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ action: 'create_subcategory', categoryId, name })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao criar subcategoria.');
    }
    invalidateCache();
    return data;
  }

  async function createProduct(payload) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao cadastrar produto.');
    }
    invalidateCache();
    return data;
  }

  async function updateProduct(payload) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao atualizar produto.');
    }
    invalidateCache();
    return data;
  }

  async function deleteProduct(id) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ id })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao excluir produto.');
    }
    invalidateCache();
    return data;
  }

  async function fetchHistorico() {
    const { res, data } = await requestJson('/api/painel/cardapio?resource=historico');
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao carregar histórico do cardápio.');
    }
    return data;
  }

  async function renameCategory(id, name) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rename_category', id, name })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao renomear categoria.');
    }
    invalidateCache();
    return data;
  }

  async function renameSubcategory(categoryId, oldName, newName) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rename_subcategory', categoryId, oldName, newName })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao renomear subcategoria.');
    }
    invalidateCache();
    return data;
  }

  async function deleteCategory(id) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_category', id })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao excluir categoria.');
    }
    invalidateCache();
    return data;
  }

  async function deleteSubcategory(categoryId, name) {
    const { res, data } = await requestJson('/api/painel/cardapio', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_subcategory', categoryId, name })
    });
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao excluir subcategoria.');
    }
    invalidateCache();
    return data;
  }

  window.CardapioService = {
    subscribeList,
    fetchList,
    fetchHistorico,
    createCategory,
    createSubcategory,
    renameCategory,
    renameSubcategory,
    deleteCategory,
    deleteSubcategory,
    createProduct,
    updateProduct,
    deleteProduct
  };
})();
