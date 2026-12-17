'use strict';

(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DEFAULT_DURATION_MS = 2800;
  const MAX_VISIBLE_TOASTS = 3;
  let containerEl = null;

  function ensureContainer() {
    if (containerEl && document.body.contains(containerEl)) return containerEl;
    containerEl = document.createElement('div');
    containerEl.className = 'boss-toast-container';
    containerEl.setAttribute('aria-live', 'polite');
    containerEl.setAttribute('aria-atomic', 'false');
    document.body.appendChild(containerEl);
    return containerEl;
  }

  function buildIcon(type) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('boss-toast-icon');

    if (type === 'error') {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', '12');
      circle.setAttribute('cy', '12');
      circle.setAttribute('r', '9');
      const l1 = document.createElementNS(SVG_NS, 'line');
      l1.setAttribute('x1', '15');
      l1.setAttribute('y1', '9');
      l1.setAttribute('x2', '9');
      l1.setAttribute('y2', '15');
      const l2 = document.createElementNS(SVG_NS, 'line');
      l2.setAttribute('x1', '9');
      l2.setAttribute('y1', '9');
      l2.setAttribute('x2', '15');
      l2.setAttribute('y2', '15');
      svg.append(circle, l1, l2);
      return svg;
    }

    if (type === 'info') {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', '12');
      circle.setAttribute('cy', '12');
      circle.setAttribute('r', '9');
      const l1 = document.createElementNS(SVG_NS, 'line');
      l1.setAttribute('x1', '12');
      l1.setAttribute('y1', '16');
      l1.setAttribute('x2', '12');
      l1.setAttribute('y2', '12');
      const l2 = document.createElementNS(SVG_NS, 'line');
      l2.setAttribute('x1', '12');
      l2.setAttribute('y1', '8');
      l2.setAttribute('x2', '12.01');
      l2.setAttribute('y2', '8');
      svg.append(circle, l1, l2);
      return svg;
    }

    // success (check circle)
    const path1 = document.createElementNS(SVG_NS, 'path');
    path1.setAttribute('d', 'M22 11.08V12a10 10 0 1 1-5.93-9.14');
    const poly = document.createElementNS(SVG_NS, 'polyline');
    poly.setAttribute('points', '22 4 12 14.01 9 11.01');
    svg.append(path1, poly);
    return svg;
  }

  function dismissToast(toastEl) {
    if (!toastEl || toastEl.dataset.closing === '1') return;
    toastEl.dataset.closing = '1';
    toastEl.classList.remove('is-visible');
    toastEl.classList.add('is-leaving');
    window.setTimeout(() => {
      if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    }, 180);
  }

  function show(message, options) {
    const text = String(message || '').trim();
    if (!text) return null;

    const opts = options && typeof options === 'object' ? options : {};
    const type = opts.type === 'error' || opts.type === 'info' ? opts.type : 'success';
    const rawDuration = Number(opts.duration);
    const duration = Number.isFinite(rawDuration) && rawDuration >= 1000 ? rawDuration : DEFAULT_DURATION_MS;

    const container = ensureContainer();
    while (container.children.length >= MAX_VISIBLE_TOASTS) {
      const oldest = container.firstElementChild;
      if (oldest) container.removeChild(oldest);
      else break;
    }

    const toast = document.createElement('div');
    toast.className = `boss-toast is-${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const icon = buildIcon(type);
    const msgEl = document.createElement('span');
    msgEl.className = 'boss-toast-message';
    msgEl.textContent = text;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'boss-toast-close';
    closeBtn.setAttribute('aria-label', 'Fechar notificação');
    closeBtn.textContent = '×';

    let timerId = null;
    closeBtn.addEventListener('click', () => {
      if (timerId) window.clearTimeout(timerId);
      dismissToast(toast);
    });

    toast.append(icon, msgEl, closeBtn);
    container.appendChild(toast);

    window.requestAnimationFrame(() => {
      toast.classList.add('is-visible');
    });

    timerId = window.setTimeout(() => {
      dismissToast(toast);
    }, duration);

    return toast;
  }

  window.BossToast = {
    show,
    success: (message, duration) => show(message, { type: 'success', duration }),
    error: (message, duration) => show(message, { type: 'error', duration }),
    info: (message, duration) => show(message, { type: 'info', duration })
  };
})();
