(function initArquivosService() {
  const API_URL = '/api/painel/arquivos';

  async function request(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.message || 'Erro ao comunicar com o servidor.');
    }
    return data;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Falha ao ler o arquivo ${file.name}.`));
      reader.readAsDataURL(file);
    });
  }

  async function list({ categoria = 'empresa', parentId = null } = {}) {
    const params = new URLSearchParams();
    params.set('categoria', categoria);
    if (parentId) params.set('parentId', parentId);
    return request(`${API_URL}?${params.toString()}`, { method: 'GET' });
  }

  async function createFolder({ categoria, parentId = null, nome }) {
    return request(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'create_folder',
        categoria,
        parent_id: parentId || null,
        nome
      })
    });
  }

  async function uploadFile({ categoria, pastaId = null, file, onProgress } = {}) {
    const dataBase64 = await fileToBase64(file);
    const payload = JSON.stringify({
      action: 'upload_file',
      categoria,
      pasta_id: pastaId || null,
      file: {
        name: file.name,
        mimeType: file.type,
        dataBase64
      }
    });

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', API_URL, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('Content-Type', 'application/json');

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(e.loaded / e.total);
        }
      };

      xhr.onload = () => {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch {
          data = {};
        }
        if (xhr.status >= 200 && xhr.status < 300 && data.success !== false) {
          if (typeof onProgress === 'function') onProgress(1);
          resolve(data);
        } else {
          reject(new Error(data.message || 'Erro ao enviar arquivo.'));
        }
      };

      xhr.onerror = () => reject(new Error('Falha de rede ao enviar arquivo.'));
      xhr.send(payload);
    });
  }

  async function rename({ type, id, nome }) {
    return request(API_URL, {
      method: 'PATCH',
      body: JSON.stringify({ type, id, nome })
    });
  }

  async function removeFolder(id) {
    return request(API_URL, {
      method: 'DELETE',
      body: JSON.stringify({ type: 'folder', id })
    });
  }

  async function removeFiles(ids) {
    return request(API_URL, {
      method: 'DELETE',
      body: JSON.stringify({ type: 'files', ids })
    });
  }

  async function downloadZip(ids) {
    const res = await fetch(API_URL, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'download_zip', ids })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || 'Erro ao compactar arquivos para download.');
    }
    return res.blob();
  }

  async function createCategory({ nome, cor }) {
    return request(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'create_category',
        nome,
        cor
      })
    });
  }

  async function updateCategory({ id, nome, cor }) {
    return request(API_URL, {
      method: 'PATCH',
      body: JSON.stringify({ type: 'category', id, nome, cor })
    });
  }

  async function removeCategory(id) {
    return request(API_URL, {
      method: 'DELETE',
      body: JSON.stringify({ type: 'category', id })
    });
  }

  window.ArquivosService = {
    list,
    createCategory,
    updateCategory,
    removeCategory,
    createFolder,
    uploadFile,
    rename,
    removeFolder,
    removeFiles,
    downloadZip
  };
})();
