/**
 * Vercel Serverless Function: /api/painel/cardapio
 * Gerencia categorias, subcategorias, produtos e imagens (Storage: thebossburger/cardapio/)
 * nas tabelas thebossburguerjundiai.cardapio_categorias e thebossburguerjundiai.cardapio.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { emitPanelSync } from '../realtime-sync.js';
import { buildHistoricoActor, requireAdminSession } from '../auth.js';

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
const STORAGE_FOLDER = 'cardapio';
const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_ORIGINS = [
  'https://www.thebossburger.com.br',
  'https://thebossburger.com.br',
  'https://www.thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.vercel.app'
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function sanitizeText(value, maxLength = 255) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

async function recordCardapioHistorico(sessionUser, entry) {
  try {
    const histUrl = `${SUPABASE_URL}/rest/v1/cardapio_historico`;
    await fetch(histUrl, {
      method: 'POST',
      headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        item_id: entry.item_id || null,
        item_nome: sanitizeText(String(entry.item_nome || ''), 120),
        categoria_nome: sanitizeText(String(entry.categoria_nome || ''), 80),
        acao: sanitizeText(String(entry.acao || 'Atualizado'), 40),
        detalhe: sanitizeText(String(entry.detalhe || ''), 240),
        ...buildHistoricoActor(sessionUser)
      })
    });
  } catch {
    // Não interrompe a operação principal
  }
}

async function getCategoryNameById(categoryId) {
  if (!UUID_RE.test(String(categoryId || ''))) return '';
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}&select=nome`,
      { headers: buildSupabaseHeaders() }
    );
    const rows = res.ok ? await res.json() : [];
    return rows.length ? String(rows[0].nome || '') : '';
  } catch {
    return '';
  }
}

function formatPriceBRL(value) {
  const num = Number(value) || 0;
  return 'R$ ' + num.toFixed(2).replace('.', ',');
}

function verifyImageMagicBytes(buffer, ext) {
  if (!buffer || buffer.length < 12) return false;
  if (ext === 'jpg' || ext === 'jpeg') {
    return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
  }
  if (ext === 'png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
  }
  if (ext === 'webp') {
    return (
      buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
    );
  }
  return false;
}

function slugifyFolder(name) {
  const slug = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'geral';
}

function extractCardapioStoragePath(url) {
  if (typeof url !== 'string') return null;
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/${STORAGE_FOLDER}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const relativePath = url.slice(idx + marker.length).split('?')[0];
  if (!relativePath || relativePath.includes('..') || relativePath.startsWith('/') || relativePath.endsWith('/')) {
    return null;
  }
  const segments = relativePath.split('/');
  if (segments.length > 2 || segments.some((s) => !/^[a-zA-Z0-9._-]+$/.test(s))) {
    return null;
  }
  return `${STORAGE_FOLDER}/${relativePath}`;
}

async function deleteStorageImages(urls) {
  if (!Array.isArray(urls) || urls.length === 0) return;
  const paths = urls.map(extractCardapioStoragePath).filter(Boolean);
  if (paths.length === 0) return;

  await Promise.all(
    paths.map(async (objectPath) => {
      try {
        await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`, {
          method: 'DELETE',
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`
          }
        });
      } catch {
        // Best-effort cleanup
      }
    })
  );
}

async function uploadDataUrlImage(dataUrl, categoryFolder = 'geral') {
  const match = String(dataUrl).match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Formato de imagem inválido. Use JPG, PNG ou WebP.');
  }

  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const buffer = Buffer.from(match[2], 'base64');

  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Cada imagem deve ter no máximo 5MB.');
  }

  if (!verifyImageMagicBytes(buffer, ext)) {
    throw new Error('O conteúdo da imagem não corresponde ao formato declarado.');
  }

  const randomToken = crypto.randomBytes(12).toString('hex');
  const fileName = `${Date.now()}_${randomToken}.${ext}`;
  const safeFolder = slugifyFolder(categoryFolder);
  const objectPath = `${STORAGE_FOLDER}/${safeFolder}/${fileName}`;

  const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': mime,
      'cache-control': '31536000',
      'x-upsert': 'false'
    },
    body: buffer
  });

  if (!uploadRes.ok) {
    throw new Error('Falha ao enviar imagem para o Storage.');
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${objectPath}`;
}

async function processImagesList(rawImages, categoryFolder = 'geral') {
  if (!Array.isArray(rawImages)) return [];
  const slice = rawImages.slice(0, MAX_IMAGES);
  const resolved = [];

  for (const item of slice) {
    if (typeof item !== 'string' || !item.trim()) continue;
    const trimmed = item.trim();

    if (trimmed.startsWith('data:image/')) {
      const publicUrl = await uploadDataUrlImage(trimmed, categoryFolder);
      resolved.push(publicUrl);
    } else if (trimmed.startsWith('/assets/images/') || trimmed.startsWith('https://')) {
      resolved.push(trimmed.slice(0, 500));
    }
  }

  return resolved;
}

function mapCategoryRow(row) {
  return {
    id: row.id,
    name: row.nome,
    subcategories: Array.isArray(row.subcategorias) ? row.subcategorias : [],
    ordem: Number(row.ordem) || 0
  };
}

function mapProductRow(row) {
  return {
    id: row.id,
    categoryId: row.categoria_id,
    subcategory: row.subcategoria || '',
    name: row.nome,
    description: row.descricao || '',
    price: Number(row.preco) || 0,
    images: Array.isArray(row.imagens) ? row.imagens : [],
    destaque: Boolean(row.destaque),
    oculto: Boolean(row.oculto),
    promocional: Boolean(row.promocional),
    ordem: Number(row.ordem) || 0
  };
}

function validateProductPayload(body) {
  const nome = sanitizeText(String(body.name ?? body.nome ?? ''), 80);
  if (!nome || nome.length < 2) {
    return { error: 'Informe o nome do produto (mínimo 2 caracteres).' };
  }

  const categoriaId = String(body.categoryId ?? body.categoria_id ?? '').trim();
  if (!UUID_RE.test(categoriaId)) {
    return { error: 'Categoria inválida.' };
  }

  const subcategoria = sanitizeText(String(body.subcategory ?? body.subcategoria ?? ''), 40);
  const descricao = sanitizeText(String(body.description ?? body.descricao ?? ''), 240);
  const preco = Number(body.price ?? body.preco);
  if (!Number.isFinite(preco) || preco <= 0 || preco > 99999) {
    return { error: 'Informe um preço válido maior que zero.' };
  }

  return {
    data: {
      nome,
      categoria_id: categoriaId,
      subcategoria,
      descricao,
      preco: Math.round(preco * 100) / 100,
      destaque: Boolean(body.destaque),
      oculto: Boolean(body.oculto),
      promocional: Boolean(body.promocional)
    }
  };
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && !isOriginAllowed(origin)) {
    return res.status(403).json({ success: false, message: 'Origem não autorizada.' });
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const sessionUser = await requireAdminSession(req, res);
  if (!sessionUser) return;

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ success: false, message: 'Configuração do Supabase ausente.' });
  }

  try {
    if (req.method === 'GET') {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const resource = sanitizeText(reqUrl.searchParams.get('resource') || '', 30).toLowerCase();

      if (resource === 'historico') {
        const histUrl = `${SUPABASE_URL}/rest/v1/cardapio_historico?select=id,item_id,item_nome,categoria_nome,acao,detalhe,usuario_id,usuario_email,usuario_nome,criado_em&order=criado_em.desc&limit=80`;
        const histRes = await fetch(histUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders()
        });
        if (!histRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao carregar histórico do cardápio.' });
        }
        const items = await histRes.json();
        return res.status(200).json({ success: true, items: Array.isArray(items) ? items : [] });
      }

      const [catRes, prodRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?select=*&order=ordem.asc,criado_em.asc`, {
          headers: buildSupabaseHeaders()
        }),
        fetch(`${SUPABASE_URL}/rest/v1/cardapio?select=*&order=ordem.asc,criado_em.desc`, {
          headers: buildSupabaseHeaders()
        })
      ]);

      if (!catRes.ok || !prodRes.ok) {
        return res.status(502).json({ success: false, message: 'Erro ao consultar cardápio no banco.' });
      }

      const [catRows, prodRows] = await Promise.all([catRes.json(), prodRes.json()]);
      return res.status(200).json({
        success: true,
        categories: Array.isArray(catRows) ? catRows.map(mapCategoryRow) : [],
        products: Array.isArray(prodRows) ? prodRows.map(mapProductRow) : []
      });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};

    if (req.method === 'POST') {
      if (body.action === 'create_category') {
        const nome = sanitizeText(String(body.name ?? body.nome ?? ''), 40);
        if (!nome || nome.length < 2) {
          return res.status(400).json({ success: false, message: 'Informe o nome da categoria.' });
        }

        const existingRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio_categorias?select=id,nome,ordem`,
          { headers: buildSupabaseHeaders() }
        );
        const existingRows = existingRes.ok ? await existingRes.json() : [];
        if (existingRows.some((r) => String(r.nome).toLowerCase() === nome.toLowerCase())) {
          return res.status(409).json({ success: false, message: 'Já existe uma categoria com esse nome.' });
        }

        const nextOrder = existingRows.reduce((max, r) => Math.max(max, Number(r.ordem) || 0), 0) + 1;
        const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias`, {
          method: 'POST',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({ nome, subcategorias: [], ordem: nextOrder })
        });

        if (!insertRes.ok) {
          return res.status(502).json({ success: false, message: 'Não foi possível criar a categoria.' });
        }

        const [created] = await insertRes.json();
        await recordCardapioHistorico(sessionUser, {
          acao: 'Categoria criada',
          item_nome: nome,
          categoria_nome: nome
        });
        await emitPanelSync('cardapio', 'create_category');
        return res.status(201).json({ success: true, category: mapCategoryRow(created) });
      }

      if (body.action === 'create_subcategory') {
        const categoryId = String(body.categoryId ?? body.categoria_id ?? '').trim();
        const subName = sanitizeText(String(body.name ?? body.nome ?? ''), 40);
        if (!UUID_RE.test(categoryId)) {
          return res.status(400).json({ success: false, message: 'Categoria inválida.' });
        }
        if (!subName || subName.length < 2) {
          return res.status(400).json({ success: false, message: 'Informe o nome da subcategoria.' });
        }

        const catRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}&select=*`,
          { headers: buildSupabaseHeaders() }
        );
        const catRows = catRes.ok ? await catRes.json() : [];
        if (!catRows.length) {
          return res.status(404).json({ success: false, message: 'Categoria não encontrada.' });
        }

        const currentSubs = Array.isArray(catRows[0].subcategorias) ? catRows[0].subcategorias : [];
        if (currentSubs.some((s) => String(s).toLowerCase() === subName.toLowerCase())) {
          return res.status(409).json({ success: false, message: 'Essa subcategoria já existe nesta categoria.' });
        }

        const updatedSubs = [...currentSubs, subName];
        const patchRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}`,
          {
            method: 'PATCH',
            headers: buildSupabaseHeaders({
              'Content-Type': 'application/json',
              Prefer: 'return=representation'
            }),
            body: JSON.stringify({
              subcategorias: updatedSubs,
              atualizado_em: new Date().toISOString()
            })
          }
        );

        if (!patchRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao adicionar subcategoria.' });
        }

        const [updated] = await patchRes.json();
        await recordCardapioHistorico(sessionUser, {
          acao: 'Subcategoria criada',
          item_nome: subName,
          categoria_nome: catRows[0].nome || ''
        });
        await emitPanelSync('cardapio', 'create_subcategory');
        return res.status(200).json({ success: true, category: mapCategoryRow(updated) });
      }

      // Create product
      const validated = validateProductPayload(body);
      if (validated.error) {
        return res.status(400).json({ success: false, message: validated.error });
      }

      const catNome = await getCategoryNameById(validated.data.categoria_id);
      const imagens = await processImagesList(body.images ?? body.imagens, catNome);
      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio`, {
        method: 'POST',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          ...validated.data,
          imagens
        })
      });

      if (!insertRes.ok) {
        await deleteStorageImages(imagens);
        return res.status(502).json({ success: false, message: 'Não foi possível salvar o produto.' });
      }

      const [created] = await insertRes.json();
      const detailParts = [formatPriceBRL(created.preco)];
      if (created.subcategoria) detailParts.push(created.subcategoria);
      if (created.oculto) detailParts.push('Oculto');
      await recordCardapioHistorico(sessionUser, {
        item_id: created.id,
        item_nome: created.nome,
        categoria_nome: catNome,
        acao: 'Produto criado',
        detalhe: detailParts.join(' • ')
      });
      await emitPanelSync('cardapio', 'create_product');
      return res.status(201).json({ success: true, product: mapProductRow(created) });
    }

    if (req.method === 'PATCH') {
      if (body.action === 'rename_category') {
        const id = String(body.id || '').trim();
        const nome = sanitizeText(String(body.name ?? body.nome ?? ''), 40);
        if (!UUID_RE.test(id)) {
          return res.status(400).json({ success: false, message: 'Categoria inválida.' });
        }
        if (!nome || nome.length < 2) {
          return res.status(400).json({ success: false, message: 'Informe um nome válido para a categoria.' });
        }

        const allRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?select=*`, {
          headers: buildSupabaseHeaders()
        });
        const allRows = allRes.ok ? await allRes.json() : [];
        const current = allRows.find((r) => r.id === id);
        if (!current) {
          return res.status(404).json({ success: false, message: 'Categoria não encontrada.' });
        }
        if (allRows.some((r) => r.id !== id && String(r.nome).toLowerCase() === nome.toLowerCase())) {
          return res.status(409).json({ success: false, message: 'Já existe uma categoria com esse nome.' });
        }

        const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${id}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({ nome, atualizado_em: new Date().toISOString() })
        });
        if (!patchRes.ok) {
          return res.status(502).json({ success: false, message: 'Não foi possível renomear a categoria.' });
        }

        const [updated] = await patchRes.json();
        await recordCardapioHistorico(sessionUser, {
          acao: 'Categoria renomeada',
          item_nome: nome,
          categoria_nome: nome,
          detalhe: `${current.nome} → ${nome}`
        });
        await emitPanelSync('cardapio', 'rename_category');
        return res.status(200).json({ success: true, category: mapCategoryRow(updated) });
      }

      if (body.action === 'rename_subcategory') {
        const categoryId = String(body.categoryId ?? body.categoria_id ?? '').trim();
        const oldName = sanitizeText(String(body.oldName ?? ''), 40);
        const newName = sanitizeText(String(body.newName ?? ''), 40);
        if (!UUID_RE.test(categoryId)) {
          return res.status(400).json({ success: false, message: 'Categoria inválida.' });
        }
        if (!oldName || !newName || newName.length < 2) {
          return res.status(400).json({ success: false, message: 'Informe um nome válido para a subcategoria.' });
        }

        const catRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}&select=*`,
          { headers: buildSupabaseHeaders() }
        );
        const catRows = catRes.ok ? await catRes.json() : [];
        if (!catRows.length) {
          return res.status(404).json({ success: false, message: 'Categoria não encontrada.' });
        }

        const currentSubs = Array.isArray(catRows[0].subcategorias) ? catRows[0].subcategorias : [];
        const targetIndex = currentSubs.findIndex((s) => s === oldName);
        if (targetIndex === -1) {
          return res.status(404).json({ success: false, message: 'Subcategoria não encontrada.' });
        }
        if (
          currentSubs.some(
            (s, idx) => idx !== targetIndex && String(s).toLowerCase() === newName.toLowerCase()
          )
        ) {
          return res.status(409).json({ success: false, message: 'Já existe uma subcategoria com esse nome.' });
        }

        const updatedSubs = [...currentSubs];
        updatedSubs[targetIndex] = newName;

        const patchCatRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({
            subcategorias: updatedSubs,
            atualizado_em: new Date().toISOString()
          })
        });
        if (!patchCatRes.ok) {
          return res.status(502).json({ success: false, message: 'Não foi possível renomear a subcategoria.' });
        }

        const encodedOld = encodeURIComponent(oldName);
        await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio?categoria_id=eq.${categoryId}&subcategoria=eq.${encodedOld}`,
          {
            method: 'PATCH',
            headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              subcategoria: newName,
              atualizado_em: new Date().toISOString()
            })
          }
        );

        const [updated] = await patchCatRes.json();
        await recordCardapioHistorico(sessionUser, {
          acao: 'Subcategoria renomeada',
          item_nome: newName,
          categoria_nome: catRows[0].nome || '',
          detalhe: `${oldName} → ${newName}`
        });
        await emitPanelSync('cardapio', 'rename_subcategory');
        return res.status(200).json({
          success: true,
          category: mapCategoryRow(updated),
          oldName,
          newName
        });
      }

      const id = String(body.id || '').trim();
      if (!UUID_RE.test(id)) {
        return res.status(400).json({ success: false, message: 'ID do produto inválido.' });
      }

      const validated = validateProductPayload(body);
      if (validated.error) {
        return res.status(400).json({ success: false, message: validated.error });
      }

      const existingRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio?id=eq.${id}&select=*`, {
        headers: buildSupabaseHeaders()
      });
      const existingRows = existingRes.ok ? await existingRes.json() : [];
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Produto não encontrado.' });
      }

      const catNome = await getCategoryNameById(validated.data.categoria_id);
      const previousImages = Array.isArray(existingRows[0].imagens) ? existingRows[0].imagens : [];
      const newImages = await processImagesList(body.images ?? body.imagens, catNome);

      const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio?id=eq.${id}`, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          ...validated.data,
          imagens: newImages,
          atualizado_em: new Date().toISOString()
        })
      });

      if (!patchRes.ok) {
        const newlyUploaded = newImages.filter((url) => !previousImages.includes(url));
        await deleteStorageImages(newlyUploaded);
        return res.status(502).json({ success: false, message: 'Não foi possível atualizar o produto.' });
      }

      const removedImages = previousImages.filter((url) => !newImages.includes(url));
      if (removedImages.length > 0) {
        await deleteStorageImages(removedImages);
      }

      const [updated] = await patchRes.json();
      const prevRow = existingRows[0];
      const changes = [];
      if (Number(prevRow.preco) !== Number(updated.preco)) {
        changes.push(`${formatPriceBRL(prevRow.preco)} → ${formatPriceBRL(updated.preco)}`);
      }
      if (Boolean(prevRow.oculto) !== Boolean(updated.oculto)) {
        changes.push(updated.oculto ? 'Ocultado do MENU' : 'Exibido no MENU');
      }
      if (Boolean(prevRow.destaque) !== Boolean(updated.destaque)) {
        changes.push(updated.destaque ? 'Marcado Destaque' : 'Removido Destaque');
      }
      if (Boolean(prevRow.promocional) !== Boolean(updated.promocional)) {
        changes.push(updated.promocional ? 'Marcado Promocional' : 'Removido Promocional');
      }
      if (removedImages.length > 0) {
        changes.push(`${removedImages.length} img removida(s)`);
      }
      await recordCardapioHistorico(sessionUser, {
        item_id: updated.id,
        item_nome: updated.nome,
        categoria_nome: catNome,
        acao: 'Produto atualizado',
        detalhe: changes.length ? changes.join(' • ') : formatPriceBRL(updated.preco)
      });
      await emitPanelSync('cardapio', 'update_product');
      return res.status(200).json({ success: true, product: mapProductRow(updated) });
    }

    if (req.method === 'DELETE') {
      if (body.action === 'delete_category') {
        const id = String(body.id || '').trim();
        if (!UUID_RE.test(id)) {
          return res.status(400).json({ success: false, message: 'Categoria inválida.' });
        }

        const catRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${id}&select=id,nome`,
          { headers: buildSupabaseHeaders() }
        );
        const catRows = catRes.ok ? await catRes.json() : [];
        if (!catRows.length) {
          return res.status(404).json({ success: false, message: 'Categoria não encontrada.' });
        }

        const prodCheckRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio?categoria_id=eq.${id}&select=id&limit=1`,
          { headers: buildSupabaseHeaders() }
        );
        const prodCheckRows = prodCheckRes.ok ? await prodCheckRes.json() : [];
        if (prodCheckRows.length > 0) {
          return res.status(409).json({
            success: false,
            message: 'Exclua ou mova os produtos desta categoria antes de excluí-la.'
          });
        }

        const delCatRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${id}`, {
          method: 'DELETE',
          headers: buildSupabaseHeaders()
        });
        if (!delCatRes.ok) {
          return res.status(502).json({ success: false, message: 'Não foi possível excluir a categoria.' });
        }

        await recordCardapioHistorico(sessionUser, {
          acao: 'Categoria excluída',
          item_nome: catRows[0].nome || '',
          categoria_nome: catRows[0].nome || ''
        });
        await emitPanelSync('cardapio', 'delete_category');
        return res.status(200).json({ success: true });
      }

      if (body.action === 'delete_subcategory') {
        const categoryId = String(body.categoryId ?? body.categoria_id ?? '').trim();
        const subName = sanitizeText(String(body.name ?? ''), 40);
        if (!UUID_RE.test(categoryId) || !subName) {
          return res.status(400).json({ success: false, message: 'Dados inválidos para excluir subcategoria.' });
        }

        const catRes = await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}&select=*`,
          { headers: buildSupabaseHeaders() }
        );
        const catRows = catRes.ok ? await catRes.json() : [];
        if (!catRows.length) {
          return res.status(404).json({ success: false, message: 'Categoria não encontrada.' });
        }

        const currentSubs = Array.isArray(catRows[0].subcategorias) ? catRows[0].subcategorias : [];
        const updatedSubs = currentSubs.filter((s) => s !== subName);
        if (updatedSubs.length === currentSubs.length) {
          return res.status(404).json({ success: false, message: 'Subcategoria não encontrada.' });
        }

        const patchCatRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?id=eq.${categoryId}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({
            subcategorias: updatedSubs,
            atualizado_em: new Date().toISOString()
          })
        });
        if (!patchCatRes.ok) {
          return res.status(502).json({ success: false, message: 'Não foi possível excluir a subcategoria.' });
        }

        const encodedName = encodeURIComponent(subName);
        await fetch(
          `${SUPABASE_URL}/rest/v1/cardapio?categoria_id=eq.${categoryId}&subcategoria=eq.${encodedName}`,
          {
            method: 'PATCH',
            headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              subcategoria: '',
              atualizado_em: new Date().toISOString()
            })
          }
        );

        const [updated] = await patchCatRes.json();
        await recordCardapioHistorico(sessionUser, {
          acao: 'Subcategoria excluída',
          item_nome: subName,
          categoria_nome: catRows[0].nome || ''
        });
        await emitPanelSync('cardapio', 'delete_subcategory');
        return res.status(200).json({ success: true, category: mapCategoryRow(updated) });
      }

      const id = String(body.id || '').trim();
      if (!UUID_RE.test(id)) {
        return res.status(400).json({ success: false, message: 'ID do produto inválido.' });
      }

      const existingRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio?id=eq.${id}&select=id,nome,categoria_id,preco,imagens`, {
        headers: buildSupabaseHeaders()
      });
      const existingRows = existingRes.ok ? await existingRes.json() : [];
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Produto não encontrado.' });
      }

      const delRes = await fetch(`${SUPABASE_URL}/rest/v1/cardapio?id=eq.${id}`, {
        method: 'DELETE',
        headers: buildSupabaseHeaders()
      });

      if (!delRes.ok) {
        return res.status(502).json({ success: false, message: 'Não foi possível excluir o produto.' });
      }

      const deletedRow = existingRows[0];
      const previousImages = Array.isArray(deletedRow.imagens) ? deletedRow.imagens : [];
      await deleteStorageImages(previousImages);

      const catNome = await getCategoryNameById(deletedRow.categoria_id);
      await recordCardapioHistorico(sessionUser, {
        item_nome: deletedRow.nome || '',
        categoria_nome: catNome,
        acao: 'Produto excluído',
        detalhe: formatPriceBRL(deletedRow.preco)
      });

      await emitPanelSync('cardapio', 'delete_product');
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/painel/cardapio:', err);
    return res.status(500).json({
      success: false,
      message: err instanceof Error && err.message ? err.message : 'Erro interno no servidor.'
    });
  }
}
