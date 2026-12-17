(() => {
  'use strict';

  function formatPrice(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 'R$ 0,00';
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function createSvgIcon(paths) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach((d) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    return svg;
  }

  function renderStatus(container, message) {
    const p = document.createElement('p');
    p.className = 'menu-status';
    p.textContent = message;
    container.replaceChildren(p);
  }

  function renderCategoryTabs(container, categories, activeCategory, onSelect, hasHighlights = true) {
    const pills = [
      { id: '__all__', label: 'Todos' },
      ...(hasHighlights ? [{ id: '__destaques__', label: 'Destaques' }] : []),
      ...categories.map((c) => ({ id: c.nome, label: c.nome }))
    ];

    const nodes = pills.map((pill) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-tab-pill' + (activeCategory === pill.id ? ' is-active' : '');
      btn.textContent = pill.label;
      btn.addEventListener('click', () => onSelect(pill.id));
      return btn;
    });

    container.replaceChildren(...nodes);
  }

  function renderSubcategoryTabs(container, subcategories, activeSubcategory, onSelect) {
    if (!Array.isArray(subcategories) || subcategories.length === 0) {
      container.hidden = true;
      container.replaceChildren();
      return;
    }

    container.hidden = false;
    const pills = ['Todas', ...subcategories];
    const nodes = pills.map((sub) => {
      const value = sub === 'Todas' ? '' : sub;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-subtab-pill' + (activeSubcategory === value ? ' is-active' : '');
      btn.textContent = sub;
      btn.addEventListener('click', () => onSelect(value));
      return btn;
    });

    container.replaceChildren(...nodes);
  }

  function renderProductGrid(container, items, onOpenProduct, onOpenFeedback) {
    if (!items.length) {
      renderStatus(container, 'Nenhum item encontrado nesta categoria.');
      return;
    }

    const cards = items.map((item) => {
      const card = document.createElement('article');
      card.className = 'menu-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.addEventListener('click', () => onOpenProduct(item));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenProduct(item);
        }
      });

      const media = document.createElement('div');
      media.className = 'menu-card-media';

      const imagens = Array.isArray(item.imagens) ? item.imagens.filter(Boolean) : [];
      if (imagens.length > 0) {
        const img = document.createElement('img');
        img.src = imagens[0];
        img.alt = item.nome || 'Produto';
        img.loading = 'lazy';
        media.appendChild(img);
      } else {
        const ph = document.createElement('div');
        ph.className = 'menu-card-placeholder';
        ph.textContent = 'Sem foto';
        media.appendChild(ph);
      }

      if (item.promocional) {
        const badge = document.createElement('span');
        badge.className = 'menu-card-badge promo';
        badge.textContent = 'Promocional';
        media.appendChild(badge);
      } else if (item.destaque) {
        const badge = document.createElement('span');
        badge.className = 'menu-card-badge';
        badge.textContent = 'Destaque';
        media.appendChild(badge);
      }

      const body = document.createElement('div');
      body.className = 'menu-card-body';

      const title = document.createElement('h3');
      title.className = 'menu-card-title';
      title.textContent = item.nome || '';

      const desc = document.createElement('p');
      desc.className = 'menu-card-desc';
      desc.textContent = item.descricao || '';

      const footer = document.createElement('div');
      footer.className = 'menu-card-footer';

      const price = document.createElement('span');
      price.className = 'menu-card-price';
      price.textContent = formatPrice(item.preco);

      const heartBtn = document.createElement('button');
      heartBtn.type = 'button';
      heartBtn.className = 'menu-card-heart';
      heartBtn.setAttribute('aria-label', `Avaliar ${item.nome || 'produto'}`);
      const heartSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      heartSvg.setAttribute('viewBox', '0 0 24 24');
      heartSvg.setAttribute('width', '18');
      heartSvg.setAttribute('height', '18');
      heartSvg.setAttribute('fill', 'none');
      heartSvg.setAttribute('stroke', 'currentColor');
      heartSvg.setAttribute('stroke-width', '2');
      heartSvg.setAttribute('stroke-linecap', 'round');
      heartSvg.setAttribute('stroke-linejoin', 'round');
      heartSvg.setAttribute('aria-hidden', 'true');
      const heartPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      heartPath.setAttribute('d', 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z');
      heartSvg.appendChild(heartPath);
      heartBtn.appendChild(heartSvg);
      heartBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onOpenFeedback === 'function') onOpenFeedback(item);
      });

      footer.append(price, heartBtn);
      body.append(title, desc, footer);
      card.append(media, body);
      return card;
    });

    container.replaceChildren(...cards);
  }

  function renderContactLinks(container, handlers) {
    const callbacks = handlers || {};

    function buildSiteSvg() {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', '12');
      circle.setAttribute('cy', '12');
      circle.setAttribute('r', '10');
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', '2');
      line.setAttribute('y1', '12');
      line.setAttribute('x2', '22');
      line.setAttribute('y2', '12');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z');
      svg.append(circle, line, path);
      return svg;
    }

    function buildWhatsAppSvg() {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'is-fill');
      svg.setAttribute('aria-hidden', 'true');
      const p1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p1.setAttribute('d', 'M12.031 2C6.508 2 2.023 6.485 2.023 12.008c0 1.766.461 3.49 1.337 5.01L2 22l5.122-1.343a9.97 9.97 0 0 0 4.909 1.292h.004c5.522 0 10.007-4.485 10.007-10.008C22.042 6.485 17.554 2 12.031 2zm5.829 14.129c-.247.696-1.44 1.334-2.012 1.419-.528.079-1.209.112-1.954-.125-.453-.144-1.033-.338-1.773-.657-3.118-1.346-5.154-4.487-5.31-4.695-.155-.208-1.268-1.688-1.268-3.22 0-1.532.802-2.285 1.087-2.597.285-.312.622-.39.83-.39.207 0 .415.002.596.011.191.01.447-.073.699.535.259.624.881 2.157.958 2.313.078.156.13.338.026.546-.104.208-.155.338-.311.52-.155.182-.327.406-.466.546-.156.155-.318.324-.137.636.181.312.806 1.33 1.731 2.155 1.189 1.06 2.191 1.389 2.502 1.545.311.156.492.13.674-.078.181-.208.777-.909.985-1.221.207-.312.414-.26.699-.156.285.104 1.814.856 2.125 1.012.311.156.518.234.596.364.078.13.078.753-.169 1.449z');
      svg.appendChild(p1);
      return svg;
    }

    function buildInstagramSvg() {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', '2');
      rect.setAttribute('y', '2');
      rect.setAttribute('width', '20');
      rect.setAttribute('height', '20');
      rect.setAttribute('rx', '5');
      rect.setAttribute('ry', '5');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z');
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', '17.5');
      line.setAttribute('y1', '6.5');
      line.setAttribute('x2', '17.51');
      line.setAttribute('y2', '6.5');
      svg.append(rect, path, line);
      return svg;
    }

    const items = [
      {
        type: 'inline-pills',
        label: 'Delivery',
        icon: ['M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
        actions: [
          {
            label: 'Anota AI',
            href: 'https://pedido.anota.ai/loja/the-boss-burger-2?referer=gbp_anota'
          },
          {
            label: 'iFood',
            href: 'https://www.ifood.com.br/delivery/jundiai-sp/the-boss-burguer-parque-residencial-eloy-chaves/d23cf84d-2c81-42e1-b8ae-38a6f0cfc92c?utm_medium=share'
          }
        ]
      },
      {
        type: 'modal-btn',
        label: 'Avaliar Produto',
        icon: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'],
        onClick: () => callbacks.onOpenAvaliarProduto && callbacks.onOpenAvaliarProduto()
      },
      {
        type: 'modal-btn',
        label: 'Sugestões',
        icon: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
        onClick: () => callbacks.onOpenSugestoes && callbacks.onOpenSugestoes()
      },
      {
        type: 'inline-icons',
        label: 'Redes Sociais',
        icon: ['M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z', 'M17.5 6.5h.01'],
        actions: [
          {
            ariaLabel: 'Instagram',
            href: 'https://www.instagram.com/thebossburgerjundiai/',
            svgBuilder: buildInstagramSvg
          },
          {
            ariaLabel: 'Site',
            href: '/',
            svgBuilder: buildSiteSvg
          },
          {
            ariaLabel: 'WhatsApp',
            href: 'https://wa.me/5511911387865',
            svgBuilder: buildWhatsAppSvg
          }
        ]
      },
      {
        type: 'modal-btn',
        label: 'Reservas',
        icon: ['M3 4h18v18H3z', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
        onClick: () => callbacks.onOpenReservas && callbacks.onOpenReservas()
      },
      {
        type: 'modal-btn',
        label: 'Parcerias',
        icon: ['M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
        onClick: () => callbacks.onOpenParcerias && callbacks.onOpenParcerias()
      }
    ];

    const nodes = items.map((item) => {
      if (item.type === 'inline-pills' || item.type === 'inline-icons') {
        const row = document.createElement('div');
        row.className = 'menu-contact-item menu-contact-row';

        const iconWrap = document.createElement('span');
        iconWrap.className = 'menu-contact-icon';
        iconWrap.appendChild(createSvgIcon(item.icon));

        const label = document.createElement('span');
        label.className = 'menu-contact-label';
        label.textContent = item.label;

        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'menu-contact-inline-actions';

        item.actions.forEach((act) => {
          const a = document.createElement('a');
          a.href = act.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          if (item.type === 'inline-pills') {
            a.className = 'menu-inline-pill';
            a.textContent = act.label;
          } else {
            a.className = 'menu-inline-icon-btn';
            a.setAttribute('aria-label', act.ariaLabel);
            a.title = act.ariaLabel;
            a.appendChild(act.svgBuilder());
          }
          actionsWrap.appendChild(a);
        });

        row.append(iconWrap, label, actionsWrap);
        return row;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-contact-item';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'menu-contact-icon';
      iconWrap.appendChild(createSvgIcon(item.icon));

      const label = document.createElement('span');
      label.className = 'menu-contact-label';
      label.textContent = item.label;

      btn.append(iconWrap, label);
      btn.addEventListener('click', item.onClick);
      return btn;
    });

    container.replaceChildren(...nodes);
  }

  window.MenuUI = {
    formatPrice,
    renderStatus,
    renderCategoryTabs,
    renderSubcategoryTabs,
    renderProductGrid,
    renderContactLinks
  };
})();
