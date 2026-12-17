'use strict';

(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_IMAGES = 5;

  const state = {
    categories: [],
    products: [],
    activeCategoryId: null,
    activeSubcategory: null,
    expandedCategoryIds: new Set(),
    statusFilter: 'all',
    searchTerm: '',
    searchOpen: false,
    filterOpen: false,
    editingProductId: null,
    draftImages: [],
    selectedImageIndex: 0,
    isSaving: false,
    isLoading: true,
    historicoItems: [],
    historySearchTerm: ''
  };

  // DOM
  const categoryTreeList = document.getElementById('categoryTreeList');
  const cardapioBreadcrumb = document.getElementById('cardapioBreadcrumb');
  const btnAddCategory = document.getElementById('btnAddCategory');
  const btnFilterToggle = document.getElementById('btnFilterToggle');
  const filterPopover = document.getElementById('filterPopover');
  const btnSearchToggle = document.getElementById('btnSearchToggle');
  const searchBoxWrap = document.getElementById('searchBoxWrap');
  const searchInput = document.getElementById('cardapioSearchInput');
  const btnNewProduct = document.getElementById('btnNewProduct');
  const productsGrid = document.getElementById('productsGrid');
  const productsEmpty = document.getElementById('productsEmpty');

  // Product modal DOM
  const productModalBackdrop = document.getElementById('productModalBackdrop');
  const productModalTitle = document.getElementById('productModalTitle');
  const btnCloseProductModal = document.getElementById('btnCloseProductModal');
  const btnCancelProductModal = document.getElementById('btnCancelProductModal');
  const btnDeleteProduct = document.getElementById('btnDeleteProduct');
  const btnSubmitProduct = document.getElementById('btnSubmitProduct');
  const productForm = document.getElementById('productForm');
  const productImageInput = document.getElementById('productImageInput');
  const productMainPreview = document.getElementById('productMainPreview');
  const productThumbsRow = document.getElementById('productThumbsRow');
  const prodNome = document.getElementById('prodNome');
  const prodCategoria = document.getElementById('prodCategoria');
  const prodSubcategoria = document.getElementById('prodSubcategoria');
  const prodPreco = document.getElementById('prodPreco');
  const prodDescricao = document.getElementById('prodDescricao');
  // DOM references
  const prodDestaque = document.getElementById('prodDestaque');
  const prodOculto = document.getElementById('prodOculto');
  const prodPromocional = document.getElementById('prodPromocional');
  const productFormError = document.getElementById('productFormError');

  // History drawer DOM
  const btnOpenHistoryDrawer = document.getElementById('btnOpenHistoryDrawer');
  const historyDrawerBackdrop = document.getElementById('historyDrawerBackdrop');
  const btnCloseHistoryDrawer = document.getElementById('btnCloseHistoryDrawer');
  const historySearchInput = document.getElementById('historySearchInput');
  const historyList = document.getElementById('historyList');

  function syncGlobalModalLock() {
    const anyOpen = Boolean(document.querySelector('.modal-backdrop.is-open, .drawer-backdrop.is-open'));
    document.documentElement.classList.toggle('has-modal-open', anyOpen);
    document.body.classList.toggle('has-modal-open', anyOpen);
    const shell = document.querySelector('.painel-shell');
    if (shell) {
      if (anyOpen) shell.setAttribute('inert', '');
      else shell.removeAttribute('inert');
    }
  }

  function openModal(backdrop) {
    backdrop.classList.add('is-open');
    syncGlobalModalLock();
  }

  function closeModal(backdrop) {
    backdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  function createSvgIcon(paths, viewBox) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox || '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach((def) => {
      const el = document.createElementNS(SVG_NS, def.tag);
      Object.entries(def.attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    });
    return svg;
  }

  function createStarIcon() {
    return createSvgIcon([
      {
        tag: 'polygon',
        attrs: { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }
      }
    ]);
  }

  function createTagIcon() {
    return createSvgIcon([
      {
        tag: 'path',
        attrs: { d: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z' }
      },
      { tag: 'line', attrs: { x1: 7, y1: 7, x2: 7.01, y2: 7 } }
    ]);
  }

  function createEyeOffIcon() {
    return createSvgIcon([
      {
        tag: 'path',
        attrs: { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24' }
      },
      { tag: 'line', attrs: { x1: 1, y1: 1, x2: 23, y2: 23 } }
    ]);
  }

  function createImagePlaceholderIcon() {
    return createSvgIcon([
      { tag: 'rect', attrs: { x: 3, y: 3, width: 18, height: 18, rx: 2, ry: 2 } },
      { tag: 'circle', attrs: { cx: 8.5, cy: 8.5, r: 1.5 } },
      { tag: 'polyline', attrs: { points: '21 15 16 10 5 21' } }
    ]);
  }

  function createPlusIcon() {
    return createSvgIcon([
      { tag: 'line', attrs: { x1: 12, y1: 5, x2: 12, y2: 19 } },
      { tag: 'line', attrs: { x1: 5, y1: 12, x2: 19, y2: 12 } }
    ]);
  }

  function createMoreDotsIcon() {
    return createSvgIcon([
      { tag: 'circle', attrs: { cx: 12, cy: 5, r: 1.5, fill: 'currentColor', stroke: 'none' } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 1.5, fill: 'currentColor', stroke: 'none' } },
      { tag: 'circle', attrs: { cx: 12, cy: 19, r: 1.5, fill: 'currentColor', stroke: 'none' } }
    ]);
  }

  let activeTreeMenu = null;

  function closeTreeMenu() {
    if (activeTreeMenu) {
      activeTreeMenu.remove();
      activeTreeMenu = null;
    }
  }

  function openTreeMenu(anchorEl, onEdit, onDelete, onAddSub) {
    const wasSame = activeTreeMenu && activeTreeMenu._anchor === anchorEl;
    closeTreeMenu();
    if (wasSame) return;

    const menu = document.createElement('div');
    menu.className = 'cardapio-tree-menu';
    menu.setAttribute('role', 'menu');
    menu._anchor = anchorEl;

    if (typeof onAddSub === 'function') {
      const addSubMenuBtn = document.createElement('button');
      addSubMenuBtn.type = 'button';
      addSubMenuBtn.className = 'cardapio-tree-menu-item';
      addSubMenuBtn.setAttribute('role', 'menuitem');
      addSubMenuBtn.textContent = 'Nova Sub';
      addSubMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeTreeMenu();
        onAddSub();
      });
      menu.appendChild(addSubMenuBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'cardapio-tree-menu-item';
    editBtn.setAttribute('role', 'menuitem');
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTreeMenu();
      onEdit();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'cardapio-tree-menu-item is-danger';
    delBtn.setAttribute('role', 'menuitem');
    delBtn.textContent = 'Deletar';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTreeMenu();
      onDelete();
    });

    menu.append(editBtn, delBtn);
    document.body.appendChild(menu);

    const rect = anchorEl.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const top = Math.min(window.innerHeight - menuRect.height - 8, rect.bottom + 4);
    const left = Math.min(window.innerWidth - menuRect.width - 8, rect.left);
    menu.style.top = top + 'px';
    menu.style.left = left + 'px';

    activeTreeMenu = menu;
  }

  function createInlineMoreButton(label, onEdit, onDelete, onAddSub) {
    const moreBtn = document.createElement('span');
    moreBtn.className = 'cardapio-tree-edit-btn';
    moreBtn.setAttribute('role', 'button');
    moreBtn.setAttribute('tabindex', '0');
    moreBtn.title = label;
    moreBtn.setAttribute('aria-label', label);
    moreBtn.appendChild(createMoreDotsIcon());

    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      openTreeMenu(moreBtn, onEdit, onDelete, onAddSub);
    });

    moreBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.stopPropagation();
        e.preventDefault();
        openTreeMenu(moreBtn, onEdit, onDelete, onAddSub);
      }
    });

    return moreBtn;
  }

  function formatPriceBRL(value) {
    const num = Number(value) || 0;
    return 'R$ ' + num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatPriceInputValue(value) {
    const num = Number(value) || 0;
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function parsePriceInput(raw) {
    const cleaned = String(raw || '').replace(/[^\d,]/g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function maskPriceInput(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    const num = parseInt(digits, 10) / 100;
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function getActiveCategory() {
    return state.categories.find((c) => c.id === state.activeCategoryId) || state.categories[0];
  }

  function showToast(message, type) {
    if (window.BossToast && typeof window.BossToast.show === 'function') {
      window.BossToast.show(message, type || 'success');
    }
  }

  function getDefaultSubcategory(cat) {
    if (!cat || !Array.isArray(cat.subcategories) || cat.subcategories.length === 0) {
      return null;
    }
    return cat.subcategories[0];
  }

  function updateBreadcrumb() {
    const activeCat = getActiveCategory();
    if (!activeCat) {
      cardapioBreadcrumb.textContent = state.isLoading ? 'Carregando...' : 'Cardápio';
      return;
    }
    cardapioBreadcrumb.textContent = state.activeSubcategory
      ? activeCat.name + ' • ' + state.activeSubcategory
      : activeCat.name;
  }

  function getCategoryCount(categoryId) {
    return state.products.filter((p) => p.categoryId === categoryId).length;
  }

  function getSubcategoryCount(categoryId, subcategory) {
    return state.products.filter((p) => p.categoryId === categoryId && p.subcategory === subcategory).length;
  }

  function buildSubItem(label, count, isActive, onClick, onRename, onDelete) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cardapio-tree-sub' + (isActive ? ' is-active' : '');
    btn.setAttribute('role', 'treeitem');
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');

    const text = document.createElement('span');
    text.className = 'cardapio-tree-sub-label';
    text.textContent = label;

    const right = document.createElement('span');
    right.className = 'cardapio-tree-sub-right';

    if (isActive) {
      const dot = document.createElement('span');
      dot.className = 'cardapio-tree-dot';
      dot.setAttribute('aria-hidden', 'true');
      right.appendChild(dot);
    }

    const countBadge = document.createElement('span');
    countBadge.className = 'cardapio-tree-count';
    countBadge.textContent = String(count);
    right.appendChild(countBadge);

    if (typeof onRename === 'function' && typeof onDelete === 'function') {
      right.appendChild(
        createInlineMoreButton('Opções da subcategoria', () => onRename(btn), onDelete)
      );
    }

    btn.append(text, right);
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderCategoryTree() {
    categoryTreeList.replaceChildren();

    state.categories.forEach((cat) => {
      const isActiveCat = cat.id === state.activeCategoryId;
      const isExpanded = state.expandedCategoryIds.has(cat.id);
      const catCount = getCategoryCount(cat.id);
      const group = document.createElement('div');
      group.className = 'cardapio-tree-group';
      group.dataset.catId = cat.id;

      const catBtn = document.createElement('button');
      catBtn.type = 'button';
      catBtn.className = 'cardapio-tree-cat' + (isActiveCat ? ' is-active' : '');
      catBtn.setAttribute('role', 'treeitem');
      catBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');

      const mainSpan = document.createElement('span');
      mainSpan.className = 'cardapio-tree-cat-main';

      const caret = document.createElement('span');
      caret.className = 'cardapio-tree-caret';
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = isExpanded ? '▾' : '▸';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = cat.name;

      mainSpan.append(caret, nameSpan);

      const rightSpan = document.createElement('span');
      rightSpan.className = 'cardapio-tree-sub-right';

      const countSpan = document.createElement('span');
      countSpan.className = 'cardapio-tree-count';
      countSpan.textContent = String(catCount);

      const moreCatBtn = createInlineMoreButton(
        'Opções da categoria',
        () => startInlineRenameCategory(cat, catBtn),
        () => confirmDeleteCategory(cat),
        () => {
          state.expandedCategoryIds.add(cat.id);
          renderCategoryTree();
          const targetGroup = categoryTreeList.querySelector(`.cardapio-tree-group[data-cat-id="${cat.id}"]`);
          const targetSublist = targetGroup ? targetGroup.querySelector('.cardapio-tree-sublist') : null;
          if (targetSublist) {
            startInlineSubcategory(cat, targetSublist, null);
          }
        }
      );

      rightSpan.append(countSpan, moreCatBtn);
      catBtn.append(mainSpan, rightSpan);

      caret.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.expandedCategoryIds.has(cat.id)) {
          state.expandedCategoryIds.delete(cat.id);
        } else {
          state.expandedCategoryIds.add(cat.id);
        }
        renderCategoryTree();
      });

      catBtn.addEventListener('click', () => {
        if (state.activeCategoryId === cat.id) {
          if (state.expandedCategoryIds.has(cat.id)) {
            state.expandedCategoryIds.delete(cat.id);
          } else {
            state.expandedCategoryIds.add(cat.id);
          }
          renderCategoryTree();
          return;
        }
        state.activeCategoryId = cat.id;
        state.expandedCategoryIds.add(cat.id);
        resetFilters();
        renderCategoryTree();
        renderProducts();
      });

      catBtn.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        startInlineRenameCategory(cat, catBtn);
      });

      group.appendChild(catBtn);

      if (isExpanded) {
        const sublist = document.createElement('div');
        sublist.className = 'cardapio-tree-sublist';
        sublist.setAttribute('role', 'group');

        cat.subcategories.forEach((sub) => {
          const subCount = getSubcategoryCount(cat.id, sub);
          const subBtn = buildSubItem(
            sub,
            subCount,
            isActiveCat && state.activeSubcategory === sub,
            () => {
              if (state.activeCategoryId !== cat.id) {
                state.activeCategoryId = cat.id;
                resetFilters();
              }
              state.activeSubcategory = sub;
              renderCategoryTree();
              renderProducts();
            },
            (btnEl) => startInlineRenameSubcategory(cat, sub, btnEl),
            () => confirmDeleteSubcategory(cat, sub)
          );
          subBtn.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            startInlineRenameSubcategory(cat, sub, subBtn);
          });
          sublist.appendChild(subBtn);
        });

        group.appendChild(sublist);
      }

      categoryTreeList.appendChild(group);
    });

    updateBreadcrumb();
  }

  function getFilteredProducts() {
    const query = state.searchTerm.trim().toLowerCase();
    return state.products.filter((item) => {
      if (item.categoryId !== state.activeCategoryId) return false;
      if (state.activeSubcategory && item.subcategory !== state.activeSubcategory) return false;

      if (state.statusFilter === 'destaque' && !item.destaque) return false;
      if (state.statusFilter === 'promocional' && !item.promocional) return false;
      if (state.statusFilter === 'oculto' && !item.oculto) return false;

      if (query) {
        const hay = (item.name + ' ' + item.description + ' ' + item.subcategory).toLowerCase();
        if (!hay.includes(query)) return false;
      }

      return true;
    });
  }

  function buildProductCard(product) {
    const card = document.createElement('article');
    card.className = 'surface-card cardapio-card' + (product.oculto ? ' is-hidden-menu' : '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    const media = document.createElement('div');
    media.className = 'cardapio-card-media';

    if (product.images && product.images.length > 0) {
      const img = document.createElement('img');
      img.className = 'cardapio-card-img';
      img.src = product.images[0];
      img.alt = product.name;
      img.loading = 'lazy';
      media.appendChild(img);
    } else {
      const ph = document.createElement('div');
      ph.className = 'cardapio-card-placeholder';
      ph.appendChild(createImagePlaceholderIcon());
      media.appendChild(ph);
    }

    if (product.destaque || product.promocional || product.oculto) {
      const badges = document.createElement('div');
      badges.className = 'cardapio-card-badges';

      if (product.destaque) {
        const b = document.createElement('span');
        b.className = 'cardapio-badge-icon is-destaque';
        b.title = 'Destaque';
        b.appendChild(createStarIcon());
        badges.appendChild(b);
      }

      if (product.promocional) {
        const b = document.createElement('span');
        b.className = 'cardapio-badge-icon is-promo';
        b.title = 'Promocional';
        b.appendChild(createTagIcon());
        badges.appendChild(b);
      }

      if (product.oculto) {
        const b = document.createElement('span');
        b.className = 'cardapio-badge-icon is-oculto';
        b.title = 'Oculto do MENU';
        b.appendChild(createEyeOffIcon());
        badges.appendChild(b);
      }

      media.appendChild(badges);
    }

    const body = document.createElement('div');
    body.className = 'cardapio-card-body';

    if (product.subcategory) {
      const subBadge = document.createElement('span');
      subBadge.className = 'cardapio-card-sub';
      subBadge.textContent = product.subcategory;
      body.appendChild(subBadge);
    }

    const title = document.createElement('h3');
    title.className = 'cardapio-card-title';
    title.textContent = product.name;
    body.appendChild(title);

    const desc = document.createElement('p');
    desc.className = 'cardapio-card-desc';
    desc.textContent = product.description || 'Sem descrição cadastrada.';
    body.appendChild(desc);

    const footer = document.createElement('div');
    footer.className = 'cardapio-card-footer';

    const price = document.createElement('span');
    price.className = 'cardapio-card-price tabular';
    price.textContent = formatPriceBRL(product.price);
    footer.appendChild(price);

    if (product.oculto) {
      const hiddenTag = document.createElement('span');
      hiddenTag.className = 'cardapio-card-hidden-label';
      hiddenTag.textContent = 'Oculto';
      footer.appendChild(hiddenTag);
    }

    body.appendChild(footer);
    card.append(media, body);

    card.addEventListener('click', () => openProductModal(product));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProductModal(product);
      }
    });
    return card;
  }

  function renderProducts() {
    const items = getFilteredProducts();
    productsGrid.replaceChildren();

    if (items.length === 0) {
      productsGrid.classList.add('is-hidden');
      productsEmpty.classList.remove('is-hidden');
      return;
    }

    productsEmpty.classList.add('is-hidden');
    productsGrid.classList.remove('is-hidden');
    items.forEach((item) => {
      productsGrid.appendChild(buildProductCard(item));
    });
  }

  function resetFilters() {
    state.activeSubcategory = getDefaultSubcategory(getActiveCategory());
    state.statusFilter = 'all';
    state.searchTerm = '';
    searchInput.value = '';
    setSearchOpen(false);
    setFilterOpen(false);
    updateFilterUI();
  }

  // Filter popover
  function setFilterOpen(open) {
    state.filterOpen = open;
    filterPopover.classList.toggle('is-hidden', !open);
    btnFilterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function updateFilterUI() {
    btnFilterToggle.classList.toggle('has-filter', state.statusFilter !== 'all');
    filterPopover.querySelectorAll('.cardapio-filter-option').forEach((opt) => {
      opt.classList.toggle('is-active', opt.dataset.filter === state.statusFilter);
    });
  }

  // Search box
  function setSearchOpen(open) {
    state.searchOpen = open;
    searchBoxWrap.classList.toggle('is-open', open);
    btnSearchToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      searchInput.focus();
    }
  }

  // Product modal images
  function renderModalImages() {
    productMainPreview.replaceChildren();
    const activeIndex = state.draftImages[state.selectedImageIndex] ? state.selectedImageIndex : 0;
    const activeSrc = state.draftImages[activeIndex];

    if (activeSrc) {
      const img = document.createElement('img');
      img.src = activeSrc;
      img.alt = 'Pré-visualização do produto';
      productMainPreview.appendChild(img);

      const removeMainBtn = document.createElement('button');
      removeMainBtn.type = 'button';
      removeMainBtn.className = 'product-thumb-remove';
      removeMainBtn.setAttribute('aria-label', 'Remover imagem principal');
      removeMainBtn.textContent = '×';
      removeMainBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.draftImages.splice(activeIndex, 1);
        if (state.selectedImageIndex >= state.draftImages.length) {
          state.selectedImageIndex = Math.max(0, state.draftImages.length - 1);
        }
        renderModalImages();
      });
      productMainPreview.appendChild(removeMainBtn);

      if (activeIndex > 0) {
        const setCoverBtn = document.createElement('button');
        setCoverBtn.type = 'button';
        setCoverBtn.className = 'product-set-cover-btn';
        setCoverBtn.textContent = 'Definir capa';
        setCoverBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const [picked] = state.draftImages.splice(activeIndex, 1);
          state.draftImages.unshift(picked);
          state.selectedImageIndex = 0;
          renderModalImages();
        });
        productMainPreview.appendChild(setCoverBtn);
      }
    } else {
      const empty = document.createElement('div');
      empty.className = 'product-main-empty';
      empty.appendChild(createImagePlaceholderIcon());
      const span = document.createElement('span');
      span.textContent = 'Clique para enviar imagens';
      empty.appendChild(span);
      productMainPreview.appendChild(empty);
    }

    productThumbsRow.replaceChildren();
    for (let i = 0; i < MAX_IMAGES - 1; i++) {
      // Show slots for remaining images (plus ability to add when < MAX_IMAGES)
      // Specifically: slot index corresponds to images[i + 1] if main is 0, or if user has images, show all 4 extra slots
      const imgIndex = i + 1;
      const thumbSrc = state.draftImages[imgIndex];
      const slot = document.createElement('div');
      slot.className = 'product-thumb-slot' + (state.selectedImageIndex === imgIndex && thumbSrc ? ' is-selected' : '');
      slot.setAttribute('role', 'button');
      slot.setAttribute('tabindex', '0');

      if (thumbSrc) {
        const img = document.createElement('img');
        img.src = thumbSrc;
        img.alt = 'Imagem ' + (imgIndex + 1);
        slot.appendChild(img);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'product-thumb-remove';
        removeBtn.setAttribute('aria-label', 'Remover imagem');
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.draftImages.splice(imgIndex, 1);
          if (state.selectedImageIndex >= state.draftImages.length) {
            state.selectedImageIndex = Math.max(0, state.draftImages.length - 1);
          }
          renderModalImages();
        });
        slot.appendChild(removeBtn);

        slot.addEventListener('click', () => {
          state.selectedImageIndex = imgIndex;
          renderModalImages();
        });
      } else {
        slot.setAttribute('aria-label', 'Adicionar imagem');
        slot.appendChild(createPlusIcon());
        slot.addEventListener('click', () => {
          if (state.draftImages.length < MAX_IMAGES) {
            productImageInput.click();
          }
        });
      }

      productThumbsRow.appendChild(slot);
    }
  }

  function populateCategorySelect(selectedCatId) {
    prodCategoria.replaceChildren();
    state.categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      prodCategoria.appendChild(opt);
    });
    if (selectedCatId) {
      prodCategoria.value = selectedCatId;
    }
  }

  function populateSubcategorySelect(categoryId, selectedSub) {
    prodSubcategoria.replaceChildren();
    const cat = state.categories.find((c) => c.id === categoryId);
    const subs = cat ? cat.subcategories : [];

    if (subs.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Sem subcategoria';
      prodSubcategoria.appendChild(opt);
      return;
    }

    subs.forEach((sub) => {
      const opt = document.createElement('option');
      opt.value = sub;
      opt.textContent = sub;
      prodSubcategoria.appendChild(opt);
    });

    if (selectedSub && subs.includes(selectedSub)) {
      prodSubcategoria.value = selectedSub;
    }
  }

  function setFormError(el, msg) {
    if (!msg) {
      el.textContent = '';
      el.classList.add('is-hidden');
      return;
    }
    el.textContent = msg;
    el.classList.remove('is-hidden');
  }

  function openProductModal(product) {
    setFormError(productFormError, '');
    const isEdit = Boolean(product);
    state.editingProductId = isEdit ? product.id : null;

    productModalTitle.textContent = isEdit ? 'Editar Produto' : 'Novo Produto';
    btnSubmitProduct.textContent = isEdit ? 'Salvar' : 'Adicionar';
    btnDeleteProduct.classList.toggle('is-hidden', !isEdit);

    const targetCategoryId = isEdit ? product.categoryId : state.activeCategoryId;
    populateCategorySelect(targetCategoryId);

    const defaultSub = isEdit
      ? product.subcategory
      : (state.activeSubcategory !== 'all' ? state.activeSubcategory : '');
    populateSubcategorySelect(targetCategoryId, defaultSub);

    prodNome.value = isEdit ? product.name : '';
    prodPreco.value = isEdit ? formatPriceInputValue(product.price) : '0,00';
    prodDescricao.value = isEdit ? (product.description || '') : '';
    prodDestaque.checked = isEdit ? Boolean(product.destaque) : false;
    prodOculto.checked = isEdit ? Boolean(product.oculto) : false;
    prodPromocional.checked = isEdit ? Boolean(product.promocional) : false;

    state.draftImages = isEdit && Array.isArray(product.images) ? [...product.images] : [];
    state.selectedImageIndex = 0;
    renderModalImages();

    openModal(productModalBackdrop);
    prodNome.focus();
  }

  function mountInlineTreeInput(container, placeholder, onConfirm, onCancel, insertBeforeEl) {
    const existing = container.querySelector('.cardapio-tree-input');
    if (existing) {
      existing.focus();
      return;
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'cardapio-tree-input';
    input.maxLength = 40;
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);

    let finished = false;

    function cancel() {
      if (finished) return;
      finished = true;
      input.remove();
      if (typeof onCancel === 'function') onCancel();
    }

    function confirm() {
      if (finished) return;
      const value = input.value.trim();
      if (!value) {
        cancel();
        return;
      }
      if (onConfirm(value)) {
        finished = true;
      } else {
        input.select();
      }
    }

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    input.addEventListener('blur', () => {
      if (finished) return;
      const value = input.value.trim();
      if (!value || !onConfirm(value)) {
        cancel();
      } else {
        finished = true;
      }
    });

    if (insertBeforeEl) {
      container.insertBefore(input, insertBeforeEl);
    } else {
      container.appendChild(input);
    }
    input.focus();
  }

  function startInlineCategory() {
    mountInlineTreeInput(
      categoryTreeList,
      'Nova categoria...',
      (name) => {
        const duplicate = state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase());
        if (duplicate) return false;

        window.CardapioService.createCategory(name)
          .then((res) => {
            const newCat = res.category;
            state.categories.push(newCat);
            state.activeCategoryId = newCat.id;
            state.expandedCategoryIds.add(newCat.id);
            resetFilters();
            renderCategoryTree();
            renderProducts();
            showToast('Categoria criada com sucesso.');
          })
          .catch((err) => {
            showToast(err.message || 'Erro ao criar categoria.', 'error');
          });
        return true;
      }
    );
  }

  function startInlineSubcategory(targetCat, sublistEl, addSubBtn) {
    if (!targetCat) return;

    if (addSubBtn) addSubBtn.classList.add('is-hidden');

    mountInlineTreeInput(
      sublistEl,
      'Nova subcategoria...',
      (name) => {
        const duplicate = targetCat.subcategories.some((s) => s.toLowerCase() === name.toLowerCase());
        if (duplicate) return false;

        window.CardapioService.createSubcategory(targetCat.id, name)
          .then((res) => {
            const updatedCat = res.category;
            const idx = state.categories.findIndex((c) => c.id === updatedCat.id);
            if (idx !== -1) state.categories[idx] = updatedCat;
            state.activeCategoryId = updatedCat.id;
            state.expandedCategoryIds.add(updatedCat.id);
            state.activeSubcategory = name;
            renderCategoryTree();
            renderProducts();
            showToast('Subcategoria adicionada.');
          })
          .catch((err) => {
            showToast(err.message || 'Erro ao adicionar subcategoria.', 'error');
          });
        return true;
      },
      () => {
        if (addSubBtn) addSubBtn.classList.remove('is-hidden');
      },
      addSubBtn
    );
  }

  function mountInlineRenameInput(targetEl, currentName, placeholder, onConfirm) {
    const parent = targetEl.parentElement;
    if (!parent || parent.querySelector('.cardapio-tree-input')) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'cardapio-tree-input';
    input.maxLength = 40;
    input.value = currentName;
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);

    targetEl.classList.add('is-hidden');
    parent.insertBefore(input, targetEl);
    input.focus();
    input.select();

    let finished = false;

    function cancel() {
      if (finished) return;
      finished = true;
      input.remove();
      targetEl.classList.remove('is-hidden');
    }

    function confirm() {
      if (finished) return;
      const value = input.value.trim();
      if (!value || value === currentName) {
        cancel();
        return;
      }
      if (onConfirm(value)) {
        finished = true;
      } else {
        input.select();
      }
    }

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    input.addEventListener('blur', () => {
      if (finished) return;
      const value = input.value.trim();
      if (!value || value === currentName || !onConfirm(value)) {
        cancel();
      } else {
        finished = true;
      }
    });
  }

  function startInlineRenameCategory(cat, catBtn) {
    mountInlineRenameInput(catBtn, cat.name, 'Renomear categoria...', (newName) => {
      const duplicate = state.categories.some(
        (c) => c.id !== cat.id && c.name.toLowerCase() === newName.toLowerCase()
      );
      if (duplicate) return false;

      window.CardapioService.renameCategory(cat.id, newName)
        .then((res) => {
          const idx = state.categories.findIndex((c) => c.id === cat.id);
          if (idx !== -1) state.categories[idx] = res.category;
          renderCategoryTree();
          showToast('Categoria renomeada.');
        })
        .catch((err) => {
          renderCategoryTree();
          showToast(err.message || 'Erro ao renomear categoria.', 'error');
        });
      return true;
    });
  }

  function startInlineRenameSubcategory(cat, oldName, subBtn) {
    mountInlineRenameInput(subBtn, oldName, 'Renomear subcategoria...', (newName) => {
      const duplicate = cat.subcategories.some(
        (s) => s !== oldName && s.toLowerCase() === newName.toLowerCase()
      );
      if (duplicate) return false;

      window.CardapioService.renameSubcategory(cat.id, oldName, newName)
        .then((res) => {
          const idx = state.categories.findIndex((c) => c.id === cat.id);
          if (idx !== -1) state.categories[idx] = res.category;
          state.products.forEach((p) => {
            if (p.categoryId === cat.id && p.subcategory === oldName) {
              p.subcategory = newName;
            }
          });
          if (state.activeCategoryId === cat.id && state.activeSubcategory === oldName) {
            state.activeSubcategory = newName;
          }
          renderCategoryTree();
          renderProducts();
          showToast('Subcategoria renomeada.');
        })
        .catch((err) => {
          renderCategoryTree();
          showToast(err.message || 'Erro ao renomear subcategoria.', 'error');
        });
      return true;
    });
  }

  async function confirmDeleteCategory(cat) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir categoria',
      message: 'Deseja excluir a categoria "' + cat.name + '"?',
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.CardapioService.deleteCategory(cat.id);
      state.categories = state.categories.filter((c) => c.id !== cat.id);
      state.expandedCategoryIds.delete(cat.id);
      if (state.activeCategoryId === cat.id) {
        state.activeCategoryId = state.categories[0] ? state.categories[0].id : null;
        if (state.activeCategoryId) state.expandedCategoryIds.add(state.activeCategoryId);
        resetFilters();
      }
      renderCategoryTree();
      renderProducts();
      showToast('Categoria excluída.');
    } catch (err) {
      showToast(err.message || 'Não foi possível excluir a categoria.', 'error');
    }
  }

  async function confirmDeleteSubcategory(cat, subName) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir subcategoria',
      message: 'Deseja excluir a subcategoria "' + subName + '" de "' + cat.name + '"?',
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    try {
      const res = await window.CardapioService.deleteSubcategory(cat.id, subName);
      const idx = state.categories.findIndex((c) => c.id === cat.id);
      if (idx !== -1 && res.category) state.categories[idx] = res.category;
      state.products.forEach((p) => {
        if (p.categoryId === cat.id && p.subcategory === subName) {
          p.subcategory = '';
        }
      });
      if (state.activeCategoryId === cat.id && state.activeSubcategory === subName) {
        state.activeSubcategory = getDefaultSubcategory(res.category || cat);
      }
      renderCategoryTree();
      renderProducts();
      showToast('Subcategoria excluída.');
    } catch (err) {
      showToast(err.message || 'Não foi possível excluir a subcategoria.', 'error');
    }
  }

  // Event listeners
  btnAddCategory.addEventListener('click', startInlineCategory);
  btnNewProduct.addEventListener('click', () => openProductModal(null));

  btnFilterToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setFilterOpen(!state.filterOpen);
  });

  filterPopover.querySelectorAll('.cardapio-filter-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      state.statusFilter = opt.dataset.filter || 'all';
      updateFilterUI();
      setFilterOpen(false);
      renderProducts();
    });
  });

  document.addEventListener('click', (e) => {
    if (state.filterOpen && !filterPopover.contains(e.target) && e.target !== btnFilterToggle) {
      setFilterOpen(false);
    }
    if (activeTreeMenu && !activeTreeMenu.contains(e.target)) {
      closeTreeMenu();
    }
  });

  btnSearchToggle.addEventListener('click', () => {
    const next = !state.searchOpen;
    setSearchOpen(next);
    if (!next && state.searchTerm) {
      state.searchTerm = '';
      searchInput.value = '';
      renderProducts();
    }
  });

  searchInput.addEventListener('input', () => {
    state.searchTerm = searchInput.value;
    renderProducts();
  });

  prodCategoria.addEventListener('change', () => {
    populateSubcategorySelect(prodCategoria.value, '');
  });

  prodPreco.addEventListener('input', () => {
    prodPreco.value = maskPriceInput(prodPreco.value);
  });

  productMainPreview.addEventListener('click', () => {
    if (state.draftImages.length < MAX_IMAGES) {
      productImageInput.click();
    }
  });

  productMainPreview.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (state.draftImages.length < MAX_IMAGES) {
        productImageInput.click();
      }
    }
  });

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        try {
          const MAX_DIM = 1200;
          let { width, height } = img;
          if (width > MAX_DIM || height > MAX_DIM) {
            if (width >= height) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            } else {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          let dataUrl = canvas.toDataURL('image/webp', 0.82);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Não foi possível ler a imagem selecionada.'));
      };

      img.src = objectUrl;
    });
  }

  productImageInput.addEventListener('change', async () => {
    const files = Array.from(productImageInput.files || []);
    productImageInput.value = '';
    if (files.length === 0) return;

    const remaining = MAX_IMAGES - state.draftImages.length;
    const toRead = files.slice(0, Math.max(0, remaining)).filter((f) => f.type.startsWith('image/'));
    if (toRead.length === 0) return;

    for (const file of toRead) {
      if (state.draftImages.length >= MAX_IMAGES) break;
      try {
        const compressedDataUrl = await compressImageFile(file);
        state.draftImages.push(compressedDataUrl);
        state.selectedImageIndex = state.draftImages.length - 1;
        renderModalImages();
      } catch (err) {
        showToast(err.message || 'Erro ao processar imagem.', 'error');
      }
    }
  });

  productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.isSaving) return;

    const name = prodNome.value.trim();
    const categoryId = prodCategoria.value;
    const subcategory = prodSubcategoria.value;
    const price = parsePriceInput(prodPreco.value);
    const description = prodDescricao.value.trim();

    if (!name) {
      setFormError(productFormError, 'Informe o nome do produto.');
      prodNome.focus();
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setFormError(productFormError, 'Informe um preço válido maior que zero.');
      prodPreco.focus();
      return;
    }

    const payload = {
      name,
      categoryId,
      subcategory,
      price,
      description,
      images: [...state.draftImages],
      destaque: prodDestaque.checked,
      oculto: prodOculto.checked,
      promocional: prodPromocional.checked
    };

    state.isSaving = true;
    btnSubmitProduct.disabled = true;
    btnSubmitProduct.textContent = 'Salvando...';
    setFormError(productFormError, '');

    try {
      if (state.editingProductId) {
        const res = await window.CardapioService.updateProduct({
          id: state.editingProductId,
          ...payload
        });
        const idx = state.products.findIndex((p) => p.id === state.editingProductId);
        if (idx !== -1) {
          state.products[idx] = res.product;
        }
        showToast('Produto atualizado.');
      } else {
        const res = await window.CardapioService.createProduct(payload);
        state.products.unshift(res.product);
        showToast('Produto adicionado ao cardápio.');
      }

      state.activeCategoryId = categoryId;
      state.expandedCategoryIds.add(categoryId);
      if (state.activeSubcategory !== 'all' && state.activeSubcategory !== subcategory) {
        state.activeSubcategory = 'all';
      }

      closeModal(productModalBackdrop);
      renderCategoryTree();
      renderProducts();
    } catch (err) {
      setFormError(productFormError, err.message || 'Erro ao salvar produto.');
    } finally {
      state.isSaving = false;
      btnSubmitProduct.disabled = false;
      btnSubmitProduct.textContent = state.editingProductId ? 'Salvar' : 'Adicionar';
    }
  });

  btnDeleteProduct.addEventListener('click', async () => {
    if (state.isSaving) return;
    const product = state.products.find((p) => p.id === state.editingProductId);
    if (!product) return;

    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir produto',
      message: 'Deseja excluir "' + product.name + '" do cardápio?',
      confirmLabel: 'Excluir',
      danger: true
    });

    if (!confirmed) return;

    state.isSaving = true;
    btnDeleteProduct.disabled = true;

    try {
      await window.CardapioService.deleteProduct(product.id);
      state.products = state.products.filter((p) => p.id !== product.id);
      closeModal(productModalBackdrop);
      renderCategoryTree();
      renderProducts();
      showToast('Produto excluído.');
    } catch (err) {
      setFormError(productFormError, err.message || 'Erro ao excluir produto.');
    } finally {
      state.isSaving = false;
      btnDeleteProduct.disabled = false;
    }
  });

  // Close modal handlers
  btnCloseProductModal.addEventListener('click', () => closeModal(productModalBackdrop));
  btnCancelProductModal.addEventListener('click', () => closeModal(productModalBackdrop));
  productModalBackdrop.addEventListener('click', (e) => {
    if (e.target === productModalBackdrop) closeModal(productModalBackdrop);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (activeTreeMenu) {
      closeTreeMenu();
      return;
    }
    if (state.filterOpen) {
      setFilterOpen(false);
      return;
    }
    if (historyDrawerBackdrop && historyDrawerBackdrop.classList.contains('is-open')) {
      closeHistoryDrawer();
      return;
    }
    if (productModalBackdrop.classList.contains('is-open')) {
      closeModal(productModalBackdrop);
    }
  });

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function renderHistoryList() {
    if (!historyList) return;
    const query = state.historySearchTerm.trim().toLowerCase();
    const filtered = state.historicoItems.filter((entry) => {
      if (!query) return true;
      return [
        entry.acao,
        entry.itemNome,
        entry.categoriaNome,
        entry.detalhe,
        entry.usuarioNome,
        entry.usuarioEmail
      ].join(' ').toLowerCase().includes(query);
    });

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = state.historySearchTerm.trim()
        ? 'Nenhum registro encontrado para esta busca.'
        : 'Nenhuma ação registrada ainda.';
      historyList.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((entry) => {
      const card = document.createElement('div');
      card.className = 'history-item';

      const top = document.createElement('div');
      top.className = 'history-item-top';

      const titleEl = document.createElement('span');
      titleEl.className = 'history-cupom-name';
      const labelText = entry.itemNome ? `${entry.acao} | ${entry.itemNome}` : entry.acao;
      titleEl.textContent = labelText;
      titleEl.title = labelText;

      const dateEl = document.createElement('span');
      dateEl.className = 'history-date tabular';
      dateEl.textContent = entry.criadoEm;

      top.append(titleEl, dateEl);

      const recipientEl = document.createElement('span');
      recipientEl.className = 'history-recipient tabular';
      const localLabel = entry.categoriaNome || 'Cardápio';
      recipientEl.textContent = entry.detalhe ? `${localLabel} | ${entry.detalhe}` : localLabel;

      const actorEl = document.createElement('span');
      actorEl.className = 'history-actor';
      const actor = entry.usuarioNome || entry.usuarioEmail || 'Sistema';
      actorEl.textContent = `Resp.: ${actor}`;

      card.append(top, recipientEl, actorEl);
      fragment.appendChild(card);
    });

    historyList.replaceChildren(fragment);
  }

  async function loadCardapioHistorico() {
    try {
      const payload = await window.CardapioService.fetchHistorico();
      if (!Array.isArray(payload.items)) return;

      state.historicoItems = payload.items.map((h) => {
        let criadoEm = '--/--/---- • --:--';
        if (h.criado_em) {
          const d = new Date(h.criado_em);
          if (!Number.isNaN(d.getTime())) {
            criadoEm = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} • ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
          }
        }
        return {
          id: h.id,
          itemNome: h.item_nome || '',
          categoriaNome: h.categoria_nome || '',
          acao: h.acao || 'Atualizado',
          detalhe: h.detalhe || '',
          usuarioNome: h.usuario_nome || '',
          usuarioEmail: h.usuario_email || '',
          criadoEm
        };
      });
      renderHistoryList();
    } catch {
      // Silencioso
    }
  }

  function openHistoryDrawer() {
    if (!historyDrawerBackdrop) return;
    state.historySearchTerm = '';
    if (historySearchInput) historySearchInput.value = '';
    renderHistoryList();
    loadCardapioHistorico();
    historyDrawerBackdrop.classList.add('is-open');
    syncGlobalModalLock();
    if (historySearchInput) historySearchInput.focus();
  }

  function closeHistoryDrawer() {
    if (!historyDrawerBackdrop) return;
    historyDrawerBackdrop.classList.remove('is-open');
    syncGlobalModalLock();
  }

  if (btnOpenHistoryDrawer) btnOpenHistoryDrawer.addEventListener('click', openHistoryDrawer);
  if (btnCloseHistoryDrawer) btnCloseHistoryDrawer.addEventListener('click', closeHistoryDrawer);

  const btnCopyMenuLink = document.getElementById('btnCopyMenuLink');
  if (btnCopyMenuLink) {
    btnCopyMenuLink.addEventListener('click', async () => {
      const menuUrl = `${window.location.origin}/menu`;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(menuUrl);
        } else {
          const temp = document.createElement('textarea');
          temp.value = menuUrl;
          temp.setAttribute('readonly', '');
          temp.style.position = 'fixed';
          temp.style.opacity = '0';
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          document.body.removeChild(temp);
        }
        showToast('Link do menu copiado!');
      } catch {
        showToast('Não foi possível copiar o link.', 'error');
      }
    });
  }
  if (historyDrawerBackdrop) {
    historyDrawerBackdrop.addEventListener('click', (e) => {
      if (e.target === historyDrawerBackdrop) closeHistoryDrawer();
    });
  }
  if (historySearchInput) {
    historySearchInput.addEventListener('input', (e) => {
      state.historySearchTerm = e.target.value;
      renderHistoryList();
    });
  }

  function applyServerData(data) {
    state.isLoading = false;
    state.categories = Array.isArray(data.categories) ? data.categories : [];
    state.products = Array.isArray(data.products) ? data.products : [];

    if (state.categories.length > 0) {
      const exists = state.categories.some((c) => c.id === state.activeCategoryId);
      if (!exists) {
        state.activeCategoryId = state.categories[0].id;
      }
      if (state.expandedCategoryIds.size === 0 && state.activeCategoryId) {
        state.expandedCategoryIds.add(state.activeCategoryId);
      }
      const activeCat = getActiveCategory();
      if (!activeCat || !Array.isArray(activeCat.subcategories) || !activeCat.subcategories.includes(state.activeSubcategory)) {
        state.activeSubcategory = getDefaultSubcategory(activeCat);
      }
    } else {
      state.activeCategoryId = null;
      state.activeSubcategory = null;
    }

    renderCategoryTree();
    updateFilterUI();
    renderProducts();
  }

  // Init
  updateBreadcrumb();
  updateFilterUI();
  window.CardapioService.subscribeList({
    onData: applyServerData,
    onError: (err) => {
      state.isLoading = false;
      renderCategoryTree();
      renderProducts();
      showToast(err.message || 'Não foi possível carregar o cardápio.', 'error');
    }
  });
})();
