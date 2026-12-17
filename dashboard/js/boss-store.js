'use strict';

/**
 * BossStore — Camada global de performance, cache SWR, Optimistic UI e sincronização
 * para todos os módulos do Painel THE BOSS Burger.
 *
 * Regras:
 * - Zero dependências externas, zero inline scripts (CSP estrita).
 * - Zero polling/timers contínuos: usa SWR + Focus/Visibility + BroadcastChannel + Realtime opcional.
 */
(function () {
  const CACHE_PREFIX = 'boss:swr:v1:';
  const CHANNEL_NAME = 'boss_panel_sync';
  const DEFAULT_STALE_MS = 30000;
  const FOCUS_COOLDOWN_MS = 15000;

  const memoryCache = new Map();
  const inflightMap = new Map();
  const subscribers = new Map(); // key -> Set<{ onData, fetcher, staleTimeMs }>
  const lastRevalidateAt = new Map();
  const mutationSeq = new Map(); // key -> number (evita que GET antigo sobrescreva mutação otimista)

  let lastFocusSyncAt = 0;
  let broadcastChannel = null;
  let realtimeSocket = null;
  let realtimeHeartbeatTimer = null;
  let realtimeConnected = false;

  // =========================================================================
  // Utilitários Internos
  // =========================================================================

  function fastHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function safeReadStorage(key) {
    try {
      const raw = window.localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function safeWriteStorage(key, entry) {
    try {
      window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // Ignora erro de quota ou modo privado; memoryCache continua ativo
    }
  }

  function safeRemoveStorage(key) {
    try {
      window.localStorage.removeItem(CACHE_PREFIX + key);
    } catch {
      // noop
    }
  }

  function cloneData(value) {
    if (value === undefined || value === null) return value;
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }

  function getCachedEntry(key) {
    if (memoryCache.has(key)) {
      return memoryCache.get(key);
    }
    const stored = safeReadStorage(key);
    if (stored) {
      memoryCache.set(key, stored);
      return stored;
    }
    return null;
  }

  function setCachedEntry(key, data) {
    const serialized = JSON.stringify(data);
    const entry = {
      data,
      ts: Date.now(),
      hash: fastHash(serialized)
    };
    memoryCache.set(key, entry);
    safeWriteStorage(key, entry);
    return entry;
  }

  function notifySubscribers(key, data, meta) {
    const subs = subscribers.get(key);
    if (!subs || subs.size === 0) return;
    subs.forEach((sub) => {
      try {
        sub.onData(cloneData(data), meta);
      } catch (err) {
        console.error('[BossStore] Erro no listener:', err);
      }
    });
  }

  function getMatchingKeys(prefix) {
    const keys = new Set();
    for (const k of memoryCache.keys()) {
      if (k === prefix || k.startsWith(prefix)) keys.add(k);
    }
    for (const k of subscribers.keys()) {
      if (k === prefix || k.startsWith(prefix)) keys.add(k);
    }
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const fullKey = window.localStorage.key(i);
        if (fullKey && fullKey.startsWith(CACHE_PREFIX)) {
          const shortKey = fullKey.slice(CACHE_PREFIX.length);
          if (shortKey === prefix || shortKey.startsWith(prefix)) {
            keys.add(shortKey);
          }
        }
      }
    } catch {
      // noop
    }
    return Array.from(keys);
  }

  // =========================================================================
  // Core SWR: Fetch + Deduplicação + Revalidação
  // =========================================================================

  async function revalidate(key, fetcher, options) {
    const opts = options || {};
    if (inflightMap.has(key)) {
      return inflightMap.get(key);
    }

    const startSeq = mutationSeq.get(key) || 0;

    const promise = (async () => {
      try {
        const previous = getCachedEntry(key);
        const freshData = await fetcher();

        // Se houve mutação otimista/local enquanto este GET estava em voo, descarta o GET obsoleto
        if ((mutationSeq.get(key) || 0) !== startSeq) {
          return previous ? previous.data : freshData;
        }

        const freshSerialized = JSON.stringify(freshData);
        const freshHash = fastHash(freshSerialized);

        const changed = !previous || previous.hash !== freshHash;
        setCachedEntry(key, freshData);
        lastRevalidateAt.set(key, Date.now());

        if (changed || opts.notifyAlways) {
          notifySubscribers(key, freshData, { fromCache: false, stale: false });
        }
        return freshData;
      } finally {
        inflightMap.delete(key);
      }
    })();

    inflightMap.set(key, promise);
    return promise;
  }

  function subscribe(key, fetcher, onData, options) {
    const opts = options || {};
    const staleTimeMs = typeof opts.staleTimeMs === 'number' ? opts.staleTimeMs : DEFAULT_STALE_MS;

    if (!subscribers.has(key)) {
      subscribers.set(key, new Set());
    }
    const subEntry = { onData, fetcher, staleTimeMs };
    subscribers.get(key).add(subEntry);

    const cached = getCachedEntry(key);
    const now = Date.now();
    const isStale = !cached || (now - cached.ts > staleTimeMs);

    if (cached) {
      onData(cloneData(cached.data), { fromCache: true, stale: isStale });
    }

    if (isStale || opts.force) {
      revalidate(key, fetcher, { notifyAlways: !cached }).catch((err) => {
        if (!cached && typeof opts.onError === 'function') {
          opts.onError(err);
        }
      });
    }

    return function unsubscribe() {
      const set = subscribers.get(key);
      if (!set) return;
      set.delete(subEntry);
      if (set.size === 0) {
        subscribers.delete(key);
      }
    };
  }

  // =========================================================================
  // Atualização Otimista (Optimistic UI)
  // =========================================================================

  async function mutate(prefix, config) {
    const { applyLocal, requestFn, reconcile, onError } = config || {};
    const targetKeys = getMatchingKeys(prefix);
    const snapshots = new Map();

    // 1. Aplica imediatamente no cache local + notifica UI (0ms)
    if (typeof applyLocal === 'function') {
      targetKeys.forEach((key) => {
        mutationSeq.set(key, (mutationSeq.get(key) || 0) + 1);
        inflightMap.delete(key);
        const entry = getCachedEntry(key);
        if (!entry) return;
        snapshots.set(key, cloneData(entry));
        const nextData = applyLocal(cloneData(entry.data), key);
        if (nextData !== undefined) {
          setCachedEntry(key, nextData);
          notifySubscribers(key, nextData, { fromCache: false, optimistic: true });
        }
      });
    }

    // 2. Executa requisição real em segundo plano
    try {
      const serverResult = await requestFn();

      if (typeof reconcile === 'function') {
        targetKeys.forEach((key) => {
          const entry = getCachedEntry(key);
          if (!entry) return;
          const reconciled = reconcile(cloneData(entry.data), serverResult, key);
          if (reconciled !== undefined) {
            setCachedEntry(key, reconciled);
            notifySubscribers(key, reconciled, { fromCache: false, optimistic: false });
          }
        });
      }

      broadcastSync({ type: 'invalidate', prefix });
      return serverResult;
    } catch (err) {
      // 3. Rollback em caso de falha no servidor
      snapshots.forEach((snap, key) => {
        memoryCache.set(key, snap);
        safeWriteStorage(key, snap);
        notifySubscribers(key, snap.data, { fromCache: false, rollback: true });
      });

      if (typeof onError === 'function') {
        onError(err);
      }
      throw err;
    }
  }

  // =========================================================================
  // Invalidação & Prefetch Leve Único
  // =========================================================================

  function invalidate(prefix, options) {
    const opts = options || {};
    const keys = getMatchingKeys(prefix);
    keys.forEach((key) => {
      const entry = getCachedEntry(key);
      if (entry) {
        entry.ts = 0; // Marca como stale sem apagar exibição imediata
        memoryCache.set(key, entry);
        safeWriteStorage(key, entry);
      }
      const subs = subscribers.get(key);
      if (subs && subs.size > 0) {
        const firstSub = subs.values().next().value;
        if (firstSub && typeof firstSub.fetcher === 'function') {
          revalidate(key, firstSub.fetcher, { notifyAlways: false }).catch(() => {});
        }
      }
    });

    if (!opts.silent) {
      broadcastSync({ type: 'invalidate', prefix });
    }
  }

  function prefetch(items) {
    if (!Array.isArray(items) || items.length === 0) return;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.saveData) return;
    if (document.hidden) return;

    const run = () => {
      items.forEach((item) => {
        if (!item || !item.key || typeof item.fetcher !== 'function') return;
        const staleMs = typeof item.staleTimeMs === 'number' ? item.staleTimeMs : DEFAULT_STALE_MS;
        const cached = getCachedEntry(item.key);
        if (cached && Date.now() - cached.ts < staleMs) return;
        revalidate(item.key, item.fetcher, { notifyAlways: false }).catch(() => {});
      });
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 1200 });
    } else {
      window.setTimeout(run, 150);
    }
  }

  function clearAll() {
    memoryCache.clear();
    lastRevalidateAt.clear();
    try {
      const toDelete = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) toDelete.push(k);
      }
      toDelete.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // noop
    }
    broadcastSync({ type: 'clear' });
  }

  // =========================================================================
  // Sincronização Entre Abas (BroadcastChannel) + Focus Revalidation
  // =========================================================================

  function handleSyncMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'clear') {
      memoryCache.clear();
      return;
    }
    if (msg.type === 'invalidate' && msg.prefix) {
      invalidate(msg.prefix, { silent: true });
    }
  }

  function broadcastSync(msg) {
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage(msg);
      } catch {
        // noop
      }
    }
  }

  function revalidateActiveSubscribers() {
    const now = Date.now();
    if (now - lastFocusSyncAt < FOCUS_COOLDOWN_MS) return;
    lastFocusSyncAt = now;

    subscribers.forEach((subs, key) => {
      const firstSub = subs.values().next().value;
      if (!firstSub || typeof firstSub.fetcher !== 'function') return;
      const last = lastRevalidateAt.get(key) || 0;
      if (now - last < FOCUS_COOLDOWN_MS) return;
      revalidate(key, firstSub.fetcher, { notifyAlways: false }).catch(() => {});
    });
  }

  function initSyncListeners() {
    if (typeof window.BroadcastChannel === 'function') {
      broadcastChannel = new window.BroadcastChannel(CHANNEL_NAME);
      broadcastChannel.addEventListener('message', (event) => {
        handleSyncMessage(event.data);
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        revalidateActiveSubscribers();
      }
    });

    window.addEventListener('focus', () => {
      if (!document.hidden) {
        revalidateActiveSubscribers();
      }
    });

    window.addEventListener('online', () => {
      revalidateActiveSubscribers();
    });
  }

  // =========================================================================
  // Realtime Broadcast Opcional (sem chaves expostas no front)
  // =========================================================================

  function connectRealtime(config) {
    if (!config || !config.wsUrl || !config.token || !config.topic) return;
    if (realtimeConnected || realtimeSocket) return;

    try {
      const url = `${config.wsUrl}?apikey=${encodeURIComponent(config.anonKey || '')}&vsn=1.0.0`;
      realtimeSocket = new WebSocket(url);

      realtimeSocket.addEventListener('open', () => {
        realtimeConnected = true;
        realtimeSocket.send(JSON.stringify({
          topic: `realtime:${config.topic}`,
          event: 'phx_join',
          payload: {
            config: { broadcast: { self: false } },
            access_token: config.token
          },
          ref: '1'
        }));

        realtimeHeartbeatTimer = window.setInterval(() => {
          if (realtimeSocket && realtimeSocket.readyState === WebSocket.OPEN) {
            realtimeSocket.send(JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: String(Date.now())
            }));
          }
        }, 25000);
      });

      realtimeSocket.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg && msg.event === 'broadcast' && msg.payload && msg.payload.payload) {
            const detail = msg.payload.payload;
            if (detail.module) {
              invalidate(`${detail.module}:`, { silent: true });
            }
          }
        } catch {
          // noop
        }
      });

      realtimeSocket.addEventListener('close', () => {
        realtimeConnected = false;
        realtimeSocket = null;
        if (realtimeHeartbeatTimer) {
          window.clearInterval(realtimeHeartbeatTimer);
          realtimeHeartbeatTimer = null;
        }
      });
    } catch {
      realtimeConnected = false;
    }
  }

  initSyncListeners();

  window.BossStore = {
    subscribe,
    mutate,
    invalidate,
    prefetch,
    clearAll,
    connectRealtime,
    getCached: (key) => {
      const entry = getCachedEntry(key);
      return entry ? cloneData(entry.data) : null;
    }
  };
})();
