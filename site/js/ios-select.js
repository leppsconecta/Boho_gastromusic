'use strict';

(function () {
  const selects = document.querySelectorAll('.career-form select.form-select');
  if (!selects.length) return;

  let overlay = null;
  let wheelEl = null;
  let activeSelect = null;
  let activeSyncFn = null;

  function createChevronSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('ios-trigger-chevron');

    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', '6 9 12 15 18 9');
    svg.appendChild(poly);
    return svg;
  }

  function syncSiteModalLock() {
    const anyOpen = Boolean(
      document.querySelector('.ios-picker-overlay:not(.is-hidden), .success-modal-overlay:not(.is-hidden)')
    );
    document.documentElement.classList.toggle('has-site-modal', anyOpen);
    document.body.classList.toggle('has-site-modal', anyOpen);

    if (window.__lenis) {
      if (anyOpen) window.__lenis.stop();
      else window.__lenis.start();
    }

    document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
      if (anyOpen) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }

  function ensureSheetDom() {
    if (overlay) return;

    overlay = document.createElement('div');
    overlay.id = 'iosSelectPickerModal';
    overlay.className = 'ios-picker-overlay is-hidden';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Selecionar opção');

    const sheet = document.createElement('div');
    sheet.className = 'ios-picker-sheet ios-picker-sheet-sm';

    wheelEl = document.createElement('div');
    wheelEl.className = 'ios-time-wheel';
    wheelEl.setAttribute('role', 'listbox');

    sheet.appendChild(wheelEl);
    overlay.appendChild(sheet);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeSheet();
    });

    // Impede rolagem do fundo ao arrastar/rolar fora da lista
    overlay.addEventListener('wheel', (e) => {
      if (!e.target.closest('.ios-time-wheel')) e.preventDefault();
    }, { passive: false });

    overlay.addEventListener('touchmove', (e) => {
      if (!e.target.closest('.ios-time-wheel')) e.preventDefault();
    }, { passive: false });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.classList.contains('is-hidden')) {
        closeSheet();
      }
    });
  }

  function focusOtherRoleFieldIfNeeded(selectEl) {
    if (!selectEl || selectEl.id !== 'roleSelect' || selectEl.value !== 'Outro') return;
    const otherGroup = document.getElementById('otherRoleGroup');
    const otherInput = document.getElementById('otherRole');
    if (!otherGroup || !otherInput) return;

    requestAnimationFrame(() => {
      otherGroup.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        otherInput.focus({ preventScroll: true });
      }, 180);
    });
  }

  function renderOptions() {
    if (!activeSelect) return;
    const currentValue = activeSelect.value;
    const fragment = document.createDocumentFragment();
    Array.from(activeSelect.options).forEach((opt) => {
      if (opt.disabled && opt.value === '') return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ios-time-option';
      btn.disabled = Boolean(opt.disabled);
      btn.setAttribute('role', 'option');
      const isSelected = opt.value === currentValue && !opt.disabled;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) btn.classList.add('is-selected');
      btn.textContent = opt.textContent;

      btn.addEventListener('click', () => {
        if (opt.disabled) return;
        const targetSelect = activeSelect;
        const syncFn = activeSyncFn;
        if (targetSelect) {
          targetSelect.value = opt.value;
          targetSelect.dispatchEvent(new Event('change', { bubbles: true }));
          if (typeof syncFn === 'function') syncFn();
        }
        closeSheet();
        focusOtherRoleFieldIfNeeded(targetSelect);
      });

      fragment.appendChild(btn);
    });
    wheelEl.replaceChildren(fragment);
  }

  function closeSheet() {
    if (!overlay) return;
    overlay.classList.add('is-hidden');
    activeSelect = null;
    activeSyncFn = null;
    syncSiteModalLock();
  }

  selects.forEach((select) => {
    const wrapper = select.closest('.select-wrapper');
    if (wrapper) wrapper.classList.add('has-ios-select');

    select.classList.add('ios-native-select');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'form-control ios-picker-trigger ios-custom-trigger is-select';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');

    const textSpan = document.createElement('span');
    const chevron = createChevronSvg();
    trigger.append(textSpan, chevron);

    function syncTriggerText() {
      const selectedOpt = select.options[select.selectedIndex];
      const labelText = selectedOpt ? selectedOpt.textContent : 'Selecione...';
      textSpan.textContent = labelText;
      trigger.classList.toggle('is-placeholder', !select.value);
    }

    syncTriggerText();
    select.parentNode.insertBefore(trigger, select.nextSibling);

    select.addEventListener('change', syncTriggerText);

    const parentForm = select.closest('form');
    if (parentForm) {
      parentForm.addEventListener('reset', () => {
        setTimeout(syncTriggerText, 0);
      });
    }

    trigger.addEventListener('click', () => {
      ensureSheetDom();
      activeSelect = select;
      activeSyncFn = syncTriggerText;

      renderOptions();
      overlay.classList.remove('is-hidden');
      syncSiteModalLock();
    });
  });
})();
