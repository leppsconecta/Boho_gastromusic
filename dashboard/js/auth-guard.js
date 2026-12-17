'use strict';

(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function createSvgIcon(elements) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');

    elements.forEach(([tag, attrs]) => {
      const el = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, value);
      });
      svg.appendChild(el);
    });

    return svg;
  }

  function updateSidebarUser(user) {
    const emailEl = document.querySelector('[data-auth-user-email]');
    const userWrap = document.querySelector('[data-auth-user]');
    if (!emailEl || !userWrap) return;

    const email = user && typeof user.email === 'string' ? user.email.trim() : '';
    emailEl.textContent = email || '—';
    if (email) {
      userWrap.title = `Usuário logado: ${email}`;
    }
  }

  async function verifySession() {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'same-origin'
      });
      if (!res.ok) {
        window.location.replace('/admin');
        return;
      }
      const data = await res.json().catch(() => null);
      if (!data || !data.authenticated) {
        window.location.replace('/admin');
        return;
      }
      window.BossAuthUser = data.user || null;
      updateSidebarUser(window.BossAuthUser);
    } catch {
      window.location.replace('/admin');
    }
  }

  function attachSidebarFooter() {
    const sidebar = document.querySelector('.painel-sidebar');
    if (!sidebar || sidebar.querySelector('[data-auth-logout]')) return;

    const footer = document.createElement('div');
    footer.className = 'sidebar-footer';

    const userBox = document.createElement('div');
    userBox.className = 'sidebar-user';
    userBox.setAttribute('data-auth-user', 'true');

    const userSvg = createSvgIcon([
      ['path', { d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' }],
      ['circle', { cx: '12', cy: '7', r: '4' }]
    ]);

    const userInfo = document.createElement('div');
    userInfo.className = 'sidebar-user-info';

    const userCaption = document.createElement('span');
    userCaption.className = 'sidebar-user-caption';
    userCaption.textContent = 'Usuário logado:';

    const userEmail = document.createElement('span');
    userEmail.className = 'sidebar-user-email';
    userEmail.setAttribute('data-auth-user-email', 'true');
    userEmail.textContent = '...';

    userInfo.appendChild(userCaption);
    userInfo.appendChild(userEmail);
    userBox.appendChild(userSvg);
    userBox.appendChild(userInfo);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sidebar-link sidebar-logout-btn';
    btn.setAttribute('data-auth-logout', 'true');
    btn.title = 'Sair';

    const logoutSvg = createSvgIcon([
      ['path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' }],
      ['polyline', { points: '16 17 21 12 16 7' }],
      ['line', { x1: '21', y1: '12', x2: '9', y2: '12' }]
    ]);

    const label = document.createElement('span');
    label.className = 'sidebar-label';
    label.textContent = 'Sair';

    btn.appendChild(logoutSvg);
    btn.appendChild(label);

    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin'
        });
      } finally {
        window.location.replace('/admin');
      }
    });

    footer.appendChild(userBox);
    footer.appendChild(btn);
    sidebar.appendChild(footer);

    if (window.innerWidth <= 768) {
      const activeLink = sidebar.querySelector('.sidebar-link.is-active');
      if (activeLink) {
        window.requestAnimationFrame(() => {
          const targetLeft = activeLink.offsetLeft - (sidebar.clientWidth - activeLink.offsetWidth) / 2;
          const maxScroll = Math.max(0, sidebar.scrollWidth - sidebar.clientWidth);
          sidebar.scrollLeft = Math.max(0, Math.min(maxScroll, targetLeft));
        });
      }
    }

    if (window.BossAuthUser) {
      updateSidebarUser(window.BossAuthUser);
    }
  }

  const SIDEBAR_EXPANDED_KEY = 'boss_sidebar_expanded';

  function readSidebarExpandedFlag() {
    try {
      return sessionStorage.getItem(SIDEBAR_EXPANDED_KEY) === '1';
    } catch {
      return false;
    }
  }

  function writeSidebarExpandedFlag(expanded) {
    try {
      if (expanded) {
        sessionStorage.setItem(SIDEBAR_EXPANDED_KEY, '1');
      } else {
        sessionStorage.removeItem(SIDEBAR_EXPANDED_KEY);
      }
    } catch {
      // ignora restrições de storage
    }
  }

  function setupSidebarPersistence() {
    const sidebar = document.querySelector('.painel-sidebar');
    if (!sidebar || sidebar.dataset.sidebarPersistenceInit === 'true') return;
    sidebar.dataset.sidebarPersistenceInit = 'true';

    let isNavigating = false;

    const collapseSidebar = () => {
      if (isNavigating) return;
      document.documentElement.classList.remove('boss-sidebar-expanded');
      sidebar.classList.remove('is-expanded', 'is-expanded-instant');
      writeSidebarExpandedFlag(false);
    };

    if (readSidebarExpandedFlag()) {
      sidebar.classList.add('is-expanded', 'is-expanded-instant');
      document.documentElement.classList.remove('boss-sidebar-expanded');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          sidebar.classList.remove('is-expanded-instant');
        });
      });

      const handleOutsideMove = (event) => {
        if (!sidebar.classList.contains('is-expanded')) {
          document.removeEventListener('mousemove', handleOutsideMove);
          document.removeEventListener('pointerdown', handleOutsideMove);
          return;
        }
        const rect = sidebar.getBoundingClientRect();
        const isOutside =
          event.clientX > rect.right + 2 ||
          event.clientX < rect.left ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom;

        if (isOutside) {
          collapseSidebar();
          document.removeEventListener('mousemove', handleOutsideMove);
          document.removeEventListener('pointerdown', handleOutsideMove);
        }
      };

      window.setTimeout(() => {
        if (!sidebar.classList.contains('is-expanded')) return;
        document.addEventListener('mousemove', handleOutsideMove, { passive: true });
        document.addEventListener('pointerdown', handleOutsideMove, { passive: true });
      }, 250);
    }

    sidebar.addEventListener('mouseleave', () => {
      collapseSidebar();
    });

    const markNavigating = (event) => {
      const link = event.target instanceof Element ? event.target.closest('a.sidebar-link') : null;
      if (!link) return;
      isNavigating = true;
      sidebar.classList.add('is-expanded');
      writeSidebarExpandedFlag(true);
    };

    sidebar.addEventListener('pointerdown', markNavigating, { passive: true });
    sidebar.addEventListener('click', markNavigating);
  }

  verifySession();
  setupSidebarPersistence();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setupSidebarPersistence();
      attachSidebarFooter();
    });
  } else {
    attachSidebarFooter();
  }
})();
