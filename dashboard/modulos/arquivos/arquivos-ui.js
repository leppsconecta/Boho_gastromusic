(function initArquivosUi() {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function createSvgIcon(paths) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const def of paths) {
      const el = document.createElementNS(SVG_NS, def.tag);
      for (const [k, v] of Object.entries(def.attrs)) {
        el.setAttribute(k, v);
      }
      svg.appendChild(el);
    }
    return svg;
  }

  function formatBytes(bytes) {
    const num = Number(bytes) || 0;
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1).replace('.', ',')} KB`;
    return `${(num / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${date} ${time}`;
  }

  function getFileExtension(file) {
    const raw = String(file?.nome_original || file?.nome || '').trim();
    const dot = raw.lastIndexOf('.');
    if (dot !== -1 && dot < raw.length - 1) {
      return raw.slice(dot + 1).toUpperCase().slice(0, 6);
    }
    const mime = String(file?.mime_type || '').toLowerCase();
    if (mime.includes('pdf')) return 'PDF';
    if (mime.includes('word')) return 'DOCX';
    if (mime.includes('sheet') || mime.includes('excel')) return 'XLSX';
    if (mime.includes('presentation') || mime.includes('powerpoint')) return 'PPTX';
    if (mime.includes('zip')) return 'ZIP';
    if (mime.includes('csv')) return 'CSV';
    if (mime.includes('text/plain')) return 'TXT';
    return 'ARQ';
  }

  function activateInlineRename(nameEl, currentName, onCommit, onCancel) {
    if (!nameEl || nameEl.dataset.editing === '1') return;
    nameEl.dataset.editing = '1';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'arquivo-inline-input';
    input.value = currentName;
    input.maxLength = 120;
    input.setAttribute('aria-label', 'Editar nome');

    nameEl.replaceChildren(input);
    input.focus();
    input.select();

    let finished = false;
    const cleanup = () => {
      nameEl.dataset.editing = '0';
    };

    const commit = async () => {
      if (finished) return;
      finished = true;
      const nextName = input.value.trim();
      cleanup();
      if (!nextName || nextName === currentName) {
        nameEl.textContent = currentName;
        if (typeof onCancel === 'function') onCancel();
        return;
      }
      nameEl.textContent = nextName;
      try {
        await onCommit(nextName);
      } catch {
        nameEl.textContent = currentName;
      }
    };

    const cancel = () => {
      if (finished) return;
      finished = true;
      cleanup();
      nameEl.textContent = currentName;
      if (typeof onCancel === 'function') onCancel();
    };

    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('dblclick', (e) => e.stopPropagation());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }
    });
    input.addEventListener('blur', () => {
      commit();
    });
  }

  function buildUploadTile(onUploadClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'arquivo-upload-tile';
    btn.id = 'btnUploadTile';
    btn.title = 'Enviar arquivos';
    btn.appendChild(
      createSvgIcon([
        { tag: 'path', attrs: { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' } },
        { tag: 'polyline', attrs: { points: '17 8 12 3 7 8' } },
        { tag: 'line', attrs: { x1: '12', y1: '3', x2: '12', y2: '15' } }
      ])
    );
    const label = document.createElement('span');
    label.textContent = 'Enviar arquivo';
    btn.appendChild(label);
    btn.addEventListener('click', () => {
      if (typeof onUploadClick === 'function') onUploadClick();
    });
    return btn;
  }

  function renderFiles(listEl, files, selectedIds, handlers) {
    if (!listEl) return;
    const uploadTile = buildUploadTile(handlers.onTriggerUpload);

    const cards = files.map((file) => {
      const card = document.createElement('div');
      card.className = `arquivo-file-card${selectedIds.has(file.id) ? ' is-selected' : ''}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.dataset.fileId = file.id;

      const check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'arquivo-file-check';
      check.checked = selectedIds.has(file.id);
      check.setAttribute('aria-label', `Selecionar ${file.nome}`);
      check.addEventListener('click', (e) => e.stopPropagation());
      check.addEventListener('change', () => handlers.onToggleSelect(file.id, check.checked));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'arquivo-file-delete';
      delBtn.title = 'Excluir arquivo';
      delBtn.setAttribute('aria-label', `Excluir ${file.nome}`);
      delBtn.appendChild(
        createSvgIcon([
          { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
          { tag: 'path', attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' } },
          { tag: 'path', attrs: { d: 'M10 11v6' } },
          { tag: 'path', attrs: { d: 'M14 11v6' } }
        ])
      );
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handlers.onDeleteFile(file);
      });

      const thumb = document.createElement('div');
      thumb.className = 'arquivo-file-thumb';
      const mime = String(file.mime_type || '').toLowerCase();
      const ext = getFileExtension(file);

      if (mime.startsWith('image/')) {
        const img = document.createElement('img');
        img.src = file.url;
        img.alt = file.nome || 'Miniatura';
        img.loading = 'lazy';
        img.className = 'arquivo-file-thumb-img';
        thumb.appendChild(img);
      } else {
        const docBadge = document.createElement('div');
        docBadge.className = 'arquivo-file-thumb-doc';
        docBadge.appendChild(
          createSvgIcon([
            { tag: 'path', attrs: { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' } },
            { tag: 'polyline', attrs: { points: '14 2 14 8 20 8' } }
          ])
        );
        const extPill = document.createElement('span');
        extPill.className = 'arquivo-file-ext-pill';
        extPill.textContent = ext;
        docBadge.appendChild(extPill);
        thumb.appendChild(docBadge);
      }

      const info = document.createElement('div');
      info.className = 'arquivo-file-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'arquivo-file-name';
      nameEl.textContent = file.nome;
      nameEl.title = file.nome;
      nameEl.addEventListener('click', (e) => e.stopPropagation());
      nameEl.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        activateInlineRename(nameEl, file.nome, async (nextName) => {
          await handlers.onRenameFile(file, nextName);
        });
      });

      const metaEl = document.createElement('span');
      metaEl.className = 'arquivo-file-meta';
      metaEl.textContent = `${formatDateTime(file.created_at)} • ${ext}`;

      info.append(nameEl, metaEl);
      card.append(check, delBtn, thumb, info);

      card.addEventListener('click', () => {
        if (nameEl.dataset.editing === '1') return;
        handlers.onPreviewFile(file);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && document.activeElement === card) {
          handlers.onPreviewFile(file);
        }
      });

      return card;
    });

    listEl.replaceChildren(uploadTile, ...cards);
  }

  function createTreeMoreButton(label, onRename, onDelete) {
    const moreBtn = document.createElement('span');
    moreBtn.className = 'cardapio-tree-edit-btn';
    moreBtn.setAttribute('role', 'button');
    moreBtn.setAttribute('tabindex', '0');
    moreBtn.title = label;
    moreBtn.setAttribute('aria-label', label);
    moreBtn.appendChild(
      createSvgIcon([
        { tag: 'circle', attrs: { cx: '12', cy: '5', r: '1.5' } },
        { tag: 'circle', attrs: { cx: '12', cy: '12', r: '1.5' } },
        { tag: 'circle', attrs: { cx: '12', cy: '19', r: '1.5' } }
      ])
    );

    const openMenu = (e) => {
      e.stopPropagation();
      e.preventDefault();
      document.querySelectorAll('.cardapio-tree-menu').forEach((m) => m.remove());

      const menu = document.createElement('div');
      menu.className = 'cardapio-tree-menu';
      menu.setAttribute('role', 'menu');

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'cardapio-tree-menu-item';
      editBtn.setAttribute('role', 'menuitem');
      editBtn.textContent = 'Renomear';
      editBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        menu.remove();
        onRename();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'cardapio-tree-menu-item is-danger';
      delBtn.setAttribute('role', 'menuitem');
      delBtn.textContent = 'Deletar';
      delBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        menu.remove();
        onDelete();
      });

      menu.append(editBtn, delBtn);
      document.body.appendChild(menu);

      const rect = moreBtn.getBoundingClientRect();
      menu.style.top = `${Math.min(window.innerHeight - 90, rect.bottom + 4)}px`;
      menu.style.left = `${Math.min(window.innerWidth - 150, rect.left)}px`;

      const closeHandler = (ev) => {
        if (!menu.contains(ev.target)) {
          menu.remove();
          document.removeEventListener('click', closeHandler, true);
        }
      };
      window.setTimeout(() => document.addEventListener('click', closeHandler, true), 0);
    };

    moreBtn.addEventListener('click', openMenu);
    moreBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') openMenu(e);
    });
    return moreBtn;
  }

  function renderFolderTree(treeEl, categories, allFolders, activeFolderId, expandedMode, expandedFolderId, fileCounts, searchQuery, handlers) {
    if (!treeEl) return;
    const catList = Array.isArray(categories) ? categories : [];
    const list = Array.isArray(allFolders) ? allFolders : [];
    const countsMap = fileCounts && typeof fileCounts === 'object' ? fileCounts : {};
    const q = String(searchQuery || '').trim().toLowerCase();

    if (!catList.length) {
      const empty = document.createElement('div');
      empty.className = 'arquivos-tree-empty';
      empty.textContent = 'Nenhuma categoria criada. Clique em + acima.';
      treeEl.replaceChildren(empty);
      return;
    }

    const allNodes = [];

    for (const sec of catList) {
      const secColor = sec.cor || '#FBBF24';
      const secFolders = list.filter((f) => f.categoria === sec.slug || f.categoria_id === sec.id);
      const byParent = new Map();
      for (const folder of secFolders) {
        const key = folder.parent_id || '__root__';
        if (!byParent.has(key)) byParent.set(key, []);
        byParent.get(key).push(folder);
      }

      function getRecursiveFileCount(folderId) {
        let total = Number(countsMap[folderId]) || 0;
        const children = byParent.get(folderId) || [];
        for (const child of children) {
          total += getRecursiveFileCount(child.id);
        }
        return total;
      }

      function matchesOrHasMatchingChild(folder) {
        if (!q) return true;
        if (String(folder.nome || '').toLowerCase().includes(q)) return true;
        const children = byParent.get(folder.id) || [];
        return children.some((c) => matchesOrHasMatchingChild(c));
      }

      const mainFolders = (byParent.get('__root__') || []).filter((f) => matchesOrHasMatchingChild(f));
      const isModeExpanded = expandedMode === sec.slug || Boolean(q && mainFolders.length > 0);

      const sep = document.createElement('div');
      sep.className = `arquivos-tree-separator${isModeExpanded ? ' is-expanded' : ''}`;
      sep.dataset.category = sec.slug;
      sep.style.setProperty('--cat-color', secColor);
      sep.setAttribute('role', 'button');
      sep.setAttribute('tabindex', '0');
      sep.setAttribute('aria-expanded', isModeExpanded ? 'true' : 'false');
      sep.addEventListener('click', () => handlers.onToggleMode(sec.slug));

      const sepToggle = document.createElement('span');
      sepToggle.className = 'arquivos-tree-separator-toggle';

      const sepCaret = document.createElement('span');
      sepCaret.className = 'arquivos-tree-separator-caret';
      sepCaret.textContent = isModeExpanded ? '▾' : '▸';

      const sepDot = document.createElement('span');
      sepDot.className = 'arquivos-tree-separator-dot';

      const sepLabel = document.createElement('span');
      sepLabel.className = 'arquivos-tree-separator-label';
      sepLabel.textContent = sec.nome;

      sepToggle.append(sepCaret, sepDot, sepLabel);

      const sepActions = document.createElement('span');
      sepActions.className = 'arquivos-tree-separator-actions';

      const sepAdd = document.createElement('button');
      sepAdd.type = 'button';
      sepAdd.className = 'arquivos-tree-separator-add';
      sepAdd.title = `Nova pasta em ${sec.nome}`;
      sepAdd.setAttribute('aria-label', `Nova pasta em ${sec.nome}`);
      sepAdd.textContent = '+';
      sepAdd.addEventListener('click', (e) => {
        e.stopPropagation();
        handlers.onCreateRootFolder(sec.slug, sep);
      });
      sepActions.appendChild(sepAdd);

      if (sec.id && /^[0-9a-f-]{36}$/i.test(sec.id)) {
        const moreCat = createTreeMoreButton(
          `Opções de ${sec.nome}`,
          () => handlers.onEditCategory(sec),
          () => handlers.onDeleteCategory(sec)
        );
        sepActions.appendChild(moreCat);
      }

      sep.append(sepToggle, sepActions);
      allNodes.push(sep);

      if (!isModeExpanded) {
        continue;
      }

      function buildNode(folder, depth) {
        const subs = (byParent.get(folder.id) || []).filter((s) => matchesOrHasMatchingChild(s));
        const isExpanded = expandedFolderId === folder.id || Boolean(q && subs.length > 0);
        const isActive = activeFolderId === folder.id;

        const wrap = document.createElement('div');
        wrap.className = 'arquivos-drive-node';

        const row = document.createElement('div');
        row.className = `arquivos-drive-row${isActive ? ' is-active' : ''}${depth > 0 ? ' is-subfolder' : ''}`;
        row.setAttribute('role', 'treeitem');
        row.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
        row.setAttribute('aria-selected', isActive ? 'true' : 'false');
        row.title = folder.nome;

        if (depth === 0) {
          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'arquivos-drive-toggle';
          toggleBtn.setAttribute('aria-label', isExpanded ? `Recolher ${folder.nome}` : `Expandir ${folder.nome}`);
          toggleBtn.textContent = isExpanded ? '▾' : '▸';
          toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            handlers.onToggleExpand(folder.id);
          });
          row.appendChild(toggleBtn);

          const folderIcon = document.createElement('span');
          folderIcon.className = 'arquivos-drive-icon';
          folderIcon.appendChild(
            createSvgIcon([
              { tag: 'path', attrs: { d: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z' } }
            ])
          );
          row.appendChild(folderIcon);
        }

        const label = document.createElement('span');
        label.className = 'arquivos-drive-label';
        label.textContent = folder.nome;

        const right = document.createElement('span');
        right.className = 'cardapio-tree-sub-right';
        const totalFiles = depth === 0 ? getRecursiveFileCount(folder.id) : (Number(countsMap[folder.id]) || 0);
        const countEl = document.createElement('span');
        countEl.className = 'cardapio-tree-count';
        countEl.textContent = String(totalFiles);
        right.appendChild(countEl);
        const moreBtn = createTreeMoreButton(
          `Opções de ${folder.nome}`,
          () => activateInlineRename(label, folder.nome, (nextName) => handlers.onRenameFolder(folder, nextName)),
          () => handlers.onDeleteFolder(folder)
        );
        right.appendChild(moreBtn);

        row.append(label, right);
        row.addEventListener('click', () => handlers.onOpenFolder(folder));
        wrap.appendChild(row);

        if (depth === 0 && isExpanded) {
          const childrenBox = document.createElement('div');
          childrenBox.className = 'arquivos-drive-children';
          childrenBox.setAttribute('role', 'group');

          for (const sub of subs) {
            childrenBox.appendChild(buildNode(sub, depth + 1));
          }

          const addSubBtn = document.createElement('button');
          addSubBtn.type = 'button';
          addSubBtn.className = 'cardapio-tree-add-sub';
          addSubBtn.textContent = '+ Nova subpasta';
          addSubBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (childrenBox.querySelector('.cardapio-tree-input')) return;
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'cardapio-tree-input';
            input.placeholder = 'Nome da subpasta...';
            input.maxLength = 120;
            childrenBox.insertBefore(input, addSubBtn);
            input.focus();

            let done = false;
            const commit = async () => {
              if (done) return;
              done = true;
              const nome = input.value.trim();
              if (!nome) {
                input.remove();
                return;
              }
              input.disabled = true;
              try {
                await handlers.onCreateSubfolder(folder, nome);
              } catch {
                input.remove();
              }
            };
            const cancel = () => {
              if (done) return;
              done = true;
              input.remove();
            };
            input.addEventListener('keydown', (ev) => {
              if (ev.key === 'Enter') {
                ev.preventDefault();
                commit();
              } else if (ev.key === 'Escape') {
                ev.preventDefault();
                cancel();
              }
            });
            input.addEventListener('blur', () => commit());
          });

          childrenBox.appendChild(addSubBtn);
          wrap.appendChild(childrenBox);
        }

        return wrap;
      }

      const sectionList = document.createElement('div');
      sectionList.className = 'arquivos-tree-section-list';
      sectionList.style.setProperty('--cat-color', secColor);
      for (const main of mainFolders) {
        sectionList.appendChild(buildNode(main, 0));
      }
      allNodes.push(sectionList);
    }

    treeEl.replaceChildren(...allNodes);
  }

  window.ArquivosUi = {
    formatBytes,
    formatDate: formatDateTime,
    renderFolderTree,
    renderFiles
  };
})();
