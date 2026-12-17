/**
 * Vercel Serverless Function: /api/painel/arquivos
 * Gerencia pastas, subpastas e arquivos da empresa (Storage: thebossburger/arquivos/)
 * nas tabelas thebossburguerjundiai.arquivos_pastas e thebossburguerjundiai.arquivos_itens.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { emitPanelSync } from '../realtime-sync.js';
import { requireAdminSession } from '../auth.js';

function readLocalEnvVar(name) {
  try {
    const envPath = path.join(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return '';
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && match[1] === name) {
        return match[2].replace(/^"|"$/g, '').trim();
      }
    }
  } catch {
    return '';
  }
  return '';
}

const SUPABASE_URL = process.env.SUPABASE_URL || readLocalEnvVar('SUPABASE_URL');
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  readLocalEnvVar('SUPABASE_SERVICE_ROLE_KEY') ||
  process.env.SUPABASE_ANON_KEY ||
  readLocalEnvVar('SUPABASE_ANON_KEY');

const SCHEMA = 'thebossburguerjundiai';
const STORAGE_BUCKET = 'thebossburger';
const STORAGE_FOLDER = 'arquivos';
const MAX_FILE_BYTES = Math.floor(3.3 * 1024 * 1024); // ~3.3 MB bruto para caber com folga no limite de payload da Vercel

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const DEFAULT_CATEGORY_COLOR = '#FBBF24';

const ALLOWED_MIME_MAP = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg'
};

const EXT_FALLBACK_MIME = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.zip': 'application/zip',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

const ALLOWED_ORIGINS = [
  'https://www.thebossburger.com.br',
  'https://thebossburger.com.br',
  'https://www.thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.vercel.app'
];

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/thebossburguerjundiai(-[a-z0-9]+)?-leppsconecta\.vercel\.app$/.test(origin)) return true;
  if (/^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) return true;
  return false;
}

function buildSupabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Accept-Profile': SCHEMA,
    'Content-Profile': SCHEMA,
    ...extra
  };
}

function sanitizeText(value, maxLength = 120) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

function slugifyCategory(nome) {
  const base = String(nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `cat-${Date.now()}`;
}

async function fetchAllCategories() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/arquivos_categorias?select=id,slug,nome,cor,ordem,created_at,updated_at&order=ordem.asc,created_at.asc`,
    { method: 'GET', headers: buildSupabaseHeaders() }
  );
  if (!res.ok) return [];
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) ? rows : [];
}

async function resolveCategory(slugOrId) {
  const raw = String(slugOrId || '').trim();
  if (!raw) return null;
  const filter = UUID_RE.test(raw)
    ? `id=eq.${encodeURIComponent(raw)}`
    : `slug=eq.${encodeURIComponent(raw.toLowerCase())}`;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/arquivos_categorias?${filter}&select=id,slug,nome,cor,ordem&limit=1`,
    { method: 'GET', headers: buildSupabaseHeaders() }
  );
  if (!res.ok) return null;
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function deleteStoragePaths(paths) {
  const cleanPaths = (Array.isArray(paths) ? paths : [])
    .map((p) => String(p || '').trim())
    .filter((p) => p.startsWith(`${STORAGE_FOLDER}/`) && !p.includes('..'));

  if (!cleanPaths.length) return;

  await Promise.all(
    cleanPaths.map(async (objectPath) => {
      try {
        await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`, {
          method: 'DELETE',
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`
          }
        });
      } catch {
        // Segue com a limpeza dos demais itens
      }
    })
  );
}

async function fetchFolderById(folderId) {
  const url = `${SUPABASE_URL}/rest/v1/arquivos_pastas?id=eq.${encodeURIComponent(folderId)}&select=id,categoria,categoria_id,parent_id,nome,created_at,updated_at&limit=1`;
  const res = await fetch(url, { method: 'GET', headers: buildSupabaseHeaders() });
  if (!res.ok) return null;
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function fetchAllFoldersAndCounts() {
  const [categories, foldersRes, itemsRes] = await Promise.all([
    fetchAllCategories(),
    fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_pastas?select=id,categoria,categoria_id,parent_id,nome,created_at,updated_at&order=nome.asc,created_at.asc`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    ),
    fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_itens?select=pasta_id`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    )
  ]);

  const allFolders = foldersRes.ok ? await foldersRes.json().catch(() => []) : [];
  const itemRows = itemsRes.ok ? await itemsRes.json().catch(() => []) : [];
  const fileCounts = {};
  for (const row of Array.isArray(itemRows) ? itemRows : []) {
    if (!row?.pasta_id) continue;
    fileCounts[row.pasta_id] = (fileCounts[row.pasta_id] || 0) + 1;
  }
  return {
    categories,
    allFolders: Array.isArray(allFolders) ? allFolders : [],
    fileCounts
  };
}

function buildBreadcrumbFromList(allFolders, parentId) {
  if (!parentId) return [];
  const byId = new Map(allFolders.map((f) => [f.id, f]));
  const trail = [];
  const visited = new Set();
  let cursor = parentId;
  while (cursor && byId.has(cursor) && !visited.has(cursor) && trail.length < 25) {
    visited.add(cursor);
    const node = byId.get(cursor);
    trail.unshift({ id: node.id, nome: node.nome, parent_id: node.parent_id });
    cursor = node.parent_id;
  }
  return trail;
}

async function handleGet(req, res) {
  const rawCat = String(req.query?.categoria || 'empresa').trim().toLowerCase();
  const catObj = (await resolveCategory(rawCat)) || (await fetchAllCategories())[0] || null;
  const categoria = catObj ? catObj.slug : 'empresa';

  const rawParentId = String(req.query?.parentId || '').trim();
  let parentId = null;
  if (rawParentId && rawParentId !== 'null' && rawParentId !== 'root') {
    if (!UUID_RE.test(rawParentId)) {
      return res.status(400).json({ success: false, message: 'ID de pasta inválido.' });
    }
    const parentFolder = await fetchFolderById(rawParentId);
    if (!parentFolder || parentFolder.categoria !== categoria) {
      return res.status(404).json({ success: false, message: 'Pasta não encontrada.' });
    }
    parentId = parentFolder.id;
  }

  const parentFilter = parentId ? `parent_id=eq.${encodeURIComponent(parentId)}` : 'parent_id=is.null';
  const itemParentFilter = parentId ? `pasta_id=eq.${encodeURIComponent(parentId)}` : 'pasta_id=is.null';

  const [foldersRes, filesRes, treeData] = await Promise.all([
    fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_pastas?categoria=eq.${encodeURIComponent(categoria)}&${parentFilter}&select=id,categoria,parent_id,nome,created_at,updated_at&order=nome.asc,created_at.asc`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    ),
    fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_itens?categoria=eq.${encodeURIComponent(categoria)}&${itemParentFilter}&select=id,categoria,pasta_id,nome,nome_original,mime_type,tamanho_bytes,storage_path,url,created_at,updated_at&order=created_at.desc`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    ),
    fetchAllFoldersAndCounts()
  ]);

  if (!foldersRes.ok || !filesRes.ok) {
    return res.status(502).json({ success: false, message: 'Erro ao consultar arquivos no Supabase.' });
  }

  const [folders, files] = await Promise.all([
    foldersRes.json().catch(() => []),
    filesRes.json().catch(() => [])
  ]);
  const { categories, allFolders, fileCounts } = treeData;
  const catFolders = allFolders.filter((f) => f.categoria === categoria);
  const breadcrumb = buildBreadcrumbFromList(catFolders, parentId);

  return res.status(200).json({
    success: true,
    categoria,
    parentId,
    breadcrumb,
    categories,
    allFolders,
    fileCounts,
    folders: Array.isArray(folders) ? folders : [],
    files: Array.isArray(files) ? files : []
  });
}

async function handleCreateCategory(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const nome = sanitizeText(body.nome, 80);
  const rawCor = String(body.cor || DEFAULT_CATEGORY_COLOR).trim();
  const cor = HEX_COLOR_RE.test(rawCor) ? rawCor.toUpperCase() : DEFAULT_CATEGORY_COLOR;

  if (!nome) {
    return res.status(400).json({ success: false, message: 'Informe o nome da categoria.' });
  }

  const existing = await fetchAllCategories();
  const baseSlug = slugifyCategory(nome);
  let slug = baseSlug;
  let suffix = 2;
  const usedSlugs = new Set(existing.map((c) => c.slug));
  while (usedSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  const nextOrder = existing.reduce((max, c) => Math.max(max, Number(c.ordem) || 0), 0) + 1;

  const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_categorias`, {
    method: 'POST',
    headers: buildSupabaseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    }),
    body: JSON.stringify({
      slug,
      nome,
      cor,
      ordem: nextOrder
    })
  });

  if (!insertRes.ok) {
    return res.status(502).json({ success: false, message: 'Erro ao criar categoria no Supabase.' });
  }

  const created = await insertRes.json().catch(() => []);
  const category = Array.isArray(created) ? created[0] : null;
  emitPanelSync('arquivos', { action: 'create_category', id: category?.id });
  return res.status(201).json({ success: true, category });
}

async function handleCreateFolder(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const catObj = await resolveCategory(body.categoria || body.categoria_id);
  const nome = sanitizeText(body.nome, 120);
  const rawParentId = body.parent_id ? String(body.parent_id).trim() : '';

  if (!catObj) {
    return res.status(400).json({ success: false, message: 'Categoria inválida.' });
  }
  if (!nome) {
    return res.status(400).json({ success: false, message: 'Informe o nome da pasta.' });
  }

  let parentId = null;
  if (rawParentId) {
    if (!UUID_RE.test(rawParentId)) {
      return res.status(400).json({ success: false, message: 'Pasta pai inválida.' });
    }
    const parent = await fetchFolderById(rawParentId);
    if (!parent || parent.categoria !== catObj.slug) {
      return res.status(404).json({ success: false, message: 'Pasta pai não encontrada.' });
    }
    parentId = parent.id;
  }

  const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_pastas`, {
    method: 'POST',
    headers: buildSupabaseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    }),
    body: JSON.stringify({
      categoria: catObj.slug,
      categoria_id: catObj.id,
      parent_id: parentId,
      nome
    })
  });

  if (!insertRes.ok) {
    return res.status(502).json({ success: false, message: 'Erro ao criar pasta no Supabase.' });
  }

  const created = await insertRes.json().catch(() => []);
  const folder = Array.isArray(created) ? created[0] : null;
  emitPanelSync('arquivos', { action: 'create_folder', categoria: catObj.slug, id: folder?.id });

  return res.status(201).json({ success: true, folder });
}

async function handleUploadFile(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawPastaId = body.pasta_id ? String(body.pasta_id).trim() : '';
  const fileInput = body.file && typeof body.file === 'object' ? body.file : null;

  if (!fileInput) {
    return res.status(400).json({ success: false, message: 'Arquivo não informado.' });
  }

  if (!rawPastaId) {
    return res.status(400).json({ success: false, message: 'Abra ou crie uma pasta antes de enviar arquivos.' });
  }
  if (!UUID_RE.test(rawPastaId)) {
    return res.status(400).json({ success: false, message: 'Pasta de destino inválida.' });
  }
  const folder = await fetchFolderById(rawPastaId);
  if (!folder) {
    return res.status(404).json({ success: false, message: 'Pasta de destino não encontrada.' });
  }
  const pastaId = folder.id;
  const categoria = folder.categoria;
  const categoriaId = folder.categoria_id || null;

  const originalName = sanitizeText(fileInput.name || 'arquivo', 160) || 'arquivo';
  const extFromName = path.extname(originalName).toLowerCase();
  let mimeType = String(fileInput.mimeType || '').split(';')[0].trim().toLowerCase();
  if (!mimeType && extFromName && EXT_FALLBACK_MIME[extFromName]) {
    mimeType = EXT_FALLBACK_MIME[extFromName];
  }

  if (!ALLOWED_MIME_MAP[mimeType]) {
    return res.status(400).json({
      success: false,
      message: 'Tipo de arquivo não permitido. Envie PDF, Office (DOC/XLS/PPT), TXT, CSV, ZIP ou imagem.'
    });
  }

  const rawBase64 = String(fileInput.dataBase64 || '').trim();
  const base64Clean = rawBase64.includes(',') ? rawBase64.split(',').pop() : rawBase64;
  if (!base64Clean) {
    return res.status(400).json({ success: false, message: 'Conteúdo do arquivo vazio.' });
  }

  const buffer = Buffer.from(base64Clean, 'base64');
  if (!buffer.length || buffer.length > MAX_FILE_BYTES) {
    return res.status(400).json({
      success: false,
      message: 'Arquivo inválido ou maior que 3,3 MB por envio.'
    });
  }

  const ext = ALLOWED_MIME_MAP[mimeType];
  const token = crypto.randomBytes(8).toString('hex');
  const folderSegment = pastaId || 'raiz';
  const storagePath = `${STORAGE_FOLDER}/${categoria}/${folderSegment}/${Date.now()}_${token}${ext}`;

  const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${storagePath}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': mimeType,
      'x-upsert': 'false'
    },
    body: buffer
  });

  if (!uploadRes.ok) {
    return res.status(502).json({ success: false, message: 'Falha ao enviar arquivo para o Storage.' });
  }

  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${storagePath}`;
  const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_itens`, {
    method: 'POST',
    headers: buildSupabaseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    }),
    body: JSON.stringify({
      categoria,
      categoria_id: categoriaId,
      pasta_id: pastaId,
      nome: originalName,
      nome_original: originalName,
      mime_type: mimeType,
      tamanho_bytes: buffer.length,
      storage_path: storagePath,
      url: publicUrl
    })
  });

  if (!insertRes.ok) {
    await deleteStoragePaths([storagePath]);
    return res.status(502).json({ success: false, message: 'Falha ao registrar arquivo no banco.' });
  }

  const created = await insertRes.json().catch(() => []);
  const item = Array.isArray(created) ? created[0] : null;
  emitPanelSync('arquivos', { action: 'upload_file', categoria, id: item?.id });

  return res.status(201).json({ success: true, item });
}

async function handlePatch(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const kind = String(body.type || '').trim().toLowerCase();
  const id = String(body.id || '').trim();

  if (!UUID_RE.test(id)) {
    return res.status(400).json({ success: false, message: 'ID inválido.' });
  }

  if (kind === 'category') {
    const patchPayload = { updated_at: new Date().toISOString() };
    if (typeof body.nome === 'string') {
      const nome = sanitizeText(body.nome, 80);
      if (!nome) return res.status(400).json({ success: false, message: 'O nome não pode ficar vazio.' });
      patchPayload.nome = nome;
    }
    if (typeof body.cor === 'string') {
      const cor = body.cor.trim();
      if (!HEX_COLOR_RE.test(cor)) return res.status(400).json({ success: false, message: 'Cor inválida.' });
      patchPayload.cor = cor.toUpperCase();
    }

    const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_categorias?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      }),
      body: JSON.stringify(patchPayload)
    });
    if (!patchRes.ok) {
      return res.status(502).json({ success: false, message: 'Erro ao atualizar categoria no banco.' });
    }
    const rows = await patchRes.json().catch(() => []);
    if (!Array.isArray(rows) || !rows.length) {
      return res.status(404).json({ success: false, message: 'Categoria não encontrada.' });
    }
    emitPanelSync('arquivos', { action: 'update_category', id });
    return res.status(200).json({ success: true, item: rows[0] });
  }

  const maxLen = kind === 'folder' ? 120 : 160;
  const nome = sanitizeText(body.nome, maxLen);

  if (!nome) {
    return res.status(400).json({ success: false, message: 'O nome não pode ficar vazio.' });
  }
  if (kind !== 'folder' && kind !== 'file') {
    return res.status(400).json({ success: false, message: 'Tipo de item inválido.' });
  }

  const table = kind === 'folder' ? 'arquivos_pastas' : 'arquivos_itens';
  const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: buildSupabaseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    }),
    body: JSON.stringify({
      nome,
      updated_at: new Date().toISOString()
    })
  });

  if (!patchRes.ok) {
    return res.status(502).json({ success: false, message: 'Erro ao atualizar nome no banco.' });
  }

  const rows = await patchRes.json().catch(() => []);
  if (!Array.isArray(rows) || !rows.length) {
    return res.status(404).json({ success: false, message: 'Item não encontrado.' });
  }

  emitPanelSync('arquivos', { action: 'rename', kind, id });
  return res.status(200).json({ success: true, item: rows[0] });
}

async function collectDescendantFolderIds(rootId, categoria) {
  const url = `${SUPABASE_URL}/rest/v1/arquivos_pastas?categoria=eq.${encodeURIComponent(categoria)}&select=id,parent_id`;
  const res = await fetch(url, { method: 'GET', headers: buildSupabaseHeaders() });
  if (!res.ok) return [rootId];
  const all = await res.json().catch(() => []);
  const childrenByParent = new Map();
  for (const row of Array.isArray(all) ? all : []) {
    const key = row.parent_id || '__root__';
    if (!childrenByParent.has(key)) childrenByParent.set(key, []);
    childrenByParent.get(key).push(row.id);
  }

  const collected = [rootId];
  const queue = [rootId];
  const seen = new Set([rootId]);
  while (queue.length) {
    const current = queue.shift();
    const children = childrenByParent.get(current) || [];
    for (const childId of children) {
      if (!seen.has(childId)) {
        seen.add(childId);
        collected.push(childId);
        queue.push(childId);
      }
    }
  }
  return collected;
}

async function handleDelete(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const kind = String(body.type || '').trim().toLowerCase();

  if (kind === 'category') {
    const id = String(body.id || '').trim();
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'ID da categoria inválido.' });
    }
    const itemsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_itens?categoria_id=eq.${encodeURIComponent(id)}&select=storage_path`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    );
    const items = itemsRes.ok ? await itemsRes.json().catch(() => []) : [];
    const paths = (Array.isArray(items) ? items : []).map((i) => i.storage_path).filter(Boolean);
    await deleteStoragePaths(paths);

    const delRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_categorias?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildSupabaseHeaders()
    });
    if (!delRes.ok) {
      return res.status(502).json({ success: false, message: 'Erro ao excluir categoria no Supabase.' });
    }
    emitPanelSync('arquivos', { action: 'delete_category', id });
    return res.status(200).json({ success: true });
  }

  if (kind === 'folder') {
    const id = String(body.id || '').trim();
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'ID da pasta inválido.' });
    }
    const folder = await fetchFolderById(id);
    if (!folder) {
      return res.status(404).json({ success: false, message: 'Pasta não encontrada.' });
    }

    const folderIds = await collectDescendantFolderIds(id, folder.categoria);
    const inClause = folderIds.map((fid) => `"${fid}"`).join(',');
    const itemsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_itens?pasta_id=in.(${inClause})&select=storage_path`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    );
    const items = itemsRes.ok ? await itemsRes.json().catch(() => []) : [];
    const paths = (Array.isArray(items) ? items : []).map((i) => i.storage_path).filter(Boolean);

    await deleteStoragePaths(paths);

    const delRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_pastas?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildSupabaseHeaders()
    });
    if (!delRes.ok) {
      return res.status(502).json({ success: false, message: 'Erro ao excluir pasta no Supabase.' });
    }

    emitPanelSync('arquivos', { action: 'delete_folder', id });
    return res.status(200).json({ success: true });
  }

  if (kind === 'file' || kind === 'files') {
    const rawIds = kind === 'files' ? (Array.isArray(body.ids) ? body.ids : []) : [body.id];
    const ids = rawIds.map((v) => String(v || '').trim()).filter((v) => UUID_RE.test(v));
    if (!ids.length) {
      return res.status(400).json({ success: false, message: 'Nenhum arquivo válido informado para exclusão.' });
    }

    const inClause = ids.map((fid) => `"${fid}"`).join(',');
    const itemsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/arquivos_itens?id=in.(${inClause})&select=id,storage_path`,
      { method: 'GET', headers: buildSupabaseHeaders() }
    );
    const items = itemsRes.ok ? await itemsRes.json().catch(() => []) : [];
    const paths = (Array.isArray(items) ? items : []).map((i) => i.storage_path).filter(Boolean);

    await deleteStoragePaths(paths);

    const delRes = await fetch(`${SUPABASE_URL}/rest/v1/arquivos_itens?id=in.(${inClause})`, {
      method: 'DELETE',
      headers: buildSupabaseHeaders()
    });
    if (!delRes.ok) {
      return res.status(502).json({ success: false, message: 'Erro ao excluir arquivo(s) no Supabase.' });
    }

    emitPanelSync('arquivos', { action: 'delete_files', ids });
    return res.status(200).json({ success: true, deletedCount: ids.length });
  }

  return res.status(400).json({ success: false, message: 'Operação de exclusão inválida.' });
}

function crc32Buffer(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const usedNames = new Set();

  for (const entry of entries) {
    let baseName = String(entry.name || 'arquivo').replace(/[\\/:*?"<>|]/g, '_');
    if (usedNames.has(baseName)) {
      const ext = path.extname(baseName);
      const stem = ext ? baseName.slice(0, -ext.length) : baseName;
      let idx = 2;
      while (usedNames.has(`${stem}_${idx}${ext}`)) idx += 1;
      baseName = `${stem}_${idx}${ext}`;
    }
    usedNames.add(baseName);

    const nameBuf = Buffer.from(baseName, 'utf8');
    const rawBuf = entry.data;
    const compressed = zlib.deflateRawSync(rawBuf);
    const crc = crc32Buffer(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, endRecord]);
}

async function handleDownloadZip(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawIds = Array.isArray(body.ids) ? body.ids : [];
  const ids = rawIds.map((v) => String(v || '').trim()).filter((v) => UUID_RE.test(v)).slice(0, 40);

  if (!ids.length) {
    return res.status(400).json({ success: false, message: 'Nenhum arquivo válido selecionado.' });
  }

  const inClause = ids.map((fid) => `"${fid}"`).join(',');
  const itemsRes = await fetch(
    `${SUPABASE_URL}/rest/v1/arquivos_itens?id=in.(${inClause})&select=id,nome,nome_original,storage_path`,
    { method: 'GET', headers: buildSupabaseHeaders() }
  );
  if (!itemsRes.ok) {
    return res.status(502).json({ success: false, message: 'Erro ao consultar arquivos para download.' });
  }

  const items = await itemsRes.json().catch(() => []);
  if (!Array.isArray(items) || !items.length) {
    return res.status(404).json({ success: false, message: 'Arquivos não encontrados.' });
  }

  const entries = [];
  for (const item of items) {
    const objectPath = String(item.storage_path || '').trim();
    if (!objectPath.startsWith(`${STORAGE_FOLDER}/`) || objectPath.includes('..')) continue;

    const fileRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });
    if (!fileRes.ok) continue;

    const arrBuf = await fileRes.arrayBuffer();
    const ext = path.extname(String(item.nome_original || '')) || '';
    const displayName = String(item.nome || item.nome_original || 'arquivo').trim();
    const finalName = ext && !displayName.toLowerCase().endsWith(ext.toLowerCase()) ? `${displayName}${ext}` : displayName;
    entries.push({ name: finalName, data: Buffer.from(arrBuf) });
  }

  if (!entries.length) {
    return res.status(502).json({ success: false, message: 'Não foi possível baixar os arquivos do armazenamento.' });
  }

  const zipBuffer = buildZipBuffer(entries);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="arquivos-theboss.zip"');
  res.setHeader('Content-Length', String(zipBuffer.length));
  return res.status(200).end(zipBuffer);
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sessionUser = await requireAdminSession(req, res);
  if (!sessionUser) return;

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ success: false, message: 'Configuração do Supabase ausente no servidor.' });
  }

  try {
    if (req.method === 'GET') return await handleGet(req, res);
    if (req.method === 'POST') {
      const action = String(req.body?.action || '').trim().toLowerCase();
      if (action === 'create_category') return await handleCreateCategory(req, res);
      if (action === 'create_folder') return await handleCreateFolder(req, res);
      if (action === 'upload_file') return await handleUploadFile(req, res);
      if (action === 'download_zip') return await handleDownloadZip(req, res);
      return res.status(400).json({ success: false, message: 'Ação POST inválida.' });
    }
    if (req.method === 'PATCH') return await handlePatch(req, res);
    if (req.method === 'DELETE') return await handleDelete(req, res);

    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro inesperado em /api/painel/arquivos:', err);
    return res.status(500).json({ success: false, message: 'Erro interno no servidor.' });
  }
}
