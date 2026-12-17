/**
 * Componentes Reutilizáveis (Header Desktop + Liquid Glass Mobile Navbar, e Footer exclusivo da Home)
 */

const HEADER_FALLBACK = `
<header class="site-header" id="header">
  <div class="container header-inner">
    <a href="/" class="brand" aria-label="THE BOSS Burger - Home">
      <img src="/assets/images/thebossburger-logo.png" alt="THE BOSS Burger Jundiaí" class="brand-logo-img" />
    </a>

    <nav class="main-nav" aria-label="Navegação Principal">
      <ul class="nav-list">
        <li><a href="/" class="nav-link" data-page="home">Home</a></li>
        <li class="nav-item-dropdown" id="navItemMenuDelivery">
          <button type="button" class="nav-link nav-dropdown-btn" id="menuDeliveryBtn" aria-expanded="false" aria-haspopup="true">
            <span>Cardápio</span>
            <svg class="dropdown-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
          <ul class="dropdown-menu" id="menuDeliveryDropdown" role="menu" aria-label="Opções de Delivery e Cardápio">
            <li role="none">
              <a href="https://pedido.anota.ai/loja/the-boss-burger-2?referer=gbp_anota" target="_blank" rel="noopener noreferrer" class="dropdown-link" role="menuitem">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <path d="M16 10a4 4 0 0 1-8 0"></path>
                </svg>
                <span>Anota AI (Direto)</span>
              </a>
            </li>
            <li role="none">
              <a href="https://www.ifood.com.br/delivery/jundiai-sp/the-boss-burguer-parque-residencial-eloy-chaves/d23cf84d-2c81-42e1-b8ae-38a6f0cfc92c?utm_medium=share" target="_blank" rel="noopener noreferrer" class="dropdown-link" role="menuitem">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="1" y="3" width="15" height="13" rx="2"></rect>
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                  <circle cx="5.5" cy="18.5" r="2.5"></circle>
                  <circle cx="18.5" cy="18.5" r="2.5"></circle>
                </svg>
                <span>iFood</span>
              </a>
            </li>
          </ul>
        </li>
        <li><a href="/galeria" class="nav-link" data-page="galeria">Galeria</a></li>
        <li class="nav-item-dropdown" id="navItemClientArea">
          <button type="button" class="nav-link nav-dropdown-btn" id="clientAreaBtn" data-client-nav aria-expanded="false" aria-haspopup="true">
            <span>Área do Cliente</span>
            <svg class="dropdown-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
          <ul class="dropdown-menu" id="clientDropdownMenu" role="menu" aria-label="Opções da Área do Cliente">
            <li role="none">
              <a href="/reservas" class="dropdown-link" role="menuitem" data-page="reservas">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <span>Fazer Reserva</span>
              </a>
            </li>
            <li role="none">
              <a href="/trabalhe-conosco" class="dropdown-link" role="menuitem" data-page="trabalhe-conosco">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="12" y1="18" x2="12" y2="12"></line>
                  <line x1="9" y1="15" x2="15" y2="15"></line>
                </svg>
                <span>Enviar Currículo</span>
              </a>
            </li>
            <li role="none">
              <a href="/feedback" class="dropdown-link" role="menuitem" data-page="feedback">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                </svg>
                <span>Enviar Feedback</span>
              </a>
            </li>
          </ul>
        </li>
        <li><a href="/contato" class="nav-link" data-page="contato">Contato</a></li>
      </ul>
    </nav>
  </div>
</header>

<nav class="mobile-liquid-nav" id="mobileLiquidNav" aria-label="Navegação Mobile">
  <div class="liquid-client-popover liquid-menu-popover" id="liquidMenuPopover" aria-hidden="true">
    <div class="liquid-popover-title">Peça Online</div>
    <a href="https://pedido.anota.ai/loja/the-boss-burger-2?referer=gbp_anota" target="_blank" rel="noopener noreferrer" class="liquid-popover-item">
      <span class="liquid-popover-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <path d="M16 10a4 4 0 0 1-8 0"></path>
        </svg>
      </span>
      <span class="liquid-popover-text">
        <strong>Anota AI</strong>
        <small>Cardápio e pedido direto</small>
      </span>
    </a>
    <a href="https://www.ifood.com.br/delivery/jundiai-sp/the-boss-burguer-parque-residencial-eloy-chaves/d23cf84d-2c81-42e1-b8ae-38a6f0cfc92c?utm_medium=share" target="_blank" rel="noopener noreferrer" class="liquid-popover-item">
      <span class="liquid-popover-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="1" y="3" width="15" height="13" rx="2"></rect>
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
          <circle cx="5.5" cy="18.5" r="2.5"></circle>
          <circle cx="18.5" cy="18.5" r="2.5"></circle>
        </svg>
      </span>
      <span class="liquid-popover-text">
        <strong>iFood</strong>
        <small>Peça pelo aplicativo iFood</small>
      </span>
    </a>
  </div>

  <div class="liquid-client-popover" id="liquidClientPopover" aria-hidden="true">
    <div class="liquid-popover-title">Área do Cliente</div>
    <a href="/reservas" class="liquid-popover-item" data-page="reservas">
      <span class="liquid-popover-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
          <line x1="16" y1="2" x2="16" y2="6"></line>
          <line x1="8" y1="2" x2="8" y2="6"></line>
          <line x1="3" y1="10" x2="21" y2="10"></line>
        </svg>
      </span>
      <span class="liquid-popover-text">
        <strong>Fazer Reserva</strong>
        <small>Aniversário, evento ou mesa</small>
      </span>
    </a>
    <a href="/trabalhe-conosco" class="liquid-popover-item" data-page="trabalhe-conosco">
      <span class="liquid-popover-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="12" y1="18" x2="12" y2="12"></line>
          <line x1="9" y1="15" x2="15" y2="15"></line>
        </svg>
      </span>
      <span class="liquid-popover-text">
        <strong>Enviar Currículo</strong>
        <small>Trabalhe com a nossa equipe</small>
      </span>
    </a>
    <a href="/feedback" class="liquid-popover-item" data-page="feedback">
      <span class="liquid-popover-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>
      </span>
      <span class="liquid-popover-text">
        <strong>Enviar Feedback</strong>
        <small>Avalie sua experiência</small>
      </span>
    </a>
  </div>

  <div class="liquid-glass-bar">
    <a href="/" class="liquid-nav-item" data-page="home" aria-label="Home">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V9.5z"></path>
      </svg>
      <span>Home</span>
    </a>
    <button type="button" class="liquid-nav-item liquid-nav-btn" id="liquidMenuBtn" aria-expanded="false" aria-controls="liquidMenuPopover" aria-label="Cardápio e Delivery">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
        <line x1="3" y1="6" x2="21" y2="6"></line>
        <path d="M16 10a4 4 0 0 1-8 0"></path>
      </svg>
      <span>Cardápio</span>
    </button>
    <a href="/galeria" class="liquid-nav-item" data-page="galeria" aria-label="Galeria">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
      </svg>
      <span>Galeria</span>
    </a>
    <button type="button" class="liquid-nav-item liquid-nav-btn" id="liquidClientBtn" data-client-nav aria-expanded="false" aria-controls="liquidClientPopover" aria-label="Área do Cliente">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
      <span>Cliente</span>
    </button>
    <a href="/contato" class="liquid-nav-item" data-page="contato" aria-label="Contato">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
        <circle cx="12" cy="10" r="3"></circle>
      </svg>
      <span>Contato</span>
    </a>
  </div>
</nav>
`;

