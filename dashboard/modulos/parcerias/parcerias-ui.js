(function initParceriasUI() {
  const PAGE_SIZE = 20;

  const STATUS_BADGE_MAP = {
    'Pendente': 'status-badge is-warning',
    'Apto': 'status-badge is-success',
    'Dispensado': 'status-badge is-danger'
  };

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function updateCounts(counts = {}) {
    const map = {
      countAll: counts.total ?? 0,
      countPendente: counts.pendente ?? 0,
      countApto: counts.apto ?? 0,
      countDispensado: counts.dispensado ?? 0
    };
    Object.entries(map).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    });
  }

  function renderLoadingRows(tbody) {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < PAGE_SIZE; i += 1) {
      fragment.appendChild(createEmptyFillerRow());
    }
    tbody.replaceChildren(fragment);
  }

  function renderEmptyRow(tbody, message) {
    const fragment = document.createDocumentFragment();
    const tr = document.createElement('tr');
    const td = createEl('td', 'table-empty', message);
    td.colSpan = 8;
    tr.appendChild(td);
    fragment.appendChild(tr);

    for (let i = 1; i < PAGE_SIZE; i += 1) {
      fragment.appendChild(createEmptyFillerRow());
    }

    tbody.replaceChildren(fragment);
  }

  function buildSocialSummary(item) {
    const parts = [];
    if (item.instagram) parts.push(`IG: ${item.instagram}`);
    if (item.tiktok) parts.push(`TT: ${item.tiktok}`);
    if (Array.isArray(item.outros_links) && item.outros_links.length > 0) {
      parts.push(`+${item.outros_links.length} link(s)`);
    }
    return parts.length > 0 ? parts.join(' • ') : '—';
  }

  function createEmptyFillerRow() {
    const tr = document.createElement('tr');
    tr.className = 'is-empty-row';
    for (let i = 0; i < 8; i += 1) {
      const td = document.createElement('td');
      td.textContent = i === 0 ? '—' : '';
      if (i === 0) td.className = 'col-index tabular';
      tr.appendChild(td);
    }
    return tr;
  }

  function renderTable(tbody, items, onOpenDetails, offset = 0, onStatusChange = null) {
    if (!Array.isArray(items) || items.length === 0) {
      renderEmptyRow(tbody, 'Nenhuma solicitação de parceria encontrada.');
      return;
    }

    const fragment = document.createDocumentFragment();

    for (let idx = 0; idx < PAGE_SIZE; idx += 1) {
      const item = items[idx];
      if (!item) {
        fragment.appendChild(createEmptyFillerRow());
        continue;
      }

      const tr = document.createElement('tr');
      tr.className = 'is-clickable';
      tr.addEventListener('click', () => onOpenDetails(item));

      const tdIndex = createEl('td', 'col-index tabular', String(offset + idx + 1));
      const tdDate = createEl('td', 'cell-secondary', formatDateTime(item.created_at));
      const tdName = createEl('td', 'cell-primary', item.nome || '—');
      const tdPhone = document.createElement('td');
      tdPhone.className = 'cell-secondary';
      const rawDigits = String(item.telefone || '').replace(/\D/g, '');
      if (rawDigits.length >= 10) {
        const waDigits = rawDigits.startsWith('55') ? rawDigits : `55${rawDigits}`;
        const waLink = document.createElement('a');
        waLink.href = `https://wa.me/${waDigits}`;
        waLink.target = '_blank';
        waLink.rel = 'noopener noreferrer';
        waLink.className = 'table-phone-link';
        waLink.textContent = item.telefone;
        waLink.addEventListener('click', (event) => event.stopPropagation());
        tdPhone.appendChild(waLink);
      } else {
        tdPhone.textContent = item.telefone || '—';
      }

      const tdType = document.createElement('td');
      tdType.appendChild(createEl('span', 'tag-pill', item.tipo_parceria || 'Outros'));

      const tdSocial = createEl('td', 'cell-secondary', buildSocialSummary(item));

      const tdStatus = document.createElement('td');
      const statusText = item.status || 'Pendente';
      const statusSlugMap = {
        'Pendente': 'pendente',
        'Apto': 'resolvido',
        'Dispensado': 'cancelado'
      };
      const statusSelect = document.createElement('select');
      statusSelect.className = `status-select is-table-pill is-${statusSlugMap[statusText] || 'pendente'}`;
      statusSelect.setAttribute('aria-label', `Status de ${item.nome || 'parceria'}`);
      ['Pendente', 'Apto', 'Dispensado'].forEach((optValue) => {
        const opt = document.createElement('option');
        opt.value = optValue;
        opt.textContent = optValue;
        if (optValue === statusText) opt.selected = true;
        statusSelect.appendChild(opt);
      });
      statusSelect.addEventListener('click', (event) => event.stopPropagation());
      statusSelect.addEventListener('change', (event) => {
        event.stopPropagation();
        const nextStatus = statusSelect.value;
        const prevStatus = item.status || 'Pendente';
        if (nextStatus === prevStatus) return;

        statusSelect.className = `status-select is-table-pill is-${statusSlugMap[nextStatus] || 'pendente'}`;
        if (onStatusChange) {
          void onStatusChange(item, nextStatus, prevStatus, statusSelect, statusSlugMap);
        }
      });
      tdStatus.appendChild(statusSelect);

      const descText = String(item.descricao || '—');
      const tdDesc = createEl(
        'td',
        'cell-secondary',
        descText.length > 70 ? `${descText.slice(0, 70)}...` : descText
      );

      tr.append(tdIndex, tdDate, tdName, tdPhone, tdType, tdSocial, tdStatus, tdDesc);
      fragment.appendChild(tr);
    }

    tbody.replaceChildren(fragment);
  }

  function updatePagination({ totalFiltered = 0, limit = 20, offset = 0, currentCount = 0, onPageChange = null }) {
    const infoEl = document.getElementById('paginationInfo');
    const controlsEl = document.getElementById('paginationControls');

    const start = totalFiltered === 0 ? 0 : offset + 1;
    const end = Math.min(offset + currentCount, totalFiltered);
    if (infoEl) {
      infoEl.textContent = `Mostrando ${start}–${end} de ${totalFiltered}`;
    }

    if (!controlsEl) return;
    controlsEl.replaceChildren();

    const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
    const currentPage = Math.floor(offset / limit) + 1;

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pagination-btn';
    prevBtn.textContent = '<';
    prevBtn.disabled = currentPage <= 1;
    prevBtn.setAttribute('aria-label', 'Página anterior');
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1 && onPageChange) onPageChange((currentPage - 2) * limit);
    });
    controlsEl.appendChild(prevBtn);

    for (let p = 1; p <= totalPages; p += 1) {
      const pageBtn = document.createElement('button');
      pageBtn.type = 'button';
      pageBtn.className = `pagination-btn tabular${p === currentPage ? ' is-active' : ''}`;
      pageBtn.textContent = String(p);
      pageBtn.setAttribute('aria-label', `Página ${p}`);
      if (p === currentPage) pageBtn.setAttribute('aria-current', 'page');
      pageBtn.addEventListener('click', () => {
        if (p !== currentPage && onPageChange) onPageChange((p - 1) * limit);
      });
      controlsEl.appendChild(pageBtn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pagination-btn';
    nextBtn.textContent = '>';
    nextBtn.disabled = currentPage >= totalPages;
    nextBtn.setAttribute('aria-label', 'Próxima página');
    nextBtn.addEventListener('click', () => {
      if (currentPage < totalPages && onPageChange) onPageChange(currentPage * limit);
    });
    controlsEl.appendChild(nextBtn);
  }

  window.ParceriasUI = {
    updateCounts,
    renderLoadingRows,
    renderEmptyRow,
    renderTable,
    updatePagination,
    formatDateTime
  };
})();
