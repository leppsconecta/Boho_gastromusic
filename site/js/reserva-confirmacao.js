'use strict';

(function () {
  const confirmShell = document.getElementById('confirmShell');
  const stateLoading = document.getElementById('stateLoading');
  const stateError = document.getElementById('stateError');
  const stateLoaded = document.getElementById('stateLoaded');
  const errorMessageText = document.getElementById('errorMessageText');

  const reservaCodigoBadge = document.getElementById('reservaCodigoBadge');
  const reservaGreeting = document.getElementById('reservaGreeting');
  const reservaDataVal = document.getElementById('reservaDataVal');
  const reservaHoraVal = document.getElementById('reservaHoraVal');
  const reservaPessoasVal = document.getElementById('reservaPessoasVal');
  const reservaTipoVal = document.getElementById('reservaTipoVal');

  const actionButtonsBox = document.getElementById('actionButtonsBox');
  const btnConfirmarReserva = document.getElementById('btnConfirmarReserva');
  const btnCancelarReserva = document.getElementById('btnCancelarReserva');

  const answeredBanner = document.getElementById('answeredBanner');
  const answeredTitle = document.getElementById('answeredTitle');
  const answeredDesc = document.getElementById('answeredDesc');
  const answeredAlterNote = document.getElementById('answeredAlterNote');
  const btnAnsweredWa = document.getElementById('btnAnsweredWa');
  const btnNewReservaLink = document.getElementById('btnNewReservaLink');
  const answeredMeta = document.getElementById('answeredMeta');

  const doubleCheckBackdrop = document.getElementById('doubleCheckBackdrop');
  const doubleCheckTitle = document.getElementById('doubleCheckTitle');
  const doubleCheckMessage = document.getElementById('doubleCheckMessage');
  const doubleCheckError = document.getElementById('doubleCheckError');
  const btnModalBack = document.getElementById('btnModalBack');
  const btnModalProceed = document.getElementById('btnModalProceed');

  const resultModalBackdrop = document.getElementById('resultModalBackdrop');
  const resultModalBox = document.getElementById('resultModalBox');
  const resultModalBadge = document.getElementById('resultModalBadge');
  const resultModalTitle = document.getElementById('resultModalTitle');
  const resultModalMessage = document.getElementById('resultModalMessage');
  const resultModalReceiptPreview = document.getElementById('resultModalReceiptPreview');
  const btnPrintResultModal = document.getElementById('btnPrintResultModal');
  const btnCloseResultModal = document.getElementById('btnCloseResultModal');

  let lastResultAction = null;

  const btnOpenRouteModal = document.getElementById('btnOpenRouteModal');
  const routeModalBackdrop = document.getElementById('routeModalBackdrop');
  const btnCloseRouteModal = document.getElementById('btnCloseRouteModal');

  const pdfPreviewPanel = document.getElementById('pdfPreviewPanel');
  const btnPrintReserva = document.getElementById('btnPrintReserva');
  const printGreetingTitle = document.getElementById('printGreetingTitle');
  const printGreetingSub = document.getElementById('printGreetingSub');
  const printCodeValue = document.getElementById('printCodeValue');
  const printNome = document.getElementById('printNome');
  const printTipo = document.getElementById('printTipo');
  const printDataHora = document.getElementById('printDataHora');
  const printPessoas = document.getElementById('printPessoas');
  const printStatus = document.getElementById('printStatus');
  const printContato = document.getElementById('printContato');
  const printObs = document.getElementById('printObs');
  const printCtaBox = document.getElementById('printCtaBox');
  const printReceiptDevFooter = document.getElementById('printReceiptDevFooter');

  function buildPrintDevFooterText() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return `Desenvolvido por leppsconecta.com • Impresso em ${stamp}`;
  }

  let currentCodigo = '';
  let currentReserva = null;
  let pendingAction = null;
  let isSubmitting = false;

  function extractCodigoFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const queryCode = (params.get('codigo') || '').trim();
    if (/^\d{4}$/.test(queryCode)) return queryCode;

    const match = window.location.pathname.match(/\/reserva\/(\d{4})\/?$/);
    return match ? match[1] : '';
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '--/--/----';
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
  }

  function formatTimestamp(isoString) {
    if (!isoString) return '';
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showErrorState(message) {
    stateLoading.classList.add('is-hidden');
    stateLoaded.classList.add('is-hidden');
    if (pdfPreviewPanel) pdfPreviewPanel.classList.add('is-hidden');
    errorMessageText.textContent = message || 'Não foi possível localizar esta reserva.';
    stateError.classList.remove('is-hidden');
  }

  function renderPdfPreview(reserva) {
    if (!pdfPreviewPanel) return;
    pdfPreviewPanel.classList.remove('is-hidden');

    const statusLabels = {
      pendente: 'Pendente',
      confirmado: 'Confirmado',
      cancelado: 'Cancelado',
      finalizado: 'Finalizado'
    };
    const qtd = Number(reserva.qtd_pessoas) || 1;

    if (printCodeValue) printCodeValue.textContent = `#${reserva.codigo}`;
    if (printNome) printNome.textContent = reserva.nome || reserva.primeiroNome || 'Cliente';
    if (printTipo) {
      printTipo.textContent =
        reserva.tipo === 'Aniversário' && reserva.sexo_aniversariante && reserva.perfil_aniversariante
          ? `${reserva.tipo} (${reserva.sexo_aniversariante} • ${reserva.perfil_aniversariante})`
          : (reserva.tipo || 'Reserva');
    }
    if (printDataHora) {
      printDataHora.textContent = `${formatDisplayDate(reserva.data_reserva)} às ${reserva.horario || '--:--'}`;
    }
    if (printPessoas) printPessoas.textContent = `${qtd} ${qtd === 1 ? 'pessoa' : 'pessoas'}`;
    if (printStatus) printStatus.textContent = statusLabels[reserva.status] || reserva.status;
    if (printContato) printContato.textContent = reserva.contatoMascarado || '—';
    if (printObs) {
      printObs.textContent = reserva.observacoes && reserva.observacoes.trim()
        ? reserva.observacoes
        : 'Sem observações.';
    }

    if (reserva.status === 'confirmado') {
      if (printGreetingTitle) printGreetingTitle.textContent = 'Reserva Confirmada!';
      if (printGreetingSub) printGreetingSub.textContent = 'Esperamos você na BOHO Gastro Music';
      if (printCtaBox) printCtaBox.textContent = 'Apresente este comprovante na chegada. Tolerância de 10 minutos.';
    } else if (reserva.status === 'cancelado') {
      if (printGreetingTitle) printGreetingTitle.textContent = 'Reserva Cancelada';
      if (printGreetingSub) printGreetingSub.textContent = 'Cancelamento registrado no sistema';
      if (printCtaBox) printCtaBox.textContent = 'Caso deseje reagendar, entre em contato pelo WhatsApp (15) 99693-5702.';
    } else {
      if (printGreetingTitle) printGreetingTitle.textContent = 'Comprovante de Reserva';
      if (printGreetingSub) printGreetingSub.textContent = 'Resumo do atendimento agendado';
      if (printCtaBox) printCtaBox.textContent = 'Apresente este comprovante na chegada. Tolerância de 10 minutos.';
    }
    if (printReceiptDevFooter) {
      printReceiptDevFooter.textContent = buildPrintDevFooterText();
    }
  }

  function renderReserva(reserva) {
    currentReserva = reserva;
    stateLoading.classList.add('is-hidden');
    stateError.classList.add('is-hidden');
    stateLoaded.classList.remove('is-hidden');
    renderPdfPreview(reserva);

    reservaCodigoBadge.textContent = `#${reserva.codigo}`;
    reservaGreeting.textContent = `Oi, ${reserva.primeiroNome}! Tudo bem?`;
    reservaDataVal.textContent = formatDisplayDate(reserva.data_reserva);
    reservaHoraVal.textContent = reserva.horario || '--:--';
    const qtd = Number(reserva.qtd_pessoas) || 1;
    reservaPessoasVal.textContent = `${qtd} ${qtd === 1 ? 'pessoa' : 'pessoas'}`;
    reservaTipoVal.textContent = reserva.tipo || 'Reserva';

    const alreadyAnswered = reserva.status !== 'pendente';

    if (!alreadyAnswered) {
      actionButtonsBox.classList.remove('is-hidden');
      answeredBanner.classList.add('is-hidden');
      return;
    }

    actionButtonsBox.classList.add('is-hidden');
    answeredBanner.classList.remove('is-hidden', 'is-confirmed', 'is-canceled');

    if (reserva.status === 'confirmado') {
      answeredBanner.classList.add('is-confirmed');
      answeredTitle.textContent = 'Esta reserva já foi confirmada';
      answeredDesc.textContent = 'Sua presença já está registrada em nosso sistema.';
    } else if (reserva.status === 'cancelado') {
      answeredBanner.classList.add('is-canceled');
      answeredTitle.textContent = 'Esta reserva já foi cancelada';
      answeredDesc.textContent = 'O cancelamento desta reserva já foi registrado anteriormente.';
    } else {
      answeredTitle.textContent = 'Reserva finalizada';
      answeredDesc.textContent = 'Esta reserva já foi encerrada e não aceita novas alterações.';
    }

    if (answeredAlterNote) {
      answeredAlterNote.textContent =
        'Caso precise fazer qualquer alteração, entre em contato pelo nosso WhatsApp (sugerimos que ligue para agilizar o atendimento).';
    }
    if (btnNewReservaLink) {
      btnNewReservaLink.classList.toggle('is-hidden', reserva.status !== 'cancelado');
    }
    if (btnAnsweredWa) {
      const waText = encodeURIComponent(
        `Olá! Gostaria de falar sobre a reserva #${reserva.codigo}.`
      );
      btnAnsweredWa.href = `https://wa.me/5515996935702?text=${waText}`;
    }

    const formattedAt = formatTimestamp(reserva.confirmacao_respondida_em);
    if (formattedAt) {
      answeredMeta.textContent = `Resposta registrada em ${formattedAt}`;
      answeredMeta.classList.remove('is-hidden');
    } else {
      answeredMeta.classList.add('is-hidden');
    }
  }

  function openDoubleCheckModal(acao) {
    pendingAction = acao;
    doubleCheckError.classList.add('is-hidden');
    doubleCheckError.textContent = '';

    const isCancel = acao === 'cancelar';
    const label = isCancel ? 'Cancelar' : 'Confirmar';
    doubleCheckTitle.textContent = isCancel ? 'Confirmar cancelamento' : 'Confirmar presença';
    doubleCheckMessage.textContent = `Você escolheu a opção "${label}", confirma?`;

    btnModalProceed.textContent = isCancel ? 'Sim, cancelar' : 'Sim, confirmar';
    btnModalProceed.classList.toggle('is-danger', isCancel);

    doubleCheckBackdrop.classList.add('is-open');
    document.body.classList.add('has-modal-open');
    if (confirmShell) confirmShell.setAttribute('inert', '');
    btnModalBack.focus();
  }

  function closeDoubleCheckModal() {
    doubleCheckBackdrop.classList.remove('is-open');
    document.body.classList.remove('has-modal-open');
    if (confirmShell) confirmShell.removeAttribute('inert');
    pendingAction = null;
  }

  function openResultModal(acao) {
    if (!resultModalBackdrop) return;
    const isCancel = acao === 'cancelar';
    lastResultAction = acao;

    if (resultModalBox) {
      resultModalBox.classList.toggle('is-receipt-mode', !isCancel);
    }
    if (resultModalBadge) {
      resultModalBadge.textContent = isCancel ? '✕' : '';
      resultModalBadge.classList.toggle('is-canceled', isCancel);
      resultModalBadge.classList.toggle('is-hidden', !isCancel);
    }
    if (resultModalTitle) {
      resultModalTitle.textContent = isCancel
        ? 'Reserva cancelada com sucesso'
        : 'Sua reserva foi confirmada com sucesso';
    }
    if (resultModalMessage) {
      resultModalMessage.textContent = isCancel
        ? 'Registramos o cancelamento da sua reserva. Caso precise remarcar, fale conosco pelo WhatsApp.'
        : 'Imprima ou tire print do comprovante';
    }
    if (resultModalReceiptPreview) {
      resultModalReceiptPreview.classList.toggle('is-hidden', isCancel);
      if (!isCancel) {
        const sourceReceipt = document.getElementById('printReceiptArea');
        if (sourceReceipt) {
          const clone = sourceReceipt.cloneNode(true);
          clone.removeAttribute('id');
          clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
          clone.classList.add('modal-receipt-clone');
          resultModalReceiptPreview.replaceChildren(clone);
        }
      } else {
        resultModalReceiptPreview.replaceChildren();
      }
    }
    if (btnPrintResultModal) {
      btnPrintResultModal.classList.toggle('is-hidden', isCancel);
    }
    if (btnCloseResultModal) {
      btnCloseResultModal.classList.toggle('is-danger', isCancel);
    }
    resultModalBackdrop.classList.add('is-open');
    document.body.classList.add('has-modal-open');
    if (confirmShell) confirmShell.setAttribute('inert', '');
    if (btnCloseResultModal) btnCloseResultModal.focus();
  }

  function closeResultModal() {
    if (!resultModalBackdrop) return;
    const shouldGoHome = lastResultAction === 'confirmar';
    lastResultAction = null;
    resultModalBackdrop.classList.remove('is-open');
    document.body.classList.remove('has-modal-open');
    if (confirmShell) confirmShell.removeAttribute('inert');
    if (shouldGoHome) {
      window.location.href = '/';
    }
  }

  function openRouteModal() {
    if (!routeModalBackdrop) return;
    routeModalBackdrop.classList.add('is-open');
    document.body.classList.add('has-modal-open');
    if (confirmShell) confirmShell.setAttribute('inert', '');
    if (btnCloseRouteModal) btnCloseRouteModal.focus();
  }

  function closeRouteModal() {
    if (!routeModalBackdrop) return;
    routeModalBackdrop.classList.remove('is-open');
    document.body.classList.remove('has-modal-open');
    if (confirmShell) confirmShell.removeAttribute('inert');
  }

  async function submitDecision() {
    if (isSubmitting || !pendingAction || !currentCodigo) return;
    const acaoEnviada = pendingAction;
    const cacheKey = `boss:reserva-confirm:${currentCodigo}`;
    const previousReserva = currentReserva ? { ...currentReserva } : null;
    const nextStatus = acaoEnviada === 'confirmar' ? 'confirmado' : 'cancelado';

    isSubmitting = true;
    doubleCheckError.classList.add('is-hidden');

    // Atualização otimista imediata (0ms na tela)
    if (previousReserva) {
      const optimisticReserva = {
        ...previousReserva,
        status: nextStatus,
        confirmacao_respondida_em: new Date().toISOString()
      };
      try {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(optimisticReserva));
      } catch {
        // noop
      }
      closeDoubleCheckModal();
      renderReserva(optimisticReserva);
      openResultModal(acaoEnviada);
    } else {
      btnModalProceed.disabled = true;
      btnModalBack.disabled = true;
      if (btnConfirmarReserva) btnConfirmarReserva.disabled = true;
      if (btnCancelarReserva) btnCancelarReserva.disabled = true;
    }

    try {
      const res = await fetch('/api/reserva-confirmacao', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo: currentCodigo,
          acao: acaoEnviada
        })
      });

      const payload = await res.json().catch(() => ({}));
      if (res.status === 409 && payload.reserva) {
        try {
          window.sessionStorage.setItem(cacheKey, JSON.stringify(payload.reserva));
        } catch {
          // noop
        }
        closeDoubleCheckModal();
        closeResultModal();
        renderReserva(payload.reserva);
        return;
      }

      if (!res.ok || !payload.success || !payload.reserva) {
        throw new Error(payload.message || 'Não foi possível registrar sua resposta.');
      }

      try {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(payload.reserva));
      } catch {
        // noop
      }
      currentReserva = payload.reserva;
      if (!previousReserva) {
        closeDoubleCheckModal();
        renderReserva(payload.reserva);
        openResultModal(acaoEnviada);
      }
    } catch (err) {
      if (previousReserva) {
        try {
          window.sessionStorage.setItem(cacheKey, JSON.stringify(previousReserva));
        } catch {
          // noop
        }
        closeResultModal();
        renderReserva(previousReserva);
        showErrorState(err.message || 'Erro ao enviar confirmação. Tente novamente.');
      } else {
        doubleCheckError.textContent = err.message || 'Erro ao enviar confirmação. Tente novamente.';
        doubleCheckError.classList.remove('is-hidden');
      }
    } finally {
      isSubmitting = false;
      btnModalProceed.disabled = false;
      btnModalBack.disabled = false;
      if (btnConfirmarReserva) btnConfirmarReserva.disabled = false;
      if (btnCancelarReserva) btnCancelarReserva.disabled = false;
    }
  }

  async function init() {
    currentCodigo = extractCodigoFromUrl();
    if (!currentCodigo) {
      showErrorState('Código de reserva inválido ou não informado no link.');
      return;
    }

    const cacheKey = `boss:reserva-confirm:${currentCodigo}`;
    let hasCached = false;
    try {
      const raw = window.sessionStorage.getItem(cacheKey);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached && cached.codigo) {
          hasCached = true;
          renderReserva(cached);
        }
      }
    } catch {
      // noop
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(`/api/reserva-confirmacao?codigo=${encodeURIComponent(currentCodigo)}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success || !payload.reserva) {
        throw new Error(payload.message || 'Reserva não encontrada.');
      }
      try {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(payload.reserva));
      } catch {
        // noop
      }
      renderReserva(payload.reserva);
    } catch (err) {
      if (!hasCached) {
        const msg = err && err.name === 'AbortError'
          ? 'O servidor demorou para responder. Recarregue a página para tentar novamente.'
          : (err.message || 'Não foi possível carregar os dados da reserva.');
        showErrorState(msg);
      }
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  btnConfirmarReserva.addEventListener('click', () => openDoubleCheckModal('confirmar'));
  btnCancelarReserva.addEventListener('click', () => openDoubleCheckModal('cancelar'));
  btnModalBack.addEventListener('click', closeDoubleCheckModal);
  btnModalProceed.addEventListener('click', submitDecision);

  doubleCheckBackdrop.addEventListener('click', (e) => {
    if (e.target === doubleCheckBackdrop && !btnModalProceed.disabled) {
      closeDoubleCheckModal();
    }
  });

  if (btnPrintReserva) {
    btnPrintReserva.addEventListener('click', () => {
      if (printReceiptDevFooter) {
        printReceiptDevFooter.textContent = buildPrintDevFooterText();
      }
      window.print();
    });
  }

  if (btnOpenRouteModal) btnOpenRouteModal.addEventListener('click', openRouteModal);
  if (btnCloseRouteModal) btnCloseRouteModal.addEventListener('click', closeRouteModal);
  if (routeModalBackdrop) {
    routeModalBackdrop.addEventListener('click', (e) => {
      if (e.target === routeModalBackdrop) closeRouteModal();
    });
  }

  if (btnPrintResultModal) {
    btnPrintResultModal.addEventListener('click', () => {
      if (printReceiptDevFooter) {
        printReceiptDevFooter.textContent = buildPrintDevFooterText();
      }
      window.print();
    });
  }
  if (btnCloseResultModal) btnCloseResultModal.addEventListener('click', closeResultModal);
  if (resultModalBackdrop) {
    resultModalBackdrop.addEventListener('click', (e) => {
      if (e.target === resultModalBackdrop) closeResultModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (resultModalBackdrop && resultModalBackdrop.classList.contains('is-open')) {
      closeResultModal();
    } else if (routeModalBackdrop && routeModalBackdrop.classList.contains('is-open')) {
      closeRouteModal();
    } else if (doubleCheckBackdrop.classList.contains('is-open') && !btnModalProceed.disabled) {
      closeDoubleCheckModal();
    }
  });

  init();
})();