const FOOTER_FALLBACK = `
<footer class="site-footer">
  <div class="container footer-inner">
    <div class="footer-brand">
      <a href="/" aria-label="THE BOSS Burger - Home">
        <img src="/assets/images/thebossburger-logo.png" alt="THE BOSS Burger Jundiaí" class="footer-logo-img" />
      </a>
      <span class="footer-location">Rua Nancy Carlota Netto, 20 • Eloy Chaves — Jundiaí/SP</span>
      <span class="footer-hours">Terça a Domingo • 18h às 22h30</span>
      <a href="https://wa.me/5511911387865" target="_blank" rel="noopener noreferrer" class="footer-contact-link">
        Telefone / WhatsApp: (11) 91138-7865
      </a>
    </div>

    <div class="footer-links">
      <a href="/home" data-page="home">Home</a>
      <a href="https://pedido.anota.ai/loja/the-boss-burger-2?referer=gbp_anota" target="_blank" rel="noopener noreferrer">Cardápio (Anota AI)</a>
      <a href="https://www.ifood.com.br/delivery/jundiai-sp/the-boss-burguer-parque-residencial-eloy-chaves/d23cf84d-2c81-42e1-b8ae-38a6f0cfc92c?utm_medium=share" target="_blank" rel="noopener noreferrer">iFood</a>
      <a href="/galeria" data-page="galeria">Galeria</a>
      <a href="/reservas" data-page="reservas">Reservas</a>
      <a href="/trabalhe-conosco" data-page="trabalhe-conosco">Enviar Currículo</a>
      <a href="/feedback" data-page="feedback">Enviar Feedback</a>
      <a href="/contato" data-page="contato">Contato</a>
      <a href="https://www.instagram.com/thebossburgerjundiai/" target="_blank" rel="noopener noreferrer">@thebossburgerjundiai</a>
    </div>

    <div class="footer-copy">
      <p>&copy; <span id="currentYear">2026</span> THE BOSS Burger Jundiaí. Todos os direitos reservados.</p>
      <p class="footer-dev">Desenvolvido por <a href="https://leppsconecta.com.br" target="_blank" rel="noopener noreferrer" class="footer-dev-link">leppsconecta.com.br</a></p>
    </div>
  </div>
</footer>
`;

