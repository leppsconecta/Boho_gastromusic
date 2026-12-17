/**
 * Vercel Serverless Function: /api/painel/consumacoes
 * Sincroniza consumações/cortesias com a tabela thebossburguerjundiai.consumacoes no Supabase.
 * Suporta GET (LIMIT 20 + RPC contadores), POST (cadastro), PATCH e DELETE.
 */

import fs from 'node:fs';
import path from 'node:path';
import { emitPanelSync } from '../realtime-sync.js';
import { buildHistoricoActor, requireAdminSession } from '../auth.js';

function formatDateBrSimple(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

async function recordConsumacaoHistorico(sessionUser, entry) {
  try {
    const histUrl = `${SUPABASE_URL}/rest/v1/consumacoes_historico`;
    await fetch(histUrl, {
      method: 'POST',
      headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        consumacao_id: entry.consumacao_id || null,
        consumacao_codigo: sanitizeText(String(entry.consumacao_codigo || ''), 20),
        consumacao_nome: sanitizeText(String(entry.consumacao_nome || ''), 120),
        tipo: sanitizeText(String(entry.tipo || 'Voucher'), 30),
        evento: sanitizeText(String(entry.evento || ''), 80),
        destinatario: sanitizeText(String(entry.destinatario || ''), 120),
        telefone: sanitizeText(String(entry.telefone || ''), 40),
        acao: sanitizeText(String(entry.acao || 'Atualizado'), 40),
        detalhe: sanitizeText(String(entry.detalhe || ''), 200),
        ...buildHistoricoActor(sessionUser)
      })
    });
  } catch {
    // Não interrompe a operação principal
  }
}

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
const VALID_TIPOS = new Set(['Cortesia', 'Sorteio', 'Voucher']);
const VALID_STATUSES = new Set(['pendente', 'utilizado', 'expirado']);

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
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

function generateFourDigitCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function validateConsumacaoPayload(body) {
  const nome = sanitizeText(body.nome, 100);
  if (nome.length < 2) {
    return { error: 'Informe o nome do beneficiário (mínimo de 2 caracteres).' };
  }

  const contato = sanitizeText(body.contato, 60);
  const tipo = sanitizeText(body.tipo || 'Cortesia', 20);
  if (!VALID_TIPOS.has(tipo)) {
    return { error: 'Tipo inválido. Use Cortesia, Sorteio ou Voucher.' };
  }

  const evento = sanitizeText(body.evento || '', 80);
  const validade = sanitizeText(body.validade || '', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validade)) {
    return { error: 'Data de validade inválida (use YYYY-MM-DD).' };
  }

  const status = sanitizeText(body.status || 'pendente', 20).toLowerCase();
  if (!VALID_STATUSES.has(status)) {
    return { error: 'Status inválido.' };
  }

  const descricao = sanitizeText(body.descricao || '', 400);
  if (descricao.length < 3) {
    return { error: 'Informe a descrição do benefício/cortesia.' };
  }

  const rawFeedbackId = typeof body.feedback_id === 'string' ? body.feedback_id.trim() : '';
  const feedback_id = UUID_RE.test(rawFeedbackId) ? rawFeedbackId : null;

  const recorrencia = body.recorrencia && typeof body.recorrencia === 'object' ? body.recorrencia : null;
  const regra_beneficio = body.regra_beneficio && typeof body.regra_beneficio === 'object' ? body.regra_beneficio : null;
  const usos_consumidos = Array.isArray(body.usos_consumidos)
    ? body.usos_consumidos.map((u) => sanitizeText(String(u), 40)).filter(Boolean).slice(0, 200)
    : [];

  return {
    data: {
      nome,
      contato,
      tipo,
      evento,
      validade,
      status,
      descricao,
      feedback_id,
      recorrencia,
      regra_beneficio,
      usos_consumidos
    }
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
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
    'codigo',
    'nome',
    'contato',
    'tipo',
    'evento',
    'status',
    'validade',
    'descricao',
    'feedback_id',
    'recorrencia',
    'regra_beneficio',
    'usos_consumidos',
    'criado_em',
    'atualizado_em',
    'criado_por_id',
    'criado_por_email',
    'criado_por_nome'
  ].join(',');

  if (req.method === 'GET') {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const resource = sanitizeText(reqUrl.searchParams.get('resource') || '', 30).toLowerCase();

      if (resource === 'historico') {
        const histUrl = `${SUPABASE_URL}/rest/v1/consumacoes_historico?select=id,consumacao_id,consumacao_codigo,consumacao_nome,tipo,evento,destinatario,telefone,acao,detalhe,usuario_id,usuario_email,usuario_nome,enviado_em&order=enviado_em.desc&limit=80`;
        const histRes = await fetch(histUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders()
        });
        if (!histRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao carregar histórico de envios.' });
        }
        const items = await histRes.json();
        return res.status(200).json({ success: true, items: Array.isArray(items) ? items : [] });
      }

      const rawPage = parseInt(reqUrl.searchParams.get('page') || '1', 10);
      const rawLimit = parseInt(reqUrl.searchParams.get('limit') || '20', 10);
      const forPrint = reqUrl.searchParams.get('for_print') === '1';
      const maxLimit = forPrint ? 500 : 20;
      const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : 20;
      const offset = (page - 1) * limit;

      const statusParam = sanitizeText(reqUrl.searchParams.get('status') || 'all', 20).toLowerCase();
      const qParam = sanitizeText(reqUrl.searchParams.get('q') || '', 80)
        .replace(/[,()*]/g, ' ')
        .trim();

      const params = new URLSearchParams();
      params.set('select', selectCols);
      params.set('order', 'criado_em.desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      if (statusParam !== 'all' && VALID_STATUSES.has(statusParam)) {
        params.set('status', `eq.${statusParam}`);
      }

      if (qParam) {
        const pattern = `*${qParam}*`;
        params.set(
          'or',
          `(codigo.ilike.${pattern},nome.ilike.${pattern},contato.ilike.${pattern},evento.ilike.${pattern},descricao.ilike.${pattern})`
        );
      }

      const listUrl = `${SUPABASE_URL}/rest/v1/consumacoes?${params.toString()}`;
      const countsUrl = `${SUPABASE_URL}/rest/v1/rpc/painel_contadores_consumacoes`;

      const [listRes, countsRes] = await Promise.all([
        fetch(listUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders({ Prefer: 'count=exact' })
        }),
        fetch(countsUrl, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json'
          },
          body: '{}'
        })
      ]);

      if (!listRes.ok) {
        const errPayload = await listRes.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: errPayload?.message || 'Erro ao consultar consumações no Supabase.'
        });
      }

      const rows = await listRes.json();
      const contentRange = listRes.headers.get('content-range') || '';
      const totalMatch = contentRange.match(/\/(\d+)$/);
      const total = totalMatch ? parseInt(totalMatch[1], 10) : (Array.isArray(rows) ? rows.length : 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      let counts = { all: total, pendente: 0, utilizado: 0, expirado: 0 };
      if (countsRes.ok) {
        const rpcCounts = await countsRes.json().catch(() => null);
        if (rpcCounts && typeof rpcCounts === 'object') counts = rpcCounts;
      }

      const items = Array.isArray(rows) ? rows : [];
      return res.status(200).json({
        success: true,
        items,
        pagination: { page, limit, total, totalPages },
        counts
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao carregar consumações.' });
    }
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  if (req.method === 'POST') {
    if (body.action === 'log_historico') {
      const consumacao_id = typeof body.consumacao_id === 'string' && UUID_RE.test(body.consumacao_id.trim())
        ? body.consumacao_id.trim()
        : null;
      const consumacao_codigo = sanitizeText(String(body.consumacao_codigo || ''), 20);
      const consumacao_nome = sanitizeText(String(body.consumacao_nome || ''), 120);
      const tipo = sanitizeText(String(body.tipo || 'Cortesia'), 30);
      const evento = sanitizeText(String(body.evento || ''), 80);
      const destinatario = sanitizeText(String(body.destinatario || ''), 120);
      const telefone = sanitizeText(String(body.telefone || ''), 40);

      if (!consumacao_codigo || !destinatario) {
        return res.status(400).json({ success: false, message: 'Dados incompletos para registrar histórico.' });
      }

      try {
        const histUrl = `${SUPABASE_URL}/rest/v1/consumacoes_historico?select=id,consumacao_id,consumacao_codigo,consumacao_nome,tipo,evento,destinatario,telefone,acao,detalhe,usuario_id,usuario_email,usuario_nome,enviado_em`;
        const histRes = await fetch(histUrl, {
          method: 'POST',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({
            consumacao_id,
            consumacao_codigo,
            consumacao_nome,
            tipo,
            evento,
            destinatario,
            telefone,
            acao: 'Enviado WhatsApp',
            detalhe: '',
            ...buildHistoricoActor(sessionUser)
          })
        });
        if (!histRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao registrar histórico de envio.' });
        }
        const createdHist = await histRes.json();
        void emitPanelSync('consumacoes', 'historico');
        return res.status(201).json({
          success: true,
          entry: Array.isArray(createdHist) ? createdHist[0] : createdHist
        });
      } catch {
        return res.status(500).json({ success: false, message: 'Erro interno ao registrar histórico.' });
      }
    }

    const validated = validateConsumacaoPayload(body);
    if (validated.error) {
      return res.status(400).json({ success: false, message: validated.error });
    }

    const codigo = /^\d{4}$/.test(String(body.codigo || ''))
      ? String(body.codigo)
      : generateFourDigitCode();

    try {
      const actor = buildHistoricoActor(sessionUser);
      const url = `${SUPABASE_URL}/rest/v1/consumacoes?select=${selectCols}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          codigo,
          ...validated.data,
          criado_por_id: actor.usuario_id,
          criado_por_email: actor.usuario_email,
          criado_por_nome: actor.usuario_nome
        })
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: errPayload?.message || 'Erro ao cadastrar consumação no Supabase.'
        });
      }

      const created = await response.json();
      const createdRow = Array.isArray(created) ? created[0] : created;
      if (createdRow) {
        const valText = formatDateBrSimple(createdRow.validade);
        await recordConsumacaoHistorico(sessionUser, {
          consumacao_id: createdRow.id,
          consumacao_codigo: createdRow.codigo,
          consumacao_nome: createdRow.nome,
          tipo: createdRow.tipo || 'Voucher',
          evento: createdRow.evento || '',
          destinatario: createdRow.nome || '',
          telefone: createdRow.contato || '',
          acao: 'Criado',
          detalhe: valText ? `Validade: ${valText}` : `Status: ${createdRow.status || 'pendente'}`
        });
      }
      void emitPanelSync('consumacoes', 'insert');
      return res.status(201).json({
        success: true,
        consumacao: createdRow
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao cadastrar consumação.' });
    }
  }

  if (req.method === 'PATCH') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de consumação inválido.' });
    }

    let updateFields;
    const keys = Object.keys(body);
    const isPartialUpdate = keys.every((k) =>
      k === 'id' || k === 'status' || k === 'usos_consumidos' || k === 'recorrencia'
    );
    if (isPartialUpdate) {
      updateFields = { atualizado_em: new Date().toISOString() };
      if (Object.prototype.hasOwnProperty.call(body, 'status')) {
        const status = sanitizeText(body.status || '', 20).toLowerCase();
        if (!VALID_STATUSES.has(status)) {
          return res.status(400).json({ success: false, message: 'Status inválido.' });
        }
        updateFields.status = status;
      }
      if (Object.prototype.hasOwnProperty.call(body, 'usos_consumidos')) {
        updateFields.usos_consumidos = Array.isArray(body.usos_consumidos)
          ? body.usos_consumidos.map((u) => sanitizeText(String(u), 40)).filter(Boolean).slice(0, 200)
          : [];
      }
      if (Object.prototype.hasOwnProperty.call(body, 'recorrencia')) {
        updateFields.recorrencia =
          body.recorrencia && typeof body.recorrencia === 'object' ? body.recorrencia : null;
      }
    } else {
      const validated = validateConsumacaoPayload(body);
      if (validated.error) {
        return res.status(400).json({ success: false, message: validated.error });
      }
      updateFields = { ...validated.data, atualizado_em: new Date().toISOString() };
    }

    try {
      let prevRow = null;
      const prevRes = await fetch(
        `${SUPABASE_URL}/rest/v1/consumacoes?id=eq.${encodeURIComponent(id)}&select=id,codigo,nome,contato,tipo,evento,status,usos_consumidos`,
        { method: 'GET', headers: buildSupabaseHeaders() }
      );
      if (prevRes.ok) {
        const prevList = await prevRes.json().catch(() => null);
        if (Array.isArray(prevList) && prevList[0]) prevRow = prevList[0];
      }

      const url = `${SUPABASE_URL}/rest/v1/consumacoes?id=eq.${encodeURIComponent(id)}&select=${selectCols}`;
      const response = await fetch(url, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify(updateFields)
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: errPayload?.message || 'Erro ao atualizar consumação no Supabase.'
        });
      }

      const updated = await response.json();
      if (!Array.isArray(updated) || updated.length === 0) {
        return res.status(404).json({ success: false, message: 'Consumação não encontrada.' });
      }

      const updatedRow = updated[0];
      const details = [];
      if (prevRow && prevRow.status !== updatedRow.status) {
        details.push(`Status: ${prevRow.status} → ${updatedRow.status}`);
      }
      if (
        prevRow &&
        Array.isArray(updatedRow.usos_consumidos) &&
        (!Array.isArray(prevRow.usos_consumidos) || prevRow.usos_consumidos.length !== updatedRow.usos_consumidos.length)
      ) {
        details.push(`Usos marcados: ${updatedRow.usos_consumidos.length}`);
      }
      if (!details.length) {
        details.push('Dados atualizados');
      }

      await recordConsumacaoHistorico(sessionUser, {
        consumacao_id: updatedRow.id,
        consumacao_codigo: updatedRow.codigo,
        consumacao_nome: updatedRow.nome,
        tipo: updatedRow.tipo || 'Voucher',
        evento: updatedRow.evento || '',
        destinatario: updatedRow.nome || '',
        telefone: updatedRow.contato || '',
        acao: 'Atualizado',
        detalhe: details.join(' • ')
      });

      void emitPanelSync('consumacoes', 'update');
      return res.status(200).json({ success: true, consumacao: updatedRow });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao atualizar consumação.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador inválido.' });
    }

    try {
      const url = `${SUPABASE_URL}/rest/v1/consumacoes?id=eq.${encodeURIComponent(id)}`;
      const response = await fetch(url, {
        method: 'DELETE',
        headers: buildSupabaseHeaders({ Prefer: 'return=representation' })
      });

      if (!response.ok) {
        return res.status(502).json({ success: false, message: 'Erro ao excluir consumação.' });
      }

      const deleted = await response.json().catch(() => null);
      const deletedRow = Array.isArray(deleted) ? deleted[0] : null;
      if (deletedRow) {
        await recordConsumacaoHistorico(sessionUser, {
          consumacao_id: null,
          consumacao_codigo: deletedRow.codigo,
          consumacao_nome: deletedRow.nome,
          tipo: deletedRow.tipo || 'Voucher',
          evento: deletedRow.evento || '',
          destinatario: deletedRow.nome || '',
          telefone: deletedRow.contato || '',
          acao: 'Excluído',
          detalhe: `Status anterior: ${deletedRow.status || 'pendente'}`
        });
      }

      void emitPanelSync('consumacoes', 'delete');
      return res.status(200).json({ success: true });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao excluir consumação.' });
    }
  }

  return res.status(405).json({ success: false, message: 'Método não permitido.' });
}
