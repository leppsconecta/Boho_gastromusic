(function initArquivosModule() {
  const state = {
    categoria: 'empresa',
    parentId: null,
    expandedMode: null,
    expandedFolderId: null,
    breadcrumb: [],
    categories: [],
    allFolders: [],
    fileCounts: {},
    folders: [],
    files: [],
    search: '',
    fileSearch: '',
    selectedFileIds: new Set(),
    loading: false
  };

  const searchInput = document.getElementById('searchInput');
  const fileSearchInput = document.getElementById('fileSearchInput');
  const folderTreeList = document.getElementById('folderTreeList');
  const btnAddCategory = document.getElementById('btnAddCategory');
  const filesSection = document.getElementById('arquivosFilesSection');
  const activeFolderTitle = document.getElementById('activeFolderTitle');
  const filesList = document.getElementById('arquivosFilesList');
  const filesCountEl = document.getElementById('filesCount');
  const fileInput = document.getElementById('arquivosFileInput');
  const chkSelectAll = document.getElementById('chkSelectAll');
  const btnDownloadSelected = document.getElementById('btnDownloadSelected');
  const downloadSelectedSpinner = document.getElementById('downloadSelectedSpinner');
  const downloadSelectedIcon = document.getElementById('downloadSelectedIcon');
  const downloadSelectedLabel = document.getElementById('downloadSelectedLabel');
  const btnDeleteSelected = document.getElementById('btnDeleteSelected');
  const deleteSelectedLabel = document.getElementById('deleteSelectedLabel');
  const dropZone = document.getElementById('arquivosDropZone');
  const uploadProgressWrap = document.getElementById('arquivosUploadProgress');
  const uploadProgressLabel = document.getElementById('uploadProgressLabel');
  const uploadProgressPercent = document.getElementById('uploadProgressPercent');
  const uploadProgressFill = document.getElementById('uploadProgressFill');

  function showToast(message, type = 'success') {
    if (window.BossToast && typeof window.BossToast.show === 'function') {
      window.BossToast.show(message, { type });
    }
  }

  function syncSelectionUi() {
    const visibleFiles = getFilteredFiles();
    const selectedCount = state.selectedFileIds.size;

    if (btnDownloadSelected) {
      btnDownloadSelected.classList.toggle('is-hidden', selectedCount === 0);
    }
    if (downloadSelectedLabel) {
      downloadSelectedLabel.textContent = selectedCount > 1 ? `Baixar ZIP (${selectedCount})` : 'Baixar (1)';
    }
    if (btnDeleteSelected) {
      btnDeleteSelected.classList.toggle('is-hidden', selectedCount === 0);
    }
    if (deleteSelectedLabel) {
      deleteSelectedLabel.textContent = `Excluir (${selectedCount})`;
    }
    if (chkSelectAll) {
      chkSelectAll.disabled = visibleFiles.length === 0;
      chkSelectAll.checked = visibleFiles.length > 0 && visibleFiles.every((f) => state.selectedFileIds.has(f.id));
    }
  }

  function getFilteredFiles() {
    const q = state.fileSearch.trim().toLowerCase();
    if (!q) return state.files;
    return state.files.filter((f) => String(f.nome || '').toLowerCase().includes(q));
  }

  function triggerFileUpload() {
    if (!fileInput || !state.parentId) return;
    fileInput.value = '';
    fileInput.click();
  }

  function renderView() {
    const files = getFilteredFiles();
    const insideFolder = Boolean(state.parentId);
    const activeFolder = state.allFolders.find((f) => f.id === state.parentId);

    if (activeFolderTitle) {
      activeFolderTitle.textContent = activeFolder ? activeFolder.nome : 'Arquivos';
    }
    if (filesCountEl) filesCountEl.textContent = String(files.length);
    if (filesSection) filesSection.classList.toggle('is-hidden', !insideFolder);

    window.ArquivosUi.renderFolderTree(
      folderTreeList,
      state.categories,
      state.allFolders,
      state.parentId,
      state.expandedMode,
      state.expandedFolderId,
      state.fileCounts,
      state.search,
      {
        onToggleMode: (modeSlug) => {
          const willExpand = state.expandedMode !== modeSlug;
          state.expandedMode = willExpand ? modeSlug : null;
          renderView();
          if (willExpand && folderTreeList) {
            const sepEl = Array.from(folderTreeList.querySelectorAll('.arquivos-tree-separator')).find(
              (el) => el.dataset.category === modeSlug
            );
            if (sepEl) {
              folderTreeList.scrollTo({
                top: Math.max(0, sepEl.offsetTop - folderTreeList.offsetTop),
                behavior: 'smooth'
              });
            }
          }
        },
        onToggleExpand: (folderId) => {
          state.expandedFolderId = state.expandedFolderId === folderId ? null : folderId;
          renderView();
        },
        onOpenFolder: (folder) => {
          state.expandedMode = folder.categoria;
          state.expandedFolderId = folder.parent_id ? folder.parent_id : folder.id;
          if (folder.id === state.parentId && folder.categoria === state.categoria) {
            renderView();
            return;
          }
          state.categoria = folder.categoria;
          state.parentId = folder.id;
          state.selectedFileIds.clear();
          loadDirectory();
        },
        onEditCategory: (cat) => {
          window.ArquivosCategoryModal.open({
            category: cat,
            onSubmit: async ({ nome, cor }) => {
              try {
                const res = await window.ArquivosService.updateCategory({ id: cat.id, nome, cor });
                if (res.item) {
                  cat.nome = res.item.nome;
                  cat.cor = res.item.cor;
                }
                renderView();
                showToast('Categoria atualizada.');
              } catch (err) {
                showToast(err.message || 'Erro ao atualizar categoria.', 'error');
              }
            }
          });
        },
        onDeleteCategory: async (cat) => {
          const confirmed = await window.BossConfirm.ask({
            title: 'Excluir categoria',
            message: `Deseja excluir "${cat.nome}" e todas as suas pastas e arquivos?`,
            confirmText: 'Excluir categoria',
            danger: true
          });
          if (!confirmed) return;
          try {
            await window.ArquivosService.removeCategory(cat.id);
            state.categories = state.categories.filter((c) => c.id !== cat.id);
            state.allFolders = state.allFolders.filter((f) => f.categoria !== cat.slug && f.categoria_id !== cat.id);
            if (state.expandedMode === cat.slug) state.expandedMode = null;
            if (state.categoria === cat.slug) {
              state.parentId = null;
              state.files = [];
            }
            renderView();
            showToast('Categoria excluída.');
          } catch (err) {
            showToast(err.message || 'Erro ao excluir categoria.', 'error');
          }
        },
        onRenameFolder: handleRenameFolder,
        onDeleteFolder: handleDeleteFolder,
        onCreateRootFolder: (categoriaSlug, sepEl) => {
          state.expandedMode = categoriaSlug;
          renderView();
          const freshSep = Array.from(folderTreeList?.querySelectorAll('.arquivos-tree-separator') || []).find(
            (el) => el.dataset.category === categoriaSlug
          ) || sepEl;
          handleCreateRootFolderInline(categoriaSlug, freshSep);
        },
        onCreateSubfolder: async (parentFolder, nome) => {
          try {
            const res = await window.ArquivosService.createFolder({
              categoria: parentFolder.categoria,
              parentId: parentFolder.id,
              nome
            });
            if (res.folder) {
              state.expandedMode = parentFolder.categoria;
              state.expandedFolderId = parentFolder.id;
              state.allFolders.push(res.folder);
              state.allFolders.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
            }
            renderView();
            showToast('Subpasta criada.');
          } catch (err) {
            showToast(err.message || 'Erro ao criar subpasta.', 'error');
            throw err;
          }
        }
      }
    );

    window.ArquivosUi.renderFiles(filesList, files, state.selectedFileIds, {
      onTriggerUpload: triggerFileUpload,
      onToggleSelect: (fileId, checked) => {
        if (checked) state.selectedFileIds.add(fileId);
        else state.selectedFileIds.delete(fileId);
        renderView();
      },
      onRenameFile: handleRenameFile,
      onPreviewFile: (file) => window.ArquivosModal.open(file),
      onDeleteFile: handleDeleteSingleFile
    });

    syncSelectionUi();
  }

  async function loadDirectory() {
    state.loading = true;
    try {
      const data = await window.ArquivosService.list({
        categoria: state.categoria,
        parentId: state.parentId
      });
      state.breadcrumb = Array.isArray(data.breadcrumb) ? data.breadcrumb : [];
      state.categories = Array.isArray(data.categories) ? data.categories : [];
      state.allFolders = Array.isArray(data.allFolders) ? data.allFolders : [];
      state.fileCounts = data.fileCounts && typeof data.fileCounts === 'object' ? data.fileCounts : {};
      state.folders = Array.isArray(data.folders) ? data.folders : [];
      state.files = Array.isArray(data.files) ? data.files : [];
      state.selectedFileIds.clear();
      renderView();
    } catch (err) {
      showToast(err.message || 'Erro ao carregar arquivos.', 'error');
      renderView();
    } finally {
      state.loading = false;
    }
  }

  function handleCreateRootFolderInline(categoria, sepEl) {
    if (!folderTreeList || folderTreeList.querySelector('.cardapio-tree-input')) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'cardapio-tree-input';
    input.placeholder = 'Nome da nova pasta...';
    input.maxLength = 120;
    if (sepEl && sepEl.parentNode === folderTreeList) {
      sepEl.insertAdjacentElement('afterend', input);
    } else {
      folderTreeList.appendChild(input);
    }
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
        const res = await window.ArquivosService.createFolder({
          categoria,
          parentId: null,
          nome
        });
        if (res.folder) {
          state.allFolders.push(res.folder);
          state.allFolders.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
          state.categoria = categoria;
          state.expandedMode = categoria;
          state.parentId = res.folder.id;
          state.expandedFolderId = res.folder.id;
        }
        await loadDirectory();
        showToast('Pasta criada.');
      } catch (err) {
        input.remove();
        showToast(err.message || 'Erro ao criar pasta.', 'error');
      }
    };
    const cancel = () => {
      if (done) return;
      done = true;
      input.remove();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });
    input.addEventListener('blur', () => commit());
  }

  async function handleRenameFolder(folder, nextName) {
    try {
      const res = await window.ArquivosService.rename({
        type: 'folder',
        id: folder.id,
        nome: nextName
      });
      folder.nome = res.item?.nome || nextName;
      const inAll = state.allFolders.find((f) => f.id === folder.id);
      if (inAll) inAll.nome = folder.nome;
      state.folders.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
      state.allFolders.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
      renderView();
      showToast('Pasta renomeada.');
    } catch (err) {
      showToast(err.message || 'Erro ao renomear pasta.', 'error');
      throw err;
    }
  }

  async function handleRenameFile(file, nextName) {
    try {
      const res = await window.ArquivosService.rename({
        type: 'file',
        id: file.id,
        nome: nextName
      });
      file.nome = res.item?.nome || nextName;
      renderView();
      showToast('Arquivo renomeado.');
    } catch (err) {
      showToast(err.message || 'Erro ao renomear arquivo.', 'error');
      throw err;
    }
  }

  async function handleDeleteFolder(folder) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir pasta',
      message: `Deseja excluir a pasta "${folder.nome}" e todo o seu conteúdo? Essa ação remove os arquivos do banco e do armazenamento.`,
      confirmText: 'Excluir pasta',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.ArquivosService.removeFolder(folder.id);
      state.folders = state.folders.filter((f) => f.id !== folder.id);
      state.allFolders = state.allFolders.filter((f) => f.id !== folder.id && f.parent_id !== folder.id);
      renderView();
      showToast('Pasta excluída.');
    } catch (err) {
      showToast(err.message || 'Erro ao excluir pasta.', 'error');
    }
  }

  async function handleDeleteSingleFile(file) {
    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir arquivo',
      message: `Deseja excluir "${file.nome}" permanentemente?`,
      confirmText: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.ArquivosService.removeFiles([file.id]);
      state.files = state.files.filter((f) => f.id !== file.id);
      state.selectedFileIds.delete(file.id);
      if (state.parentId) {
        state.fileCounts[state.parentId] = Math.max(0, (Number(state.fileCounts[state.parentId]) || 0) - 1);
      }
      renderView();
      showToast('Arquivo excluído.');
    } catch (err) {
      showToast(err.message || 'Erro ao excluir arquivo.', 'error');
    }
  }

  async function handleDownloadSelectedFiles() {
    const ids = Array.from(state.selectedFileIds);
    if (!ids.length) return;

    if (ids.length === 1) {
      const file = state.files.find((f) => f.id === ids[0]);
      if (!file) return;
      const a = document.createElement('a');
      a.href = file.url;
      a.download = file.nome_original || file.nome || 'arquivo';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    if (btnDownloadSelected) btnDownloadSelected.disabled = true;
    if (downloadSelectedSpinner) downloadSelectedSpinner.classList.remove('is-hidden');
    if (downloadSelectedIcon) downloadSelectedIcon.classList.add('is-hidden');
    if (downloadSelectedLabel) downloadSelectedLabel.textContent = 'Preparando ZIP...';

    try {
      const blob = await window.ArquivosService.downloadZip(ids);
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'arquivos-theboss.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      showToast(`${ids.length} arquivos compactados em ZIP.`);
    } catch (err) {
      showToast(err.message || 'Erro ao compactar arquivos.', 'error');
    } finally {
      if (btnDownloadSelected) btnDownloadSelected.disabled = false;
      if (downloadSelectedSpinner) downloadSelectedSpinner.classList.add('is-hidden');
      if (downloadSelectedIcon) downloadSelectedIcon.classList.remove('is-hidden');
      syncSelectionUi();
    }
  }

  async function handleDeleteSelectedFiles() {
    const ids = Array.from(state.selectedFileIds);
    if (!ids.length) return;

    const confirmed = await window.BossConfirm.ask({
      title: 'Excluir arquivos selecionados',
      message: `Deseja excluir ${ids.length} arquivo(s) selecionado(s) permanentemente?`,
      confirmText: `Excluir (${ids.length})`,
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.ArquivosService.removeFiles(ids);
      const idSet = new Set(ids);
      state.files = state.files.filter((f) => !idSet.has(f.id));
      state.selectedFileIds.clear();
      if (state.parentId) {
        state.fileCounts[state.parentId] = Math.max(0, (Number(state.fileCounts[state.parentId]) || 0) - ids.length);
      }
      renderView();
      showToast(`${ids.length} arquivo(s) excluído(s).`);
    } catch (err) {
      showToast(err.message || 'Erro ao excluir arquivos.', 'error');
    }
  }

  function setUploadProgress(visible, labelText = '', percent = 0) {
    if (!uploadProgressWrap) return;
    uploadProgressWrap.classList.toggle('is-hidden', !visible);
    if (uploadProgressLabel) uploadProgressLabel.textContent = labelText;
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (uploadProgressPercent) uploadProgressPercent.textContent = `${clamped}%`;
    if (uploadProgressFill) uploadProgressFill.style.width = `${clamped}%`;
  }

  async function handleUploadList(fileList) {
    if (!state.parentId) {
      showToast('Abra ou crie uma pasta antes de enviar arquivos.', 'error');
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;

    let uploaded = 0;
    const total = files.length;
    setUploadProgress(true, `Preparando ${total} arquivo(s)...`, 0);

    for (let i = 0; i < total; i += 1) {
      const file = files[i];
      try {
        const res = await window.ArquivosService.uploadFile({
          categoria: state.categoria,
          pastaId: state.parentId,
          file,
          onProgress: (ratio) => {
            const overall = ((i + ratio) / total) * 100;
            setUploadProgress(true, `Enviando (${i + 1}/${total}): ${file.name}`, overall);
          }
        });
        if (res.item) {
          state.files.unshift(res.item);
          uploaded += 1;
        }
      } catch (err) {
        showToast(`${file.name}: ${err.message || 'falha no envio'}`, 'error');
      }
    }

    setUploadProgress(false);

    if (uploaded > 0) {
      if (state.parentId) {
        state.fileCounts[state.parentId] = (Number(state.fileCounts[state.parentId]) || 0) + uploaded;
      }
      renderView();
      showToast(uploaded === 1 ? 'Arquivo enviado.' : `${uploaded} arquivos enviados.`);
    }
  }

  if (btnAddCategory) {
    btnAddCategory.addEventListener('click', () => {
      window.ArquivosCategoryModal.open({
        onSubmit: async ({ nome, cor }) => {
          try {
            const res = await window.ArquivosService.createCategory({ nome, cor });
            if (res.category) {
              state.categories.push(res.category);
              state.expandedMode = res.category.slug;
            }
            renderView();
            showToast('Categoria criada.');
          } catch (err) {
            showToast(err.message || 'Erro ao criar categoria.', 'error');
          }
        }
      });
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      renderView();
    });
  }

  if (fileSearchInput) {
    fileSearchInput.addEventListener('input', () => {
      state.fileSearch = fileSearchInput.value;
      renderView();
    });
  }

  if (fileInput) {
    fileInput.addEventListener('change', () => {
      handleUploadList(fileInput.files);
    });
  }

  if (chkSelectAll) {
    chkSelectAll.addEventListener('change', () => {
      const visibleFiles = getFilteredFiles();
      if (chkSelectAll.checked) {
        visibleFiles.forEach((f) => state.selectedFileIds.add(f.id));
      } else {
        visibleFiles.forEach((f) => state.selectedFileIds.delete(f.id));
      }
      renderView();
    });
  }

  if (btnDownloadSelected) {
    btnDownloadSelected.addEventListener('click', handleDownloadSelectedFiles);
  }

  if (btnDeleteSelected) {
    btnDeleteSelected.addEventListener('click', handleDeleteSelectedFiles);
  }

  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('is-drag-over');
    });
    dropZone.addEventListener('dragleave', (e) => {
      if (!dropZone.contains(e.relatedTarget)) {
        dropZone.classList.remove('is-drag-over');
      }
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-drag-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleUploadList(e.dataTransfer.files);
      }
    });
  }

  const initialParams = new URLSearchParams(window.location.search);
  const initialCat = initialParams.get('categoria');
  const initialPasta = initialParams.get('pasta');
  if (initialCat === 'marketing' || initialCat === 'empresa') {
    state.categoria = initialCat;
  }
  if (initialPasta) {
    state.parentId = initialPasta;
  }

  loadDirectory();
})();
