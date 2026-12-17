/**
 * Vercel Serverless Function: /api/painel/parcerias
 * Sincroniza o módulo /dashboard/parcerias com a tabela thebossburguerjundiai.parcerias no Supabase.
 * Suporta GET (paginação + filtros + contadores), PATCH (atualização de status) e DELETE.
 */

import fs from 'node:fs';
import path from 'node:path';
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

const ALLOWED_ORIGINS = [
  'https://www.thebossburger.com.br',
  'https://thebossburger.com.br',
  'https://www.thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.vercel.app'
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_STATUSES = new Set(['Pendente', 'Apto', 'Dispensado']);
const VALID_TYPES = new Set(['Influencers', 'Música', 'Serviço', 'Produto', 'Outros']);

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

function parseContentRangeTotal(headerValue, fallbackLength) {
  if (!headerValue) return fallbackLength;
  const parts = String(headerValue).split('/');
  const total = Number(parts[1]);
  return Number.isFinite(total) ? total : fallbackLength;
}

async function fetchStatusCounts() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/parcerias?select=status`, {
    method: 'GET',
    headers: buildSupabaseHeaders()
  });

  if (!res.ok) {
    return { total: 0, pendente: 0, apto: 0, dispensado: 0 };
  }

  const rows = await res.json().catch(() => []);
  const counts = { total: rows.length, pendente: 0, apto: 0, dispensado: 0 };

  for (const row of rows) {
    const st = String(row?.status || 'Pendente');
    if (st === 'Pendente') counts.pendente += 1;
    else if (st === 'Apto') counts.apto += 1;
    else if (st === 'Dispensado') counts.dispensado += 1;
  }

  return counts;
}

export default async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  const origin = req.headers.origin;
  if (origin && !isOriginAllowed(origin)) {
    return res.status(403).json({ success: false, message: 'Origem não autorizada.' });
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  res.setHeader('Access-Control-Allow-Credentials', 'true');
  const sessionUser = await requireAdminSession(req, res);
  if (!sessionUser) return;

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({
      success: false,
      message: 'Configuração do Supabase ausente no servidor.'
    });
  }

  try {
    if (req.method === 'GET') {
      const limit = Math.min(Math.max(parseInt(req.query?.limit || '20', 10) || 20, 1), 100);
      const offset = Math.max(parseInt(req.query?.offset || '0', 10) || 0, 0);
      const status = sanitizeText(String(req.query?.status || ''), 30);
      const tipo = sanitizeText(String(req.query?.tipo || ''), 30);
      const search = sanitizeText(String(req.query?.search || ''), 80);

      const params = new URLSearchParams();
      params.set(
        'select',
        'id,codigo,nome,telefone,tipo_parceria,instagram,tiktok,outros_links,descricao,origem,status,created_at,updated_at'
      );
      params.set('order', 'created_at.desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      if (status && VALID_STATUSES.has(status)) {
        params.set('status', `eq.${status}`);
      }
      if (tipo && VALID_TYPES.has(tipo)) {
        params.set('tipo_parceria', `eq.${tipo}`);
      }
      if (search) {
        const cleanSearch = search.replace(/[*(),]/g, ' ').trim();
        if (cleanSearch) {
          params.set(
            'or',
            `(nome.ilike.*${cleanSearch}*,telefone.ilike.*${cleanSearch}*,codigo.ilike.*${cleanSearch}*,instagram.ilike.*${cleanSearch}*,descricao.ilike.*${cleanSearch}*)`
          );
        }
      }

      const [listRes, counts] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/parcerias?${params.toString()}`, {
          method: 'GET',
          headers: buildSupabaseHeaders({ Prefer: 'count=exact' })
        }),
        fetchStatusCounts()
      ]);

      if (!listRes.ok) {
        const errText = await listRes.text().catch(() => '');
        return res.status(listRes.status).json({
          success: false,
          message: 'Erro ao consultar parcerias no Supabase.',
          detail: errText
        });
      }

      const rows = await listRes.json().catch(() => []);
      const totalFiltered = parseContentRangeTotal(listRes.headers.get('content-range'), rows.length);

      return res.status(200).json({
        success: true,
        items: Array.isArray(rows) ? rows : [],
        totalFiltered,
        counts
      });
    }

    if (req.method === 'PATCH') {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const id = sanitizeText(String(body.id || ''), 40);
      const status = sanitizeText(String(body.status || ''), 30);

      if (!UUID_RE.test(id)) {
        return res.status(400).json({ success: false, message: 'ID inválido.' });
      }
      if (!VALID_STATUSES.has(status)) {
        return res.status(400).json({ success: false, message: 'Status inválido.' });
      }

      const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/parcerias?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          status,
          updated_at: new Date().toISOString()
        })
      });

      if (!patchRes.ok) {
        const errText = await patchRes.text().catch(() => '');
        return res.status(patchRes.status).json({
          success: false,
          message: 'Erro ao atualizar status da parceria.',
          detail: errText
        });
      }

      const updated = await patchRes.json().catch(() => []);
      if (!Array.isArray(updated) || updated.length === 0) {
        return res.status(404).json({ success: false, message: 'Parceria não encontrada.' });
      }

      void emitPanelSync('parcerias', 'update');

      return res.status(200).json({
        success: true,
        item: updated[0],
        message: 'Status atualizado com sucesso.'
      });
    }

    if (req.method === 'DELETE') {
      const id = sanitizeText(String(req.query?.id || req.body?.id || ''), 40);
      if (!UUID_RE.test(id)) {
        return res.status(400).json({ success: false, message: 'ID inválido.' });
      }

      const delRes = await fetch(`${SUPABASE_URL}/rest/v1/parcerias?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: buildSupabaseHeaders({ Prefer: 'return=representation' })
      });

      if (!delRes.ok) {
        const errText = await delRes.text().catch(() => '');
        return res.status(delRes.status).json({
          success: false,
          message: 'Erro ao excluir parceria.',
          detail: errText
        });
      }

      const deleted = await delRes.json().catch(() => []);
      if (!Array.isArray(deleted) || deleted.length === 0) {
        return res.status(404).json({ success: false, message: 'Parceria não encontrada.' });
      }

      void emitPanelSync('parcerias', 'delete');

      return res.status(200).json({
        success: true,
        message: 'Parceria excluída com sucesso.'
      });
    }

    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/painel/parcerias:', err);
    return res.status(500).json({
      success: false,
      message: 'Erro interno no servidor.'
    });
  }
}
