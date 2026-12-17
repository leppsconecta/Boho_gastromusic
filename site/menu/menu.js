(() => {
  'use strict';

  const state = {
    categorias: [],
    itens: [],
    activeCategory: '__all__',
    activeSubcategory: '',
    modalItem: null,
    carouselIndex: 0
  };

  function getEls() {
    return {
      shell: document.getElementById('menuShell'),
      categoryTabs: document.getElementById('menuCategoryTabs'),
      subcategoryTabs: document.getElementById('menuSubcategoryTabs'),
      sectionTitle: document.getElementById('menuSectionTitle'),
      sectionCount: document.getElementById('menuSectionCount'),
      grid: document.getElementById('menuGrid'),
      btnFaleConosco: document.getElementById('btnFaleConosco'),
      productBackdrop: document.getElementById('productModalBackdrop'),
      btnProductModalHeart: document.getElementById('btnProductModalHeart'),
      feedbackBackdrop: document.getElementById('feedbackModalBackdrop'),
      btnCloseFeedback: document.getElementById('btnCloseFeedbackModal'),
      feedbackForm: document.getElementById('feedbackForm'),
      feedbackProductName: document.getElementById('feedbackProductName'),
      feedbackProductPicker: document.getElementById('feedbackProductPicker'),
      feedbackProductSearch: document.getElementById('feedbackProductSearch'),
      feedbackProductPickerList: document.getElementById('feedbackProductPickerList'),
      feedbackModalTitle: document.getElementById('feedbackModalTitle'),
      feedbackTipo: document.getElementById('feedbackTipo'),
      feedbackNome: document.getElementById('feedbackNome'),
      feedbackContato: document.getElementById('feedbackContato'),
      feedbackDescricao: document.getElementById('feedbackDescricao'),
      feedbackFormMsg: document.getElementById('feedbackFormMsg'),
      btnSubmitFeedback: document.getElementById('btnSubmitFeedback'),
      feedbackStars: document.getElementById('feedbackStars'),
      feedbackStarsLabel: document.getElementById('feedbackStarsLabel'),
      feedbackSuccessView: document.getElementById('feedbackSuccessView'),
      btnFeedbackBackMenu: document.getElementById('btnFeedbackBackMenu'),
      btnCloseProduct: document.getElementById('btnCloseProductModal'),
      productImg: document.getElementById('productModalImg'),
      btnPrev: document.getElementById('btnCarouselPrev'),
      btnNext: document.getElementById('btnCarouselNext'),
      dots: document.getElementById('productCarouselDots'),
      productBadges: document.getElementById('productModalBadges'),
      productTitle: document.getElementById('productModalTitle'),
      productDesc: document.getElementById('productModalDesc'),
      productPrice: document.getElementById('productModalPrice'),
      contactBackdrop: document.getElementById('contactModalBackdrop'),
      btnCloseContact: document.getElementById('btnCloseContactModal'),
      contactList: document.getElementById('contactModalList'),
      partnershipBackdrop: document.getElementById('partnershipModalBackdrop'),
      btnClosePartnership: document.getElementById('btnClosePartnershipModal'),
      partnershipForm: document.getElementById('partnershipForm'),
      partnershipWebsite: document.getElementById('partnershipWebsite'),
      partnershipNome: document.getElementById('partnershipNome'),
      partnershipTelefone: document.getElementById('partnershipTelefone'),
      partnershipTipo: document.getElementById('partnershipTipo'),
      partnershipInstagram: document.getElementById('partnershipInstagram'),
      partnershipTiktok: document.getElementById('partnershipTiktok'),
      btnAddPartnershipExtra: document.getElementById('btnAddPartnershipExtra'),
      partnershipExtraLinks: document.getElementById('partnershipExtraLinks'),
      partnershipDescricao: document.getElementById('partnershipDescricao'),
      partnershipFormMsg: document.getElementById('partnershipFormMsg'),
      btnSubmitPartnership: document.getElementById('btnSubmitPartnership'),
      partnershipSuccessView: document.getElementById('partnershipSuccessView'),
      partnershipSuccessCode: document.getElementById('partnershipSuccessCode'),
      btnPartnershipBackMenu: document.getElementById('btnPartnershipBackMenu'),
      reservaBackdrop: document.getElementById('reservaModalBackdrop'),
      btnCloseReserva: document.getElementById('btnCloseReservaModal'),
      reservaForm: document.getElementById('reservaForm'),
      reservaWebsite: document.getElementById('reservaWebsite'),
      reservaTipo: document.getElementById('reservaTipo'),
      reservaNome: document.getElementById('reservaNome'),
      reservaTelefone: document.getElementById('reservaTelefone'),
      reservaData: document.getElementById('reservaData'),
      reservaHorario: document.getElementById('reservaHorario'),
      reservaPessoas: document.getElementById('reservaPessoas'),
      reservaObs: document.getElementById('reservaObs'),
      reservaFormMsg: document.getElementById('reservaFormMsg'),
      btnSubmitReserva: document.getElementById('btnSubmitReserva'),
      reservaSuccessView: document.getElementById('reservaSuccessView'),
      reservaSuccessCode: document.getElementById('reservaSuccessCode'),
      btnReservaBackMenu: document.getElementById('btnReservaBackMenu')
    };
  }

  function syncModalLock(els) {
    const anyOpen = !els.productBackdrop.hidden
      || !els.contactBackdrop.hidden
      || (els.feedbackBackdrop && !els.feedbackBackdrop.hidden)
      || (els.partnershipBackdrop && !els.partnershipBackdrop.hidden)
      || (els.reservaBackdrop && !els.reservaBackdrop.hidden);
    document.body.classList.toggle('has-modal-open', anyOpen);
    if (els.shell) {
      els.shell.inert = anyOpen;
    }
  }

  function isBurgerCategory(categoria) {
    const normalized = String(categoria || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return normalized.includes('hamburguer') || normalized.includes('burger');
  }

  function getFilteredItems() {
    const list = state.itens.filter((item) => {
      if (state.activeCategory === '__destaques__') {
        return Boolean(item.destaque);
      }
      if (state.activeCategory !== '__all__') {
        if (item.categoria !== state.activeCategory) return false;
        if (state.activeSubcategory && item.subcategoria !== state.activeSubcategory) {
          return false;
        }
      }
      return true;
    });

    if (state.activeCategory === '__all__') {
      list.sort((a, b) => {
        const aBurger = isBurgerCategory(a.categoria) ? 0 : 1;
        const bBurger = isBurgerCategory(b.categoria) ? 0 : 1;
        return aBurger - bBurger;
      });
    }

    return list;
  }

  function getActiveSubcategories() {
    if (state.activeCategory === '__all__' || state.activeCategory === '__destaques__') {
      return [];
    }
    const cat = state.categorias.find((c) => c.nome === state.activeCategory);
    if (!cat || !Array.isArray(cat.subcategorias)) return [];
    const subsWithItems = new Set(
      state.itens
        .filter((item) => item.categoria === state.activeCategory && item.subcategoria)
        .map((item) => item.subcategoria)
    );
    return cat.subcategorias.filter((sub) => subsWithItems.has(sub));
  }

  function renderAll(els) {
    const hasHighlights = state.itens.some((item) => Boolean(item.destaque));
    if (state.activeCategory === '__destaques__' && !hasHighlights) {
      state.activeCategory = '__all__';
    }

    window.MenuUI.renderCategoryTabs(
      els.categoryTabs,
      state.categorias,
      state.activeCategory,
      (catId) => {
        state.activeCategory = catId;
        state.activeSubcategory = '';
        renderAll(els);
      },
      hasHighlights
    );

    window.MenuUI.renderSubcategoryTabs(
      els.subcategoryTabs,
      getActiveSubcategories(),
      state.activeSubcategory,
      (sub) => {
        state.activeSubcategory = sub;
        renderAll(els);
      }
    );

    const filtered = getFilteredItems();
    if (els.sectionTitle) {
      if (state.activeCategory === '__all__') {
        els.sectionTitle.textContent = 'Todos os Produtos';
      } else if (state.activeCategory === '__destaques__') {
        els.sectionTitle.textContent = 'Destaques';
      } else {
        els.sectionTitle.textContent = state.activeCategory;
      }
    }
    if (els.sectionCount) {
      els.sectionCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'item' : 'itens'}`;
    }

    window.MenuUI.renderProductGrid(
      els.grid,
      filtered,
      (item) => openProductModal(els, item),
      (item) => openFeedbackModal(els, item)
    );
  }

  function updateCarousel(els) {
    const item = state.modalItem;
    if (!item) return;
    const imagens = Array.isArray(item.imagens) ? item.imagens.filter(Boolean) : [];
    const total = imagens.length;

    if (total === 0) {
      els.productImg.removeAttribute('src');
      els.productImg.alt = item.nome || '';
      els.btnPrev.hidden = true;
      els.btnNext.hidden = true;
      els.dots.hidden = true;
      els.dots.replaceChildren();
      return;
    }

    if (state.carouselIndex >= total) state.carouselIndex = 0;
    if (state.carouselIndex < 0) state.carouselIndex = total - 1;

    els.productImg.src = imagens[state.carouselIndex];
    els.productImg.alt = item.nome || 'Produto';

    const showNav = total > 1;
    els.btnPrev.hidden = !showNav;
    els.btnNext.hidden = !showNav;
    els.dots.hidden = !showNav;

    if (showNav) {
      const dotNodes = imagens.map((_, idx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'menu-carousel-dot' + (idx === state.carouselIndex ? ' is-active' : '');
        dot.setAttribute('aria-label', `Imagem ${idx + 1}`);
        dot.addEventListener('click', () => {
          state.carouselIndex = idx;
          updateCarousel(els);
        });
        return dot;
      });
      els.dots.replaceChildren(...dotNodes);
    } else {
      els.dots.replaceChildren();
    }
  }

  function openProductModal(els, item) {
    state.modalItem = item;
    state.carouselIndex = 0;

    const badges = [];
    if (item.destaque) {
      const b = document.createElement('span');
      b.className = 'menu-product-badge';
      b.textContent = 'Destaque';
      badges.push(b);
    }
    if (item.promocional) {
      const b = document.createElement('span');
      b.className = 'menu-product-badge promo';
      b.textContent = 'Promocional';
      badges.push(b);
    }
    els.productBadges.replaceChildren(...badges);

    els.productTitle.textContent = item.nome || '';
    els.productDesc.textContent = (item.descricao || '').slice(0, 250);
    els.productPrice.textContent = window.MenuUI.formatPrice(item.preco);

    updateCarousel(els);
    els.productBackdrop.hidden = false;
    syncModalLock(els);
  }

  function updateFeedbackStars(els, count) {
    state.feedbackStars = count;
    if (els.feedbackStars) {
      els.feedbackStars.querySelectorAll('.menu-star-btn').forEach((btn) => {
        const star = Number(btn.getAttribute('data-star') || 0);
        btn.classList.toggle('is-active', count > 0 && star <= count);
      });
    }
    if (els.feedbackStarsLabel) {
      els.feedbackStarsLabel.textContent = count > 0
        ? `${count} de 5 estrela${count > 1 ? 's' : ''}`
        : '0 de 5 estrelas';
    }
  }

  function renderProductPickerList(els, query) {
    if (!els.feedbackProductPickerList) return;
    const term = String(query || '').trim().toLowerCase();
    const filtered = state.itens.filter((prod) => {
      if (!term) return true;
      const nome = String(prod.nome || '').toLowerCase();
      const cat = String(prod.categoria || '').toLowerCase();
      return nome.includes(term) || cat.includes(term);
    });

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'menu-picker-empty';
      empty.textContent = 'Nenhum produto encontrado.';
      els.feedbackProductPickerList.replaceChildren(empty);
      return;
    }

    const nodes = filtered.map((prod) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-picker-item';

      const img = document.createElement('img');
      img.className = 'menu-picker-thumb';
      img.src = (Array.isArray(prod.imagens) && prod.imagens[0]) || '/assets/images/burger-brie-bacon.jpg';
      img.alt = prod.nome || 'Produto';

      const info = document.createElement('div');
      info.className = 'menu-picker-info';

      const name = document.createElement('span');
      name.className = 'menu-picker-name';
      name.textContent = prod.nome || 'Produto';

      const meta = document.createElement('span');
      meta.className = 'menu-picker-meta';
      meta.textContent = [prod.categoria, window.MenuUI.formatPrice(prod.preco)].filter(Boolean).join(' • ');

      info.append(name, meta);
      btn.append(img, info);
      btn.addEventListener('click', () => {
        openFeedbackModal(els, prod);
      });
      return btn;
    });

    els.feedbackProductPickerList.replaceChildren(...nodes);
  }

  function openFeedbackModal(els, item, options) {
    const opts = options || {};
    state.feedbackProduct = item || null;
    if (els.contactBackdrop) els.contactBackdrop.hidden = true;
    if (els.feedbackSuccessView) els.feedbackSuccessView.hidden = true;
    if (els.feedbackModalTitle) {
      els.feedbackModalTitle.textContent = opts.title || 'Avaliar Produto';
    }
    if (els.feedbackProductName) {
      els.feedbackProductName.textContent = item && item.nome ? item.nome : (opts.subtitle || '');
    }

    if (opts.pickProduct) {
      if (els.feedbackProductPicker) els.feedbackProductPicker.hidden = false;
      if (els.feedbackForm) els.feedbackForm.hidden = true;
      if (els.feedbackProductSearch) els.feedbackProductSearch.value = '';
      renderProductPickerList(els, '');
      els.feedbackBackdrop.hidden = false;
      syncModalLock(els);
      if (els.feedbackProductSearch) els.feedbackProductSearch.focus();
      return;
    }

    if (els.feedbackProductPicker) els.feedbackProductPicker.hidden = true;
    if (els.feedbackForm) {
      els.feedbackForm.reset();
      els.feedbackForm.hidden = false;
    }
    if (els.feedbackTipo && opts.defaultTipo) {
      els.feedbackTipo.value = opts.defaultTipo;
    }
    updateFeedbackStars(els, 0);
    if (els.feedbackFormMsg) {
      els.feedbackFormMsg.hidden = true;
      els.feedbackFormMsg.textContent = '';
      els.feedbackFormMsg.className = 'menu-feedback-msg';
    }
    els.feedbackBackdrop.hidden = false;
    syncModalLock(els);
  }

  function applyBrPhoneMask(inputEl) {
    const digits = String(inputEl.value || '').replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) {
      inputEl.value = digits.length ? `(${digits}` : '';
    } else if (digits.length <= 6) {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    } else if (digits.length <= 10) {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    } else {
      inputEl.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
  }

  function openPartnershipModal(els) {
    els.contactBackdrop.hidden = true;
    if (els.partnershipForm) {
      els.partnershipForm.reset();
      els.partnershipForm.hidden = false;
    }
    if (els.partnershipExtraLinks) {
      els.partnershipExtraLinks.replaceChildren();
    }
    if (els.partnershipSuccessView) {
      els.partnershipSuccessView.hidden = true;
    }
    if (els.partnershipFormMsg) {
      els.partnershipFormMsg.hidden = true;
      els.partnershipFormMsg.textContent = '';
      els.partnershipFormMsg.className = 'menu-feedback-msg';
    }
    if (els.partnershipBackdrop) {
      els.partnershipBackdrop.hidden = false;
    }
    syncModalLock(els);
  }

  function addPartnershipExtraInput(els) {
    if (!els.partnershipExtraLinks) return;
    if (els.partnershipExtraLinks.children.length >= 5) return;
    const existingChooser = els.partnershipExtraLinks.querySelector('.menu-extra-chooser');
    if (existingChooser) return;

    const channels = [
      { value: 'TikTok', label: 'TikTok', placeholder: '@seutiktok' },
      { value: 'Kwai', label: 'Kwai', placeholder: '@seukwai' },
      { value: 'Site', label: 'Site', placeholder: 'https://seusite.com.br' },
      { value: 'YouTube', label: 'YouTube', placeholder: '@seucanal' }
    ];

    const chooser = document.createElement('div');
    chooser.className = 'menu-extra-chooser';

    channels.forEach((ch) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'menu-extra-choice-btn';
      pill.textContent = ch.label;
      pill.addEventListener('click', () => {
        const field = document.createElement('div');
        field.className = 'menu-feedback-label menu-extra-field';
        field.dataset.channel = ch.value;

        const title = document.createElement('span');
        title.textContent = ch.label;

        const row = document.createElement('div');
        row.className = 'menu-extra-link-row';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'menu-feedback-input';
        input.maxLength = 150;
        input.placeholder = ch.placeholder;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'menu-extra-remove-btn';
        removeBtn.setAttribute('aria-label', 'Remover campo');
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => field.remove());

        row.append(input, removeBtn);
        field.append(title, row);
        chooser.replaceWith(field);
        input.focus();
      });
      chooser.appendChild(pill);
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'menu-extra-remove-btn';
    cancelBtn.setAttribute('aria-label', 'Cancelar');
    cancelBtn.textContent = '×';
    cancelBtn.addEventListener('click', () => chooser.remove());
    chooser.appendChild(cancelBtn);

    els.partnershipExtraLinks.appendChild(chooser);
  }

  function openReservaModal(els) {
    els.contactBackdrop.hidden = true;
    if (els.reservaForm) {
      els.reservaForm.reset();
      els.reservaForm.hidden = false;
    }
    if (els.reservaData) {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      const todayStr = `${yyyy}-${mm}-${dd}`;
      els.reservaData.min = todayStr;
      els.reservaData.value = todayStr;
    }
    if (els.reservaSuccessView) els.reservaSuccessView.hidden = true;
    if (els.reservaFormMsg) {
      els.reservaFormMsg.hidden = true;
      els.reservaFormMsg.textContent = '';
      els.reservaFormMsg.className = 'menu-feedback-msg';
    }
    if (els.reservaBackdrop) els.reservaBackdrop.hidden = false;
    syncModalLock(els);
  }

  function closeModals(els) {
    els.productBackdrop.hidden = true;
    els.contactBackdrop.hidden = true;
    if (els.feedbackBackdrop) els.feedbackBackdrop.hidden = true;
    if (els.partnershipBackdrop) els.partnershipBackdrop.hidden = true;
    if (els.reservaBackdrop) els.reservaBackdrop.hidden = true;
    state.modalItem = null;
    syncModalLock(els);
  }

  function startSideSlideshow() {
    const slides = Array.from(document.querySelectorAll('#menuSidePhoto .menu-side-img'));
    if (slides.length === 0) return;
    let index = 0;
    slides[0].classList.add('is-active');
    if (slides.length <= 1) return;
    window.setInterval(() => {
      slides[index].classList.remove('is-active');
      index = (index + 1) % slides.length;
      slides[index].classList.add('is-active');
    }, 6000);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    startSideSlideshow();
    const els = getEls();
    if (!els.grid) return;

    window.MenuUI.renderContactLinks(els.contactList, {
      onOpenAvaliarProduto: () => openFeedbackModal(els, null, {
        title: 'Avaliar Produto',
        subtitle: 'Selecione o produto que deseja avaliar',
        pickProduct: true
      }),
      onOpenSugestoes: () => openFeedbackModal(els, null, {
        title: 'Sugestões',
        subtitle: 'Sua opinião ajuda a melhorar a THE BOSS',
        defaultTipo: 'Sugestão'
      }),
      onOpenReservas: () => openReservaModal(els),
      onOpenParcerias: () => openPartnershipModal(els)
    });

    if (els.feedbackProductSearch) {
      els.feedbackProductSearch.addEventListener('input', () => {
        renderProductPickerList(els, els.feedbackProductSearch.value);
      });
    }

    if (els.btnCloseReserva) {
      els.btnCloseReserva.addEventListener('click', () => closeModals(els));
    }
    if (els.reservaBackdrop) {
      els.reservaBackdrop.addEventListener('click', (e) => {
        if (e.target === els.reservaBackdrop) closeModals(els);
      });
    }
    if (els.btnReservaBackMenu) {
      els.btnReservaBackMenu.addEventListener('click', () => closeModals(els));
    }
    if (els.reservaTelefone) {
      els.reservaTelefone.addEventListener('input', () => applyBrPhoneMask(els.reservaTelefone));
    }
    if (els.reservaForm) {
      els.reservaForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = (els.reservaNome.value || '').trim();
        const telefone = (els.reservaTelefone.value || '').trim();
        const digits = telefone.replace(/\D/g, '');
        const dataVal = els.reservaData ? els.reservaData.value : '';
        const horario = els.reservaHorario ? els.reservaHorario.value : '19:00';
        const pessoas = Number(els.reservaPessoas ? els.reservaPessoas.value : 4);

        if (nome.length < 2) {
          els.reservaFormMsg.textContent = 'Informe seu nome completo.';
          els.reservaFormMsg.className = 'menu-feedback-msg is-error';
          els.reservaFormMsg.hidden = false;
          return;
        }
        if (digits.length < 10 || digits.length > 11) {
          els.reservaFormMsg.textContent = 'Informe um telefone válido com DDD.';
          els.reservaFormMsg.className = 'menu-feedback-msg is-error';
          els.reservaFormMsg.hidden = false;
          return;
        }
        if (!dataVal) {
          els.reservaFormMsg.textContent = 'Selecione a data da reserva.';
          els.reservaFormMsg.className = 'menu-feedback-msg is-error';
          els.reservaFormMsg.hidden = false;
          return;
        }

        els.btnSubmitReserva.disabled = true;
        els.reservaFormMsg.hidden = true;
        try {
          const res = await window.MenuService.submitReserva({
            website_url: els.reservaWebsite ? els.reservaWebsite.value : '',
            tipo: els.reservaTipo ? els.reservaTipo.value : 'Aniversário',
            nome,
            telefone,
            data: dataVal,
            horario,
            pessoas: Number.isFinite(pessoas) && pessoas >= 2 ? pessoas : 4,
            observacoes: (els.reservaObs.value || '').trim()
          });
          els.reservaForm.hidden = true;
          if (els.reservaSuccessCode && res && res.codigo) {
            els.reservaSuccessCode.textContent = `Reserva registrada (Código #${res.codigo}). Nossa equipe confirmará pelo WhatsApp.`;
          }
          if (els.reservaSuccessView) els.reservaSuccessView.hidden = false;
        } catch (err) {
          els.reservaFormMsg.textContent = err.message || 'Erro ao solicitar reserva.';
          els.reservaFormMsg.className = 'menu-feedback-msg is-error';
          els.reservaFormMsg.hidden = false;
        } finally {
          els.btnSubmitReserva.disabled = false;
        }
      });
    }

    if (els.btnClosePartnership) {
      els.btnClosePartnership.addEventListener('click', () => closeModals(els));
    }
    if (els.partnershipBackdrop) {
      els.partnershipBackdrop.addEventListener('click', (e) => {
        if (e.target === els.partnershipBackdrop) closeModals(els);
      });
    }
    if (els.btnPartnershipBackMenu) {
      els.btnPartnershipBackMenu.addEventListener('click', () => closeModals(els));
    }
    if (els.btnAddPartnershipExtra) {
      els.btnAddPartnershipExtra.addEventListener('click', () => addPartnershipExtraInput(els));
    }
    if (els.partnershipTelefone) {
      els.partnershipTelefone.addEventListener('input', () => applyBrPhoneMask(els.partnershipTelefone));
    }
    if (els.partnershipForm) {
      els.partnershipForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = (els.partnershipNome.value || '').trim();
        const telefone = (els.partnershipTelefone.value || '').trim();
        const digits = telefone.replace(/\D/g, '');
        const tipoParceria = els.partnershipTipo.value || 'Influencers';
        const instagram = (els.partnershipInstagram.value || '').trim();
        const descricao = (els.partnershipDescricao.value || '').trim();
        let tiktok = '';
        const extras = [];
        let missingChannel = false;

        if (els.partnershipExtraLinks) {
          Array.from(els.partnershipExtraLinks.querySelectorAll('.menu-extra-field')).forEach((field) => {
            const inp = field.querySelector('input');
            const ch = field.dataset.channel || '';
            const val = inp ? inp.value.trim() : '';
            if (ch && !val) missingChannel = true;
            if (ch && val) {
              if (ch === 'TikTok' && !tiktok) tiktok = val;
              extras.push(`${ch}: ${val}`);
            }
          });
        }

        if (missingChannel) {
          els.partnershipFormMsg.textContent = 'Preencha ou remova o canal adicionado antes de enviar.';
          els.partnershipFormMsg.className = 'menu-feedback-msg is-error';
          els.partnershipFormMsg.hidden = false;
          return;
        }

        if (!instagram && !tiktok && extras.length === 0) {
          els.partnershipFormMsg.textContent = 'Informe ao menos um perfil de rede social (Instagram ou outro canal).';
          els.partnershipFormMsg.className = 'menu-feedback-msg is-error';
          els.partnershipFormMsg.hidden = false;
          return;
        }

        if (nome.length < 2) {
          els.partnershipFormMsg.textContent = 'Informe seu nome ou empresa (mínimo 2 caracteres).';
          els.partnershipFormMsg.className = 'menu-feedback-msg is-error';
          els.partnershipFormMsg.hidden = false;
          return;
        }
        if (digits.length < 10 || digits.length > 11) {
          els.partnershipFormMsg.textContent = 'Informe um telefone válido com DDD (10 ou 11 dígitos).';
          els.partnershipFormMsg.className = 'menu-feedback-msg is-error';
          els.partnershipFormMsg.hidden = false;
          return;
        }
        if (descricao.length < 5) {
          els.partnershipFormMsg.textContent = 'Descreva sua proposta de parceria (mínimo 5 caracteres).';
          els.partnershipFormMsg.className = 'menu-feedback-msg is-error';
          els.partnershipFormMsg.hidden = false;
          return;
        }

        els.btnSubmitPartnership.disabled = true;
        els.partnershipFormMsg.hidden = true;
        try {
          const res = await window.MenuService.submitParceria({
            website_url: els.partnershipWebsite ? els.partnershipWebsite.value : '',
            nome,
            telefone,
            tipo_parceria: tipoParceria,
            instagram,
            tiktok,
            outros_links: extras,
            descricao,
            origem: 'Cardápio'
          });
          els.partnershipForm.hidden = true;
          if (els.partnershipSuccessCode && res && res.codigo) {
            els.partnershipSuccessCode.textContent = `Recebemos sua proposta (Código #${res.codigo}) e retornaremos em breve.`;
          }
          if (els.partnershipSuccessView) els.partnershipSuccessView.hidden = false;
        } catch (err) {
          els.partnershipFormMsg.textContent = err.message || 'Erro ao enviar proposta de parceria.';
          els.partnershipFormMsg.className = 'menu-feedback-msg is-error';
          els.partnershipFormMsg.hidden = false;
        } finally {
          els.btnSubmitPartnership.disabled = false;
        }
      });
    }

    els.btnFaleConosco.addEventListener('click', () => {
      els.contactBackdrop.hidden = false;
      syncModalLock(els);
    });

    if (els.btnCloseFeedback) {
      els.btnCloseFeedback.addEventListener('click', () => closeModals(els));
    }
    if (els.feedbackBackdrop) {
      els.feedbackBackdrop.addEventListener('click', (e) => {
        if (e.target === els.feedbackBackdrop) closeModals(els);
      });
    }
    if (els.feedbackStars) {
      els.feedbackStars.addEventListener('click', (e) => {
        const btn = e.target.closest('.menu-star-btn');
        if (!btn) return;
        const count = Number(btn.getAttribute('data-star') || 5);
        updateFeedbackStars(els, count);
      });
    }
    if (els.btnFeedbackBackMenu) {
      els.btnFeedbackBackMenu.addEventListener('click', () => closeModals(els));
    }
    if (els.feedbackContato) {
      els.feedbackContato.addEventListener('input', () => {
        const digits = els.feedbackContato.value.replace(/\D/g, '').slice(0, 11);
        if (digits.length <= 2) {
          els.feedbackContato.value = digits.length ? `(${digits}` : '';
        } else if (digits.length <= 6) {
          els.feedbackContato.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
        } else if (digits.length <= 10) {
          els.feedbackContato.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
        } else {
          els.feedbackContato.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
        }
      });
    }
    if (els.feedbackForm) {
      els.feedbackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.feedbackStars || state.feedbackStars < 1 || state.feedbackStars > 5) {
          els.feedbackFormMsg.textContent = 'Selecione uma avaliação de 1 a 5 estrelas.';
          els.feedbackFormMsg.className = 'menu-feedback-msg is-error';
          els.feedbackFormMsg.hidden = false;
          return;
        }
        const desc = (els.feedbackDescricao.value || '').trim();
        if (desc.length < 5) {
          els.feedbackFormMsg.textContent = 'Escreva sua avaliação (mínimo 5 caracteres).';
          els.feedbackFormMsg.className = 'menu-feedback-msg is-error';
          els.feedbackFormMsg.hidden = false;
          return;
        }
        const selectedProd = state.feedbackProduct || {};
        const productName = selectedProd && selectedProd.nome ? selectedProd.nome : '';
        const fullDesc = productName ? `[${productName}] ${desc}` : desc;
        els.btnSubmitFeedback.disabled = true;
        try {
          const prod = selectedProd;
          await window.MenuService.submitFeedback({
            tipo: els.feedbackTipo.value || 'Elogio',
            nome: (els.feedbackNome.value || '').trim(),
            contato: (els.feedbackContato.value || '').trim(),
            descricao: fullDesc,
            estrelasNum: state.feedbackStars || 5,
            origem: 'Cardápio',
            produto_id: prod.id || null,
            produto_nome: prod.nome || null,
            produto_categoria: prod.categoria || null,
            produto_subcategoria: prod.subcategoria || null
          });
          els.feedbackForm.hidden = true;
          if (els.feedbackSuccessView) els.feedbackSuccessView.hidden = false;
        } catch (err) {
          els.feedbackFormMsg.textContent = err.message || 'Erro ao enviar avaliação.';
          els.feedbackFormMsg.className = 'menu-feedback-msg is-error';
          els.feedbackFormMsg.hidden = false;
        } finally {
          els.btnSubmitFeedback.disabled = false;
        }
      });
    }

    if (els.btnProductModalHeart) {
      els.btnProductModalHeart.addEventListener('click', () => {
        const current = state.modalItem;
        if (!current) return;
        els.productBackdrop.hidden = true;
        openFeedbackModal(els, current);
      });
    }
    els.btnCloseProduct.addEventListener('click', () => closeModals(els));
    els.btnCloseContact.addEventListener('click', () => closeModals(els));

    els.productBackdrop.addEventListener('click', (e) => {
      if (e.target === els.productBackdrop) closeModals(els);
    });
    els.contactBackdrop.addEventListener('click', (e) => {
      if (e.target === els.contactBackdrop) closeModals(els);
    });

    els.btnPrev.addEventListener('click', () => {
      state.carouselIndex -= 1;
      updateCarousel(els);
    });
    els.btnNext.addEventListener('click', () => {
      state.carouselIndex += 1;
      updateCarousel(els);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModals(els);
    });

    try {
      const data = await window.MenuService.fetchMenu();
      state.itens = data.itens;
      const categoriesWithItems = new Set(state.itens.map((item) => item.categoria).filter(Boolean));
      state.categorias = data.categorias.filter((cat) => categoriesWithItems.has(cat.nome));
      renderAll(els);
    } catch (err) {
      window.MenuUI.renderStatus(els.grid, err.message || 'Não foi possível carregar o cardápio.');
    }
  });
})();