async function loadComponent(targetSelector, url, fallbackHtml) {
  const container = document.querySelector(targetSelector);
  if (!container) return;

  try {
    const response = await fetch(url);
    if (response.ok) {
      container.innerHTML = await response.text();
      return;
    }
  } catch (_) {
    // Usa fallback caso não esteja em servidor HTTP
  }
  container.innerHTML = fallbackHtml;
}

function initHeaderInteractions() {
  const header = document.getElementById('header');
  const mobileLiquidNav = document.getElementById('mobileLiquidNav');
  const rawPage = document.body.dataset.page || 'home';
  const currentPage = rawPage === 'curriculo' ? 'trabalhe-conosco' : rawPage;

  // Marca link ativo conforme a página atual
  document.querySelectorAll('[data-page]').forEach((link) => {
    if (link.dataset.page === currentPage) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Se estiver em Reservas, Trabalhe Conosco ou Feedback, destaca também o gatilho Área do Cliente
  if (currentPage === 'reservas' || currentPage === 'trabalhe-conosco' || currentPage === 'feedback') {
    document.querySelectorAll('[data-client-nav]').forEach((btn) => {
      btn.classList.add('active');
    });
  }

  // Dropdowns Desktop (Cardápio/Delivery e Área do Cliente)
  const menuDeliveryDropdown = document.getElementById('navItemMenuDelivery');
  const menuDeliveryBtn = document.getElementById('menuDeliveryBtn');
  const clientAreaDropdown = document.getElementById('navItemClientArea');
  const clientAreaBtn = document.getElementById('clientAreaBtn');

  function bindDesktopDropdown(dropdownEl, btnEl, otherDropdownEl, otherBtnEl) {
    if (!dropdownEl || !btnEl) return;
    btnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !dropdownEl.classList.contains('is-open');
      if (otherDropdownEl && otherBtnEl) {
        otherDropdownEl.classList.remove('is-open');
        otherBtnEl.setAttribute('aria-expanded', 'false');
      }
      dropdownEl.classList.toggle('is-open', willOpen);
      btnEl.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (!dropdownEl.contains(e.target)) {
        dropdownEl.classList.remove('is-open');
        btnEl.setAttribute('aria-expanded', 'false');
      }
    });
  }

  bindDesktopDropdown(menuDeliveryDropdown, menuDeliveryBtn, clientAreaDropdown, clientAreaBtn);
  bindDesktopDropdown(clientAreaDropdown, clientAreaBtn, menuDeliveryDropdown, menuDeliveryBtn);

  // Popovers Mobile Liquid Glass (Cardápio/Delivery, Área do Cliente e Contato)
  const liquidMenuBtn = document.getElementById('liquidMenuBtn');
  const liquidMenuPopover = document.getElementById('liquidMenuPopover');
  const liquidClientBtn = document.getElementById('liquidClientBtn');
  const liquidClientPopover = document.getElementById('liquidClientPopover');
  const liquidContactBtn = document.getElementById('liquidContactBtn');
  const liquidContactPopover = document.getElementById('liquidContactPopover');

  const mobilePopovers = [
    { btn: liquidMenuBtn, popover: liquidMenuPopover },
    { btn: liquidClientBtn, popover: liquidClientPopover },
    { btn: liquidContactBtn, popover: liquidContactPopover }
  ].filter((item) => item.btn && item.popover);

  mobilePopovers.forEach(({ btn, popover }) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !popover.classList.contains('is-open');
      mobilePopovers.forEach((other) => {
        if (other.popover !== popover) {
          other.popover.classList.remove('is-open');
          other.popover.setAttribute('aria-hidden', 'true');
          other.btn.setAttribute('aria-expanded', 'false');
        }
      });
      popover.classList.toggle('is-open', willOpen);
      popover.setAttribute('aria-hidden', String(!willOpen));
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (!popover.contains(e.target) && !btn.contains(e.target)) {
        popover.classList.remove('is-open');
        popover.setAttribute('aria-hidden', 'true');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      [
        [menuDeliveryDropdown, menuDeliveryBtn],
        [clientAreaDropdown, clientAreaBtn]
      ].forEach(([dd, btn]) => {
        if (dd && btn) {
          dd.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
      mobilePopovers.forEach(({ popover, btn }) => {
        popover.classList.remove('is-open');
        popover.setAttribute('aria-hidden', 'true');
        btn.setAttribute('aria-expanded', 'false');
      });
    }
  });

  // Dinâmica da Navbar no scroll:
  // - Rolar para baixo: reduz suavemente o tamanho
  // - Rolar para cima: aumenta um pouco o tamanho
  let lastScrollY = window.scrollY;

  function onScroll() {
    const currentScrollY = window.scrollY;
    const delta = currentScrollY - lastScrollY;

    if (currentScrollY <= 20) {
      if (header) {
        header.classList.remove('header-hidden', 'nav-scrolled-down', 'nav-scrolled-up');
      }
      if (mobileLiquidNav) {
        mobileLiquidNav.classList.remove('nav-scrolled-down', 'nav-scrolled-up');
      }
    } else if (delta > 5 && currentScrollY > 40) {
      if (header) {
        header.classList.remove('header-hidden', 'nav-scrolled-up');
        header.classList.add('nav-scrolled-down');
      }
      if (mobileLiquidNav) {
        mobileLiquidNav.classList.remove('nav-scrolled-up');
        mobileLiquidNav.classList.add('nav-scrolled-down');
      }
      if (menuDeliveryDropdown && menuDeliveryBtn) {
        menuDeliveryDropdown.classList.remove('is-open');
        menuDeliveryBtn.setAttribute('aria-expanded', 'false');
      }
      if (clientAreaDropdown && clientAreaBtn) {
        clientAreaDropdown.classList.remove('is-open');
        clientAreaBtn.setAttribute('aria-expanded', 'false');
      }
      if (liquidMenuPopover && liquidMenuBtn) {
        liquidMenuPopover.classList.remove('is-open');
        liquidMenuPopover.setAttribute('aria-hidden', 'true');
        liquidMenuBtn.setAttribute('aria-expanded', 'false');
      }
      if (liquidClientPopover && liquidClientBtn) {
        liquidClientPopover.classList.remove('is-open');
        liquidClientPopover.setAttribute('aria-hidden', 'true');
        liquidClientBtn.setAttribute('aria-expanded', 'false');
      }
    } else if (delta < -5) {
      if (header) {
        header.classList.remove('header-hidden', 'nav-scrolled-down');
        header.classList.add('nav-scrolled-up');
      }
      if (mobileLiquidNav) {
        mobileLiquidNav.classList.remove('nav-scrolled-down');
        mobileLiquidNav.classList.add('nav-scrolled-up');
      }
    }

    lastScrollY = currentScrollY;
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const yearSpan = document.getElementById('currentYear');
  if (yearSpan) {
    yearSpan.textContent = new Date().getFullYear();
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const currentPage = document.body.dataset.page || 'home';
  const tasks = [loadComponent('#app-header', '/components/header.html', HEADER_FALLBACK)];

  // Footer exclusivamente na página Home (/ , /home , /main)
  const footerContainer = document.querySelector('#app-footer');
  if (currentPage === 'home' && footerContainer) {
    tasks.push(loadComponent('#app-footer', '/components/footer.html', FOOTER_FALLBACK));
  } else if (footerContainer) {
    footerContainer.remove();
  }

  await Promise.all(tasks);
  initHeaderInteractions();
});
