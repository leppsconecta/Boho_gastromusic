'use strict';

(function () {
  const confirmShell = document.getElementById('confirmShell');
  const stateLoading = document.getElementById('stateLoading');
  const stateError = document.getElementById('stateError');
  const stateLoaded = document.getElementById('stateLoaded');
  const errorMessageText = document.getElementById('errorMessageText');

  const consCodigoBadge = document.getElementById('consCodigoBadge');
  const consGreeting = document.getElementById('consGreeting');
  const consIntroSub = document.getElementById('consIntroSub');
  const consBeneficiarioVal = document.getElementById('consBeneficiarioVal');
  const consValidadeVal = document.getElementById('consValidadeVal');
  const consStatusVal = document.getElementById('consStatusVal');
  const consBeneficioVal = document.getElementById('consBeneficioVal');
  const consDescricaoNote = document.getElementById('consDescricaoNote');

  const statusBanner = document.getElementById('statusBanner');
  const statusBannerTitle = document.getElementById('statusBannerTitle');
  const statusBannerDesc = document.getElementById('statusBannerDesc');
  const btnReservarMesa = document.getElementById('btnReservarMesa');

  const pdfPreviewPanel = document.getElementById('pdfPreviewPanel');
  const btnPrintConsumacao = document.getElementById('btnPrintConsumacao');
  const printGreetingTitle = document.getElementById('printGreetingTitle');
  const printGreetingSub = document.getElementById('printGreetingSub');
  const printCodeValue = document.getElementById('printCodeValue');
  const printNome = document.getElementById('printNome');
  const printTipo = document.getElementById('printTipo');
  const printValidade = document.getElementById('printValidade');
  const printStatus = document.getElementById('printStatus');
  const printBeneficio = document.getElementById('printBeneficio');
  const printDescricao = document.getElementById('printDescricao');
  const printCtaBox = document.getElementById('printCtaBox');
  const printReceiptDevFooter = document.getElementById('printReceiptDevFooter');

  const btnOpenRouteModal = document.getElementById('btnOpenRouteModal');
  const routeModalBackdrop = document.getElementById('routeModalBackdrop');
  const btnCloseRouteModal = document.getElementById('btnCloseRouteModal');

  function extractCodigoFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const queryCode = (params.get('codigo') || '').trim();
    if (/^[A-Za-z0-9_-]{3,16}$/.test(queryCode)) return queryCode;

    const match = window.location.pathname.match(/\/consumacao\/([A-Za-z0-9_-]{3,16})\/?$/);
    return match ? match[1] : '';
  }

  function getTodayIsoDate() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function resolveEffectiveStatus(cons) {
    if (cons.status === 'utilizado' || cons.status === 'expirado') return cons.status;
    if (cons.validade && /^\d{4}-\d{2}-\d{2}$/.test(cons.validade) && cons.validade < getTodayIsoDate()) {
      return 'expirado';
    }
    return cons.status || 'pendente';
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '--/--/----';
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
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
      if (!itens.length) return 'Produtos do Cardápio';
      const nomes = itens.map((i) => {
        const qtd = Number(i.qtd || 1);
        const nome = i.nome || i.id || 'Item';
        return qtd > 1 ? `${qtd}x ${nome}` : nome;
      });
      return `Produtos do Cardápio: ${nomes.join(', ')}`;
    }
    return 'Uso Livre';
  }

  function buildPrintDevFooterText() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return `Desenvolvido por leppsconecta.com • Impresso em ${stamp}`;
  }

  function showErrorState(message) {
    stateLoading.classList.add('is-hidden');
    stateLoaded.classList.add('is-hidden');
    if (pdfPreviewPanel) pdfPreviewPanel.classList.add('is-hidden');
    errorMessageText.textContent = message || 'Não foi possível localizar esta cortesia.';
    stateError.classList.remove('is-hidden');
  }

  function renderPdfPreview(cons) {
    if (!pdfPreviewPanel) return;
    const effectiveStatus = resolveEffectiveStatus(cons);
    if (effectiveStatus !== 'pendente') {
      pdfPreviewPanel.classList.add('is-hidden');
      return;
    }
    pdfPreviewPanel.classList.remove('is-hidden');

    const statusLabels = {
      pendente: 'Disponível para uso',
      utilizado: 'Já utilizada',
      expirado: 'Expirada'
    };

    if (printGreetingTitle) {
      printGreetingTitle.textContent = `Parabéns, ${cons.primeiroNome}! Você ganhou uma cortesia!`;
    }
    if (printGreetingSub) {
      printGreetingSub.textContent = effectiveStatus === 'pendente'
        ? 'Apresente este vale na recepção da BOHO Gastro Music'
        : `Status: ${statusLabels[effectiveStatus] || effectiveStatus}`;
    }
    if (printCodeValue) printCodeValue.textContent = `#${cons.codigo}`;
    if (printNome) printNome.textContent = cons.nomeCompleto || cons.primeiroNome || 'Cliente';
    if (printTipo) printTipo.textContent = cons.tipo || 'Cortesia';
    if (printValidade) printValidade.textContent = `Até ${formatDisplayDate(cons.validade)}`;
    if (printStatus) printStatus.textContent = statusLabels[effectiveStatus] || 'Disponível';
    if (printBeneficio) printBeneficio.textContent = formatRegraBeneficio(cons.regraBeneficio);
    if (printDescricao) printDescricao.textContent = cons.descricao || 'Cortesia especial BOHO Gastro Music.';
    if (printCtaBox) {
      printCtaBox.textContent = effectiveStatus === 'pendente'
        ? `Vale válido até ${formatDisplayDate(cons.validade)}. Basta apresentar este comprovante na recepção!`
        : 'Para mais informações ou dúvidas, fale com a equipe BOHO Gastro Music pelo WhatsApp.';
    }
    if (printReceiptDevFooter) {
      printReceiptDevFooter.textContent = buildPrintDevFooterText();
    }
  }

  function renderConsumacao(cons) {
    stateLoading.classList.add('is-hidden');
    stateError.classList.add('is-hidden');
    stateLoaded.classList.remove('is-hidden');

    const effectiveStatus = resolveEffectiveStatus(cons);
    const statusLabels = {
      pendente: 'Disponível',
      utilizado: 'Utilizado',
      expirado: 'Expirado'
    };

    consCodigoBadge.textContent = `#${cons.codigo}`;
    consGreeting.textContent = `Parabéns, ${cons.primeiroNome}! Você ganhou uma cortesia da casa!`;
    consIntroSub.textContent = effectiveStatus === 'pendente'
      ? 'Confira os dados da sua cortesia abaixo e apresente o código na recepção:'
      : 'Confira abaixo o status atual desta cortesia:';
    if (consBeneficiarioVal) consBeneficiarioVal.textContent = cons.nomeCompleto || cons.primeiroNome || 'Cliente';
    if (consValidadeVal) consValidadeVal.textContent = formatDisplayDate(cons.validade);
    if (consStatusVal) consStatusVal.textContent = statusLabels[effectiveStatus] || 'Disponível';
    if (consBeneficioVal) consBeneficioVal.textContent = formatRegraBeneficio(cons.regraBeneficio);
    consDescricaoNote.textContent = cons.descricao || 'Cortesia especial para consumo na casa.';

    statusBanner.classList.remove('is-confirmed', 'is-canceled');
    if (effectiveStatus === 'pendente') {
      statusBanner.classList.add('is-confirmed');
      statusBannerTitle.textContent = 'Cortesia pronta para usar!';
      statusBannerDesc.textContent = `Válida até ${formatDisplayDate(cons.validade)}. Chegue, mostre este código na recepção e aproveite!`;
    } else if (effectiveStatus === 'utilizado') {
      statusBanner.classList.add('is-canceled');
      statusBannerTitle.textContent = 'Esta cortesia já foi consumida';
      statusBannerDesc.textContent = 'Este benefício já foi utilizado e não está mais disponível para resgate.';
    } else {
      statusBanner.classList.add('is-canceled');
      statusBannerTitle.textContent = 'Esta cortesia já expirou';
      statusBannerDesc.textContent = `A validade deste benefício encerrou em ${formatDisplayDate(cons.validade)} e não está mais disponível para uso.`;
    }

    if (btnReservarMesa) {
      if (effectiveStatus === 'pendente') {
        const resParams = new URLSearchParams();
        resParams.set('tipo', 'Cortesia');
        if (cons.codigo) resParams.set('codigo', cons.codigo);
        const fullName = (cons.nomeCompleto || cons.primeiroNome || '').trim();
        if (fullName) resParams.set('nome', fullName);
        const phoneDigits = String(cons.telefone || '').replace(/\D/g, '');
        if (phoneDigits) resParams.set('telefone', phoneDigits);
        btnReservarMesa.href = `/reservas?${resParams.toString()}`;
        btnReservarMesa.classList.remove('is-hidden');
      } else {
        btnReservarMesa.href = '/reservas';
        btnReservarMesa.classList.add('is-hidden');
      }
    }

    renderPdfPreview(cons);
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

  async function init() {
    const codigo = extractCodigoFromUrl();
    if (!codigo) {
      showErrorState('Código de cortesia inválido ou não informado no link.');
      return;
    }

    const cacheKey = `boss:consumacao-publica:${codigo}`;
    let hasCached = false;
    try {
      const raw = window.sessionStorage.getItem(cacheKey);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached && cached.codigo) {
          hasCached = true;
          renderConsumacao(cached);
        }
      }
    } catch {
      // noop
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(`/api/public-consultas?resource=consumacao&codigo=${encodeURIComponent(codigo)}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success || !payload.consumacao) {
        throw new Error(payload.message || 'Cortesia não encontrada.');
      }
      try {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(payload.consumacao));
      } catch {
        // noop
      }
      renderConsumacao(payload.consumacao);
    } catch (err) {
      if (!hasCached) {
        const msg = err && err.name === 'AbortError'
          ? 'O servidor demorou para responder. Recarregue a página para tentar novamente.'
          : (err.message || 'Não foi possível carregar os dados da cortesia.');
        showErrorState(msg);
      }
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  if (btnPrintConsumacao) {
    btnPrintConsumacao.addEventListener('click', () => {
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && routeModalBackdrop && routeModalBackdrop.classList.contains('is-open')) {
      closeRouteModal();
    }
  });

  init();
})();
