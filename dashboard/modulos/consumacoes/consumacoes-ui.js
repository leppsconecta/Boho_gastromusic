(function () {
  'use strict';

  function init(deps) {
    const {
      state,
      constants,
      helpers,
      callbacks
    } = deps;

    const {
      PAGE_SIZE,
      SVG_NS,
      STATUS_OPTIONS,
      STATUS_LABELS,
      MONTH_SHORT_NAMES
    } = constants;

    const {
      formatDisplayDate,
      formatCreatedAtNow,
      getRecorrenciaSlots,
      getStatusSelectClass
    } = helpers;

    const {
      getCurrentPage,
      setCurrentPage,
      getModals,
      loadConsumacoes,
      persistConsumacaoPatch,
      handleDeleteConsumacao
    } = callbacks;

    // DOM — Contadores, Tabela e Paginação
    const countAllEl = document.getElementById('countAll');
    const countPendenteEl = document.getElementById('countPendente');
    const countUtilizadoEl = document.getElementById('countUtilizado');
    const countExpiradoEl = document.getElementById('countExpirado');
    const tableBody = document.getElementById('consumacoesTableBody');
    const paginationInfo = document.getElementById('paginationInfo');
    const paginationControls = document.getElementById('paginationControls');

    // DOM — Comprovante de Impressão
    const printGreetingTitle = document.getElementById('printGreetingTitle');
    const printGreetingSub = document.getElementById('printGreetingSub');
    const printCodeValue = document.getElementById('printCodeValue');
    const printNome = document.getElementById('printNome');
    const printBeneficios = document.getElementById('printBeneficios');
    const printQtdUsos = document.getElementById('printQtdUsos');
    const printValidade = document.getElementById('printValidade');
    const printDescricao = document.getElementById('printDescricao');
    const printRecorrenteBox = document.getElementById('printRecorrenteBox');
    const printRecRestantes = document.getElementById('printRecRestantes');
    const printRecList = document.getElementById('printRecList');
    const printReceiptDevFooter = document.getElementById('printReceiptDevFooter');

    // =========================================================================
    // Ícones SVG (DOM API pura)
    // =========================================================================

    function createSvgIcon(paths) {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      paths.forEach((def) => {
        const el = document.createElementNS(SVG_NS, def.tag);
        Object.entries(def.attrs).forEach(([k, v]) => el.setAttribute(k, v));
        svg.appendChild(el);
      });
      return svg;
    }

    function createDocIcon() {
      return createSvgIcon([
        { tag: 'path', attrs: { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' } },
        { tag: 'polyline', attrs: { points: '14 2 14 8 20 8' } },
        { tag: 'line', attrs: { x1: '16', y1: '13', x2: '8', y2: '13' } },
        { tag: 'line', attrs: { x1: '16', y1: '17', x2: '8', y2: '17' } }
      ]);
    }

    function createEditIcon() {
      return createSvgIcon([
        { tag: 'path', attrs: { d: 'M12 20h9' } },
        { tag: 'path', attrs: { d: 'M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z' } }
      ]);
    }

    function createTrashIcon() {
      return createSvgIcon([
        { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
        { tag: 'path', attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' } },
        { tag: 'path', attrs: { d: 'M10 11v6' } },
        { tag: 'path', attrs: { d: 'M14 11v6' } },
        { tag: 'path', attrs: { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' } }
      ]);
    }

    function createWhatsAppIcon() {
      return createSvgIcon([
        {
          tag: 'path',
          attrs: {
            d: 'M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-1.984 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3-1.297-4.953-4.328-5.109-4.531-.156-.203-1.219-1.625-1.219-3.094s.766-2.188 1.047-2.484c.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.453.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.703.813 2 .953.297.141.484.219.563.344.078.125.078.719-.172 1.422z'
          }
        }
      ]);
    }

    function createRepeatIcon() {
      return createSvgIcon([
        { tag: 'polyline', attrs: { points: '17 1 21 5 17 9' } },
        { tag: 'path', attrs: { d: 'M3 11V9a4 4 0 0 1 4-4h14' } },
        { tag: 'polyline', attrs: { points: '7 23 3 19 7 15' } },
        { tag: 'path', attrs: { d: 'M21 13v2a4 4 0 0 1-4 4H3' } }
      ]);
    }

    function createPrinterIcon() {
      return createSvgIcon([
        { tag: 'polyline', attrs: { points: '6 9 6 2 18 2 18 9' } },
        { tag: 'path', attrs: { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' } },
        { tag: 'rect', attrs: { x: '6', y: '14', width: '12', height: '8' } }
      ]);
    }

    // =========================================================================
    // Ordenação, Contadores, Tabela (20 linhas fixas) e Paginação
    // =========================================================================

    function getFilteredConsumacoes() {
      const statusOrder = { pendente: 0, utilizado: 1, expirado: 2 };
      return state.consumacoes.slice().sort((a, b) => {
        const sa = Object.prototype.hasOwnProperty.call(statusOrder, a.status) ? statusOrder[a.status] : 9;
        const sb = Object.prototype.hasOwnProperty.call(statusOrder, b.status) ? statusOrder[b.status] : 9;
        if (sa !== sb) return sa - sb;

        const da = a.validade || '9999-12-31';
        const db = b.validade || '9999-12-31';
        if (sa === 0) {
          return da.localeCompare(db);
        }
        return db.localeCompare(da);
      });
    }

    function renderFilterCounts() {
      const counts = state.counts || { all: 0, pendente: 0, utilizado: 0, expirado: 0 };

      countAllEl.textContent = String(counts.all || 0);
      countPendenteEl.textContent = String(counts.pendente || 0);
      countUtilizadoEl.textContent = String(counts.utilizado || 0);
      countExpiradoEl.textContent = String(counts.expirado || 0);
    }

    function buildEmptyRow(rowNumber) {
      const tr = document.createElement('tr');
      tr.className = 'is-empty-row';

      const tdIndex = document.createElement('td');
      tdIndex.className = 'col-index tabular';
      tdIndex.textContent = String(rowNumber);
      tr.appendChild(tdIndex);

      for (let i = 0; i < 11; i++) {
        const td = document.createElement('td');
        td.textContent = '—';
        tr.appendChild(td);
      }

      return tr;
    }

    function buildConsumacaoRow(item, rowNumber) {
      const modals = getModals();
      const tr = document.createElement('tr');

      // 1. #
      const tdIndex = document.createElement('td');
      tdIndex.className = 'col-index tabular';
      tdIndex.textContent = String(rowNumber);
      tr.appendChild(tdIndex);

      // 2. Criado em
      const tdCriadoEm = document.createElement('td');
      tdCriadoEm.className = 'col-created tabular';
      const createdDateDiv = document.createElement('div');
      createdDateDiv.textContent = item.criadoEm || '—';
      tdCriadoEm.appendChild(createdDateDiv);
      if (item.criadoPor) {
        const createdByDiv = document.createElement('div');
        createdByDiv.className = 'col-created-by';
        const byText = `Criado por ${item.criadoPor}`;
        createdByDiv.textContent = byText;
        createdByDiv.title = byText;
        tdCriadoEm.appendChild(createdByDiv);
      }
      tr.appendChild(tdCriadoEm);

      // 3. Cód
      const tdCodConsumacao = document.createElement('td');
      tdCodConsumacao.className = 'col-code tabular';
      tdCodConsumacao.textContent = item.codigoConsumacao ? `#${item.codigoConsumacao}` : '—';
      tr.appendChild(tdCodConsumacao);

      // 4. Qtd (1x ou indicador de recorrência)
      const recSlots = item.recorrencia ? getRecorrenciaSlots(item.recorrencia) : [];
      const usedIds = Array.isArray(item.usosConsumidos) ? item.usosConsumidos : [];
      const usedCount = recSlots.length
        ? recSlots.filter((s) => usedIds.includes(s.id)).length
        : (item.status === 'utilizado' ? 1 : 0);

      const tdQtd = document.createElement('td');
      tdQtd.className = 'tabular';
      if (item.recorrencia && recSlots.length) {
        const recBtn = document.createElement('button');
        recBtn.type = 'button';
        recBtn.className = 'rec-progress-pill tabular';
        recBtn.title = `Recorrente (${usedCount}/${recSlots.length} consumidos) — Quantidade x que o usuário pode utilizar`;
        recBtn.setAttribute('aria-label', `Ver consumos da recorrência de ${item.nome}`);
        const countSpan = document.createElement('span');
        countSpan.textContent = `${usedCount}/${recSlots.length}`;
        recBtn.append(createRepeatIcon(), countSpan);
        recBtn.addEventListener('click', () => modals && modals.openUsoModal(item.id, false));
        tdQtd.appendChild(recBtn);
      } else {
        const qtdTag = document.createElement('span');
        qtdTag.className = 'tipo-qtd-tag tabular';
        qtdTag.title = 'Quantidade x que o usuário pode utilizar';
        qtdTag.textContent = '1x';
        tdQtd.appendChild(qtdTag);
      }
      tr.appendChild(tdQtd);

      // 5. Nome
      const tdNome = document.createElement('td');
      tdNome.className = 'col-client';
      tdNome.title = item.nome;
      tdNome.textContent = item.nome;
      tr.appendChild(tdNome);

      // 6. @/Contato
      const tdCodigo = document.createElement('td');
      tdCodigo.className = 'col-contact-code tabular';
      tdCodigo.title = item.codigo;
      tdCodigo.textContent = item.codigo;
      tr.appendChild(tdCodigo);

      // 7. Evento
      const tdEvento = document.createElement('td');
      tdEvento.className = 'col-event';
      tdEvento.title = item.evento || '';
      tdEvento.textContent = item.evento || '—';
      tr.appendChild(tdEvento);

      // 8. Status (select inline)
      const tdStatus = document.createElement('td');
      const statusSelect = document.createElement('select');
      statusSelect.className = `status-select is-table-pill ${getStatusSelectClass(item.status)}`;
      statusSelect.setAttribute('aria-label', `Alterar status de ${item.nome}`);

      STATUS_OPTIONS.forEach((opt) => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        if (opt.value === item.status) option.selected = true;
        statusSelect.appendChild(option);
      });

      statusSelect.addEventListener('change', () => {
        if (
          statusSelect.value === 'utilizado' &&
          item.recorrencia &&
          recSlots.length &&
          usedCount < recSlots.length
        ) {
          statusSelect.value = item.status;
          if (modals) modals.openUsoModal(item.id, true);
          return;
        }

        const prevStatus = item.status;
        const nextStatus = statusSelect.value;
        if (nextStatus === prevStatus) return;

        persistConsumacaoPatch(item.id, { status: nextStatus }, () => {
          if (Object.prototype.hasOwnProperty.call(state.counts, prevStatus)) {
            state.counts[prevStatus] = Math.max(0, (state.counts[prevStatus] || 0) - 1);
          }
          if (Object.prototype.hasOwnProperty.call(state.counts, nextStatus)) {
            state.counts[nextStatus] = (state.counts[nextStatus] || 0) + 1;
          }
          item.status = nextStatus;
        });
      });

      tdStatus.appendChild(statusSelect);
      tr.appendChild(tdStatus);

      // 9. Validade (ou meses com botão Ver se recorrente mensal)
      const tdValidade = document.createElement('td');
      tdValidade.className = 'col-validity tabular';
      if (item.recorrencia && item.recorrencia.modo === 'mensal' && Array.isArray(item.recorrencia.meses) && item.recorrencia.meses.length) {
        const mensalWrap = document.createElement('div');
        mensalWrap.className = 'validity-mensal-cell';

        const ano = item.recorrencia.ano || new Date().getFullYear();
        const mesesOrdenados = [...item.recorrencia.meses].sort((a, b) => a - b);
        const labelSpan = document.createElement('span');
        labelSpan.textContent = mesesOrdenados.length === 1
          ? `${MONTH_SHORT_NAMES[mesesOrdenados[0]]}/${ano}`
          : `${mesesOrdenados.length} meses`;

        const verBtn = document.createElement('button');
        verBtn.type = 'button';
        verBtn.className = 'btn-table-ver';
        verBtn.textContent = 'Ver';
        verBtn.title = 'Ver meses válidos e status';
        verBtn.addEventListener('click', () => modals && modals.openMensalModal(item.id));

        mensalWrap.append(labelSpan, verBtn);
        tdValidade.appendChild(mensalWrap);
      } else {
        tdValidade.textContent = formatDisplayDate(item.validade);
      }
      tr.appendChild(tdValidade);

      // 10. Info
      const tdDesc = document.createElement('td');
      const hasCustomBeneficio = Boolean(item.regraBeneficio && item.regraBeneficio.modalidade && item.regraBeneficio.modalidade !== 'livre');
      const hasDesc = Boolean((item.descricao && item.descricao.trim()) || hasCustomBeneficio);
      const descBtn = document.createElement('button');
      descBtn.type = 'button';
      descBtn.className = `table-icon-btn${hasDesc ? ' has-obs' : ''}`;
      descBtn.title = 'Ver informações';
      descBtn.setAttribute('aria-label', `Ver informações de ${item.nome}`);
      descBtn.appendChild(createDocIcon());
      descBtn.addEventListener('click', () => modals && modals.openDescModal(item.id));
      tdDesc.appendChild(descBtn);
      tr.appendChild(tdDesc);

      // 11. Notif. (WhatsApp Enviar)
      const tdNotif = document.createElement('td');
      const notifBtn = document.createElement('button');
      notifBtn.type = 'button';
      notifBtn.className = 'btn-wa-table';
      notifBtn.title = `Enviar consumação para ${item.nome} via WhatsApp`;
      notifBtn.setAttribute('aria-label', `Enviar consumação de ${item.nome} no WhatsApp`);
      const notifLabel = document.createElement('span');
      notifLabel.textContent = 'Enviar';
      notifBtn.append(createWhatsAppIcon(), notifLabel);
      notifBtn.addEventListener('click', () => modals && modals.openForwardModal(item.id));
      tdNotif.appendChild(notifBtn);
      tr.appendChild(tdNotif);

      // 12. Ações (Editar, Imprimir, Excluir)
      const tdActions = document.createElement('td');
      const actionsGroup = document.createElement('div');
      actionsGroup.className = 'table-actions-group';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'table-icon-btn';
      editBtn.title = 'Editar consumação';
      editBtn.setAttribute('aria-label', `Editar consumação de ${item.nome}`);
      editBtn.appendChild(createEditIcon());
      editBtn.addEventListener('click', () => modals && modals.openConsumacaoModal(item.id));

      const printBtn = document.createElement('button');
      printBtn.type = 'button';
      printBtn.className = 'table-icon-btn';
      printBtn.title = 'Imprimir comprovante';
      printBtn.setAttribute('aria-label', `Imprimir comprovante de ${item.nome}`);
      printBtn.appendChild(createPrinterIcon());
      printBtn.addEventListener('click', () => handlePrintConsumacao(item));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'table-icon-btn is-danger';
      deleteBtn.title = 'Excluir consumação';
      deleteBtn.setAttribute('aria-label', `Excluir consumação de ${item.nome}`);
      deleteBtn.appendChild(createTrashIcon());
      deleteBtn.addEventListener('click', () => handleDeleteConsumacao(item));

      actionsGroup.append(editBtn, printBtn, deleteBtn);
      tdActions.appendChild(actionsGroup);
      tr.appendChild(tdActions);

      return tr;
    }

    function renderPaginationControls(totalPages) {
      let currentPage = getCurrentPage();
      paginationControls.replaceChildren();

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'pagination-btn';
      prevBtn.textContent = '<';
      prevBtn.disabled = currentPage <= 1;
      prevBtn.setAttribute('aria-label', 'Página anterior');
      prevBtn.addEventListener('click', () => {
        const pg = getCurrentPage();
        if (pg > 1) {
          setCurrentPage(pg - 1);
          loadConsumacoes();
        }
      });

      paginationControls.appendChild(prevBtn);

      for (let p = 1; p <= totalPages; p++) {
        const pageBtn = document.createElement('button');
        pageBtn.type = 'button';
        pageBtn.className = `pagination-btn tabular${p === currentPage ? ' is-active' : ''}`;
        pageBtn.textContent = String(p);
        pageBtn.setAttribute('aria-label', `Página ${p}`);
        if (p === currentPage) pageBtn.setAttribute('aria-current', 'page');
        pageBtn.addEventListener('click', () => {
          if (getCurrentPage() === p) return;
          setCurrentPage(p);
          loadConsumacoes();
        });
        paginationControls.appendChild(pageBtn);
      }

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'pagination-btn';
      nextBtn.textContent = '>';
      nextBtn.disabled = currentPage >= totalPages;
      nextBtn.setAttribute('aria-label', 'Próxima página');
      nextBtn.addEventListener('click', () => {
        const pg = getCurrentPage();
        if (pg < totalPages) {
          setCurrentPage(pg + 1);
          loadConsumacoes();
        }
      });

      paginationControls.appendChild(nextBtn);
    }

    function renderTableAndPagination() {
      const pageItems = getFilteredConsumacoes();
      let currentPage = getCurrentPage();
      const pagination = state.pagination || { page: currentPage, limit: PAGE_SIZE, total: pageItems.length, totalPages: 1 };
      const totalItems = Number.isFinite(pagination.total) ? pagination.total : pageItems.length;
      const totalPages = Math.max(1, Number.isFinite(pagination.totalPages) ? pagination.totalPages : 1);

      if (currentPage > totalPages) {
        currentPage = totalPages;
        setCurrentPage(currentPage);
      }
      if (currentPage < 1) {
        currentPage = 1;
        setCurrentPage(currentPage);
      }

      const startIndex = (currentPage - 1) * PAGE_SIZE;

      tableBody.replaceChildren();

      for (let i = 0; i < PAGE_SIZE; i++) {
        const rowNumber = startIndex + i + 1;
        if (i < pageItems.length) {
          tableBody.appendChild(buildConsumacaoRow(pageItems[i], rowNumber));
        } else {
          tableBody.appendChild(buildEmptyRow(rowNumber));
        }
      }

      if (totalItems === 0) {
        paginationInfo.textContent = 'Mostrando 0 de 0 registros';
      } else {
        const showingFrom = startIndex + 1;
        const showingTo = startIndex + pageItems.length;
        paginationInfo.textContent = `Mostrando ${showingFrom}–${showingTo} de ${totalItems} registros`;
      }

      renderPaginationControls(totalPages);
    }

    function renderAll() {
      renderFilterCounts();
      renderTableAndPagination();
    }

    function setPaginationStatusText(text) {
      paginationInfo.textContent = text;
    }

    // =========================================================================
    // Impressão de Comprovante e Lista Operacional do Dia
    // =========================================================================

    function joinListPt(items) {
      if (items.length <= 1) return items[0] || '';
      if (items.length === 2) return `${items[0]} e ${items[1]}`;
      return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
    }

    function buildPrintDevFooterText() {
      return `Desenvolvido por leppsconecta.com • Impresso em ${formatCreatedAtNow()}`;
    }

    function formatRegraBeneficio(regra) {
      if (!regra || typeof regra !== 'object' || !regra.modalidade || regra.modalidade === 'livre') {
        return 'Uso Livre';
      }
      if (regra.modalidade === 'valor') {
        const val = Number(regra.valor_total || 0);
        const formatted = val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        return `Valor de Consumo: ${formatted}`;
      }
      if (regra.modalidade === 'produtos') {
        const itens = Array.isArray(regra.itens) ? regra.itens : [];
        if (!itens.length) return 'Produtos do Cardápio (nenhum item selecionado)';
        const nomes = itens.map((i) => {
          const qtd = Number(i.qtd || 1);
          const nome = i.nome || i.id || 'Item';
          return qtd > 1 ? `${qtd}x ${nome}` : nome;
        });
        return `Produtos do Cardápio: ${nomes.join(', ')}`;
      }
      return 'Uso Livre';
    }

    function handlePrintConsumacao(item) {
      if (!item) return;

      const firstName = String(item.nome || '').trim().split(/\s+/)[0] || 'cliente';
      printGreetingTitle.textContent = `Parabéns, ${firstName}! 🎉`;
      if (item.status === 'consumido' || item.status === 'utilizado') {
        printGreetingSub.textContent = 'Voucher utilizado.';
      } else if (item.status === 'expirado') {
        printGreetingSub.textContent = 'Voucher expirado.';
      } else {
        printGreetingSub.textContent = 'Seu voucher está liberado!';
      }
      printCodeValue.textContent = item.codigoConsumacao ? `#${item.codigoConsumacao}` : item.codigo;

      printNome.textContent = item.nome;
      if (printBeneficios) {
        printBeneficios.textContent = formatRegraBeneficio(item.regraBeneficio);
      }
      printDescricao.textContent = item.descricao || '—';

      printRecList.replaceChildren();

      if (item.recorrencia) {
        const rec = item.recorrencia;
        const slots = getRecorrenciaSlots(rec);
        const usedIds = Array.isArray(item.usosConsumidos) ? item.usosConsumidos : [];
        const usedCount = slots.filter((s) => usedIds.includes(s.id)).length;
        const remaining = Math.max(0, slots.length - usedCount);

        printQtdUsos.textContent = `${slots.length} ${slots.length === 1 ? 'uso' : 'usos'} (${remaining} ${remaining === 1 ? 'restante' : 'restantes'})`;
        printRecRestantes.textContent = `${remaining} ${remaining === 1 ? 'uso restante' : 'usos restantes'}`;

        if (rec.modo === 'mensal' && Array.isArray(rec.meses) && rec.meses.length) {
          const ano = rec.ano || new Date().getFullYear();
          const mesesOrd = [...rec.meses].sort((a, b) => a - b);
          const mesesNomes = mesesOrd.map((m) => `${MONTH_SHORT_NAMES[m]}/${ano}`);
          printValidade.textContent = `${joinListPt(mesesNomes)} (qualquer dia da semana)`;

          const qtyMes = rec.livreQty || 1;
          const statusMap = rec.statusPorMes || {};
          mesesOrd.forEach((m) => {
            const st = statusMap[`${ano}-${m}`] || 'pendente';
            const chip = document.createElement('div');
            chip.className = `print-rec-item${st === 'utilizado' ? ' is-used' : ''}`;
            chip.textContent = `${MONTH_SHORT_NAMES[m]}/${ano} • ${qtyMes}x (${STATUS_LABELS[st] || st})`;
            printRecList.appendChild(chip);
          });
        } else {
          printValidade.textContent = formatDisplayDate(item.validade);
          slots.forEach((slot) => {
            const isUsed = usedIds.includes(slot.id);
            const chip = document.createElement('div');
            chip.className = `print-rec-item${isUsed ? ' is-used' : ''}`;
            chip.textContent = `${slot.label} • 1x${isUsed ? ' (Consumido)' : ''}`;
            printRecList.appendChild(chip);
          });
        }

        printRecorrenteBox.classList.remove('is-hidden');
      } else {
        const isUsedSingle = item.status === 'consumido' || item.status === 'utilizado';
        printQtdUsos.textContent = isUsedSingle ? '1 uso (0 restantes)' : '1 uso (1 restante)';
        printValidade.textContent = formatDisplayDate(item.validade);
        printRecorrenteBox.classList.add('is-hidden');
      }

      printReceiptDevFooter.textContent = buildPrintDevFooterText();
      document.body.classList.remove('is-printing-list');
      document.body.classList.add('is-printing-receipt');
      window.print();
    }

    function createPrintCheckTd() {
      const td = document.createElement('td');
      td.className = 'print-check-cell';
      const box = document.createElement('span');
      box.className = 'print-check-box';
      td.appendChild(box);
      return td;
    }

    function buildPrintReservasSection(reservas) {
      const section = document.createElement('section');
      section.className = 'print-list-section';

      const title = document.createElement('div');
      title.className = 'print-list-section-title';
      const leftSpan = document.createElement('span');
      leftSpan.textContent = 'Reservas';
      const countSpan = document.createElement('span');
      countSpan.className = 'tabular';
      countSpan.textContent = `${reservas.length} ${reservas.length === 1 ? 'registro' : 'registros'}`;
      title.append(leftSpan, countSpan);
      section.appendChild(title);

      if (!reservas.length) {
        const empty = document.createElement('div');
        empty.className = 'print-list-empty';
        empty.textContent = 'Nenhuma reserva encontrada para esta data.';
        section.appendChild(empty);
        return section;
      }

      const table = document.createElement('table');
      table.className = 'print-list-table';

      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      ['Check', 'Cód', 'Horário', 'Cliente', 'Qtd', 'Tipo', 'Status', 'Notif.', 'Observação'].forEach((label) => {
        const th = document.createElement('th');
        th.textContent = label;
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      const statusMap = {
        pendente: 'Pendente',
        confirmado: 'Confirmado',
        finalizado: 'Finalizado'
      };

      reservas.forEach((r) => {
        const tr = document.createElement('tr');
        tr.appendChild(createPrintCheckTd());

        const tdCod = document.createElement('td');
        tdCod.className = 'tabular';
        tdCod.textContent = `#${r.codigo}`;

        const tdHora = document.createElement('td');
        tdHora.className = 'tabular';
        tdHora.textContent = r.hora;

        const tdNome = document.createElement('td');
        tdNome.textContent = r.nome;

        const tdQtd = document.createElement('td');
        tdQtd.className = 'tabular';
        tdQtd.textContent = String(r.pessoas);

        const tdTipo = document.createElement('td');
        tdTipo.textContent = r.tipo;

        const tdStatus = document.createElement('td');
        tdStatus.textContent = statusMap[r.status] || r.status;

        const tdNotif = document.createElement('td');
        tdNotif.textContent = r.notificado ? 'Sim' : 'Não';

        const tdObs = document.createElement('td');
        tdObs.textContent = r.observacoes || '—';

        tr.append(tdCod, tdHora, tdNome, tdQtd, tdTipo, tdStatus, tdNotif, tdObs);
        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      section.appendChild(table);
      return section;
    }

    function buildPrintConsumacoesSection(consumacoes) {
      const section = document.createElement('section');
      section.className = 'print-list-section';

      const title = document.createElement('div');
      title.className = 'print-list-section-title';
      const leftSpan = document.createElement('span');
      leftSpan.textContent = 'Consumações';
      const countSpan = document.createElement('span');
      countSpan.className = 'tabular';
      countSpan.textContent = `${consumacoes.length} ${consumacoes.length === 1 ? 'registro' : 'registros'}`;
      title.append(leftSpan, countSpan);
      section.appendChild(title);

      if (!consumacoes.length) {
        const empty = document.createElement('div');
        empty.className = 'print-list-empty';
        empty.textContent = 'Nenhuma consumação pendente válida para esta data.';
        section.appendChild(empty);
        return section;
      }

      const table = document.createElement('table');
      table.className = 'print-list-table';

      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      ['Check', 'Cód', 'Cliente', '@/Contato', 'Qtd', 'Evento', 'Descrição'].forEach((label) => {
        const th = document.createElement('th');
        th.textContent = label;
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      consumacoes.forEach((c) => {
        const tr = document.createElement('tr');
        tr.appendChild(createPrintCheckTd());

        const tdCod = document.createElement('td');
        tdCod.className = 'tabular';
        tdCod.textContent = c.codigoConsumacao ? `#${c.codigoConsumacao}` : '—';

        const tdNome = document.createElement('td');
        tdNome.textContent = c.nome;

        const tdContato = document.createElement('td');
        tdContato.className = 'tabular';
        tdContato.textContent = c.codigo;

        const slots = c.recorrencia ? getRecorrenciaSlots(c.recorrencia) : [];
        const usedIds = Array.isArray(c.usosConsumidos) ? c.usosConsumidos : [];
        const usedCount = slots.filter((s) => usedIds.includes(s.id)).length;
        const tdQtd = document.createElement('td');
        tdQtd.className = 'tabular';
        tdQtd.textContent = slots.length ? `${usedCount}/${slots.length}` : '1x';

        const tdEvento = document.createElement('td');
        tdEvento.textContent = c.evento || '—';

        const tdDesc = document.createElement('td');
        tdDesc.textContent = c.descricao || '—';

        tr.append(tdCod, tdNome, tdContato, tdQtd, tdEvento, tdDesc);
        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      section.appendChild(table);
      return section;
    }

    return {
      renderAll,
      setPaginationStatusText,
      buildPrintDevFooterText,
      buildPrintReservasSection,
      buildPrintConsumacoesSection
    };
  }

  window.ConsumacoesUI = { init };
})();
