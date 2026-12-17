/**
 * Vercel Serverless Function: /api/painel/curriculos
 * Sincroniza o módulo /dashboard/curriculo com a tabela thebossburguerjundiai.curriculos no Supabase.
 * Suporta GET (listagem paginada LIMIT 20 + busca), PATCH (atualização de status) e DELETE (exclusão).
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
const VALID_STATUSES = new Set(['novo', 'descartado', 'apto']);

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

async function parseSupabaseError(response, fallbackMsg) {
  const payload = await response.json().catch(() => null);
  const code = payload && payload.code ? String(payload.code) : '';
  const msg = payload && payload.message ? String(payload.message) : '';

  if (code === 'PGRST106') {
    return {
      status: 500,
      message: `Schema "${SCHEMA}" não está exposto na Data API do Supabase (PGRST106).`
    };
  }
  if (response.status === 401 || response.status === 403 || code === '42501') {
    return {
      status: 403,
      message: 'Acesso bloqueado pelo RLS da tabela curriculos. Configure SUPABASE_SERVICE_ROLE_KEY.'
    };
  }
  return {
    status: 502,
    message: msg ? `${fallbackMsg} (${code || response.status}: ${msg})` : fallbackMsg
  };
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
      message: 'Variáveis de ambiente do Supabase não configuradas.'
    });
  }

  const selectCols = [
    'id',
    'created_at',
    'nome',
    'telefone',
    'sexo',
    'faixa_etaria',
    'cidade',
    'bairro',
    'cargo',
    'mensagem',
    'arquivo_url',
    'arquivo_nome',
    'status'
  ].join(',');

  if (req.method === 'GET') {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const rawPage = parseInt(reqUrl.searchParams.get('page') || '1', 10);
      const rawLimit = parseInt(reqUrl.searchParams.get('limit') || '20', 10);
      const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 20) : 20;
      const offset = (page - 1) * limit;

      const statusParam = sanitizeText(reqUrl.searchParams.get('status') || 'all', 20).toLowerCase();
      const qParam = sanitizeText(reqUrl.searchParams.get('q') || '', 80)
        .replace(/[,()*]/g, ' ')
        .trim();

      const params = new URLSearchParams();
      params.set('select', selectCols);
      params.set('order', 'created_at.desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      if (statusParam && statusParam !== 'all' && VALID_STATUSES.has(statusParam)) {
        params.set('status', `eq.${statusParam}`);
      }

      if (qParam) {
        const pattern = `*${qParam}*`;
        params.set(
          'or',
          `(nome.ilike.${pattern},cargo.ilike.${pattern},telefone.ilike.${pattern},cidade.ilike.${pattern},bairro.ilike.${pattern})`
        );
      }

      const listUrl = `${SUPABASE_URL}/rest/v1/curriculos?${params.toString()}`;
      const listRes = await fetch(listUrl, {
        method: 'GET',
        headers: buildSupabaseHeaders({ Prefer: 'count=exact' })
      });

      if (!listRes.ok) {
        const errInfo = await parseSupabaseError(listRes, 'Erro ao consultar currículos no Supabase.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      const rows = await listRes.json();
      const contentRange = listRes.headers.get('content-range') || '';
      const totalMatch = contentRange.match(/\/(\d+)$/);
      const total = totalMatch ? parseInt(totalMatch[1], 10) : (Array.isArray(rows) ? rows.length : 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return res.status(200).json({
        success: true,
        items: Array.isArray(rows) ? rows : [],
        pagination: { page, limit, total, totalPages }
      });
    } catch {
      console.error('Erro interno em GET /api/painel/curriculos');
      return res.status(500).json({ success: false, message: 'Erro interno ao carregar currículos.' });
    }
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  if (req.method === 'PATCH') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de currículo inválido.' });
    }

    const status = sanitizeText(String(body.status || ''), 20).toLowerCase();
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status inválido. Use: novo, descartado ou apto.'
      });
    }

    try {
      const url = `${SUPABASE_URL}/rest/v1/curriculos?id=eq.${encodeURIComponent(id)}&select=${encodeURIComponent(selectCols)}`;
      const response = await fetch(url, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({ status })
      });

      if (!response.ok) {
        const errInfo = await parseSupabaseError(response, 'Erro ao atualizar status do currículo.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      const updated = await response.json().catch(() => null);
      if (!Array.isArray(updated) || updated.length === 0) {
        return res.status(404).json({ success: false, message: 'Currículo não encontrado.' });
      }

      void emitPanelSync('curriculos', 'update');
      return res.status(200).json({ success: true, curriculo: updated[0] });
    } catch {
      console.error('Erro interno em PATCH /api/painel/curriculos');
      return res.status(500).json({ success: false, message: 'Erro interno ao atualizar currículo.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de currículo inválido.' });
    }

    try {
      const url = `${SUPABASE_URL}/rest/v1/curriculos?id=eq.${encodeURIComponent(id)}`;
      const response = await fetch(url, {
        method: 'DELETE',
        headers: buildSupabaseHeaders({ Prefer: 'return=representation' })
      });

      if (!response.ok) {
        const errInfo = await parseSupabaseError(response, 'Erro ao excluir currículo no Supabase.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      void emitPanelSync('curriculos', 'delete');
      return res.status(200).json({ success: true });
    } catch {
      console.error('Erro interno em DELETE /api/painel/curriculos');
      return res.status(500).json({ success: false, message: 'Erro interno ao excluir currículo.' });
    }
  }

  return res.status(405).json({ success: false, message: 'Método não permitido.' });
}
