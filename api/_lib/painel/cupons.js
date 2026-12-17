/**
 * Vercel Serverless Function: /api/painel/cupons
 * Sincroniza o módulo /dashboard/cupons com as tabelas
 * thebossburguerjundiai.cupons e thebossburguerjundiai.cupons_historico no Supabase.
 */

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

function generateFourDigitCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function recordCupomHistorico(sessionUser, entry) {
  try {
    const histUrl = `${SUPABASE_URL}/rest/v1/cupons_historico`;
    await fetch(histUrl, {
      method: 'POST',
      headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        cupom_id: entry.cupom_id || null,
        cupom_codigo: sanitizeText(String(entry.cupom_codigo || ''), 16),
        cupom_titulo: sanitizeText(String(entry.cupom_titulo || ''), 120),
        codigo_link: sanitizeText(String(entry.codigo_link || ''), 300),
        destinatario: sanitizeText(String(entry.destinatario || ''), 120),
        telefone: sanitizeText(String(entry.telefone || ''), 40),
        mensagem: sanitizeText(String(entry.mensagem || ''), 1000),
        acao: sanitizeText(String(entry.acao || 'Atualizado'), 40),
        detalhe: sanitizeText(String(entry.detalhe || ''), 200),
        ...buildHistoricoActor(sessionUser)
      })
    });
  } catch {
    // Não interrompe a operação principal
  }
}

function validateCupomPayload(body, { partial = false } = {}) {
  const result = {};

  if (!partial || body.titulo !== undefined) {
    const titulo = sanitizeText(String(body.titulo || ''), 80);
    if (titulo.length < 2) {
      return { error: 'Informe um título para o cupom (mínimo 2 caracteres).' };
    }
    result.titulo = titulo;
  }

  if (!partial || body.descricao !== undefined) {
    const descricao = sanitizeText(String(body.descricao || ''), 280);
    if (descricao.length < 4) {
      return { error: 'Informe a descrição ou regras do cupom (mínimo 4 caracteres).' };
    }
    result.descricao = descricao;
  }

  if (!partial || body.codigo_link !== undefined || body.codigoLink !== undefined) {
    const rawLink = body.codigo_link !== undefined ? body.codigo_link : body.codigoLink;
    const codigo_link = sanitizeText(String(rawLink || ''), 300);
    if (codigo_link.length < 2) {
      return { error: 'Informe o link ou código do cupom.' };
    }
    result.codigo_link = codigo_link;
  }

  if (body.ativo !== undefined) {
    if (typeof body.ativo !== 'boolean') {
      return { error: 'Status ativo/inativo inválido.' };
    }
    result.ativo = body.ativo;
  } else if (!partial) {
    result.ativo = true;
  }

  return { data: result };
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

  const cupomCols = [
    'id',
    'codigo',
    'titulo',
    'descricao',
    'codigo_link',
    'ativo',
    'criado_por_id',
    'criado_por_email',
    'criado_por_nome',
    'criado_em',
    'atualizado_em'
  ].join(',');

  const historicoCols = [
    'id',
    'cupom_id',
    'cupom_codigo',
    'cupom_titulo',
    'codigo_link',
    'destinatario',
    'telefone',
    'mensagem',
    'acao',
    'detalhe',
    'usuario_id',
    'usuario_email',
    'usuario_nome',
    'enviado_em'
  ].join(',');

  if (req.method === 'GET') {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const resource = sanitizeText(reqUrl.searchParams.get('resource') || '', 30).toLowerCase();
      const qParam = sanitizeText(reqUrl.searchParams.get('q') || '', 80)
        .replace(/[,()*]/g, ' ')
        .trim();

      if (resource === 'historico') {
        const params = new URLSearchParams();
        params.set('select', historicoCols);
        params.set('order', 'enviado_em.desc');
        params.set('limit', '80');

        if (qParam) {
          const pattern = `*${qParam}*`;
          params.set(
            'or',
            `(acao.ilike.${pattern},cupom_codigo.ilike.${pattern},cupom_titulo.ilike.${pattern},destinatario.ilike.${pattern},telefone.ilike.${pattern},detalhe.ilike.${pattern},usuario_nome.ilike.${pattern})`
          );
        }

        const histUrl = `${SUPABASE_URL}/rest/v1/cupons_historico?${params.toString()}`;
        const histRes = await fetch(histUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders()
        });

        if (!histRes.ok) {
          const errPayload = await histRes.json().catch(() => null);
          return res.status(502).json({
            success: false,
            message: errPayload?.message || 'Erro ao consultar histórico de cupons.'
          });
        }

        const items = await histRes.json();
        return res.status(200).json({
          success: true,
          items: Array.isArray(items) ? items : []
        });
      }

      const params = new URLSearchParams();
      params.set('select', cupomCols);
      params.set('order', 'criado_em.desc');
      params.set('limit', '100');

      if (qParam) {
        const pattern = `*${qParam}*`;
        params.set(
          'or',
          `(codigo.ilike.${pattern},titulo.ilike.${pattern},descricao.ilike.${pattern},codigo_link.ilike.${pattern})`
        );
      }

      const listUrl = `${SUPABASE_URL}/rest/v1/cupons?${params.toString()}`;
      const listRes = await fetch(listUrl, {
        method: 'GET',
        headers: buildSupabaseHeaders()
      });

      if (!listRes.ok) {
        const errPayload = await listRes.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: errPayload?.message || 'Erro ao consultar cupons no Supabase.'
        });
      }

      const rows = await listRes.json();
      return res.status(200).json({
        success: true,
        items: Array.isArray(rows) ? rows : []
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao carregar cupons.' });
    }
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  if (req.method === 'POST') {
    if (body.action === 'log_historico') {
      const cupom_id = typeof body.cupom_id === 'string' && UUID_RE.test(body.cupom_id.trim())
        ? body.cupom_id.trim()
        : null;
      const cupom_codigo = sanitizeText(String(body.cupom_codigo || ''), 16);
      const cupom_titulo = sanitizeText(String(body.cupom_titulo || ''), 120);
      const codigo_link = sanitizeText(String(body.codigo_link || ''), 300);
      const destinatario = sanitizeText(String(body.destinatario || ''), 120) || 'WhatsApp manual';
      const telefone = sanitizeText(String(body.telefone || ''), 40);
      const mensagem = sanitizeText(String(body.mensagem || ''), 1000);
      const acao = sanitizeText(String(body.acao || 'Enviado WhatsApp'), 40);
      const detalhe = sanitizeText(String(body.detalhe || ''), 200);

      if (!cupom_codigo || !cupom_titulo || !telefone) {
        return res.status(400).json({ success: false, message: 'Dados incompletos para registrar histórico do cupom.' });
      }

      try {
        const histUrl = `${SUPABASE_URL}/rest/v1/cupons_historico?select=${historicoCols}`;
        const histRes = await fetch(histUrl, {
          method: 'POST',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({
            cupom_id,
            cupom_codigo,
            cupom_titulo,
            codigo_link,
            destinatario,
            telefone,
            mensagem,
            acao,
            detalhe,
            ...buildHistoricoActor(sessionUser)
          })
        });

        if (!histRes.ok) {
          const errPayload = await histRes.json().catch(() => null);
          return res.status(502).json({
            success: false,
            message: errPayload?.message || 'Erro ao registrar envio no histórico.'
          });
        }

        const inserted = await histRes.json();
        const item = Array.isArray(inserted) ? inserted[0] : inserted;
        void emitPanelSync('cupons', 'historico');
        return res.status(201).json({ success: true, item });
      } catch {
        return res.status(500).json({ success: false, message: 'Erro interno ao registrar histórico do cupom.' });
      }
    }

    const validated = validateCupomPayload(body, { partial: false });
    if (validated.error) {
      return res.status(400).json({ success: false, message: validated.error });
    }

    try {
      let insertedRow = null;
      let lastError = null;

      for (let attempt = 0; attempt < 10; attempt += 1) {
        const codigo = generateFourDigitCode();
        const insertUrl = `${SUPABASE_URL}/rest/v1/cupons?select=${cupomCols}`;
        const response = await fetch(insertUrl, {
          method: 'POST',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({
            codigo,
            ...validated.data,
            criado_por_id: sessionUser.id || null,
            criado_por_email: sanitizeText(sessionUser.email || '', 120),
            criado_por_nome: sanitizeText(sessionUser.nome || sessionUser.email || '', 120)
          })
        });

        if (response.ok) {
          const created = await response.json();
          insertedRow = Array.isArray(created) ? created[0] : created;
          break;
        }

        const errPayload = await response.json().catch(() => null);
        lastError = errPayload?.message || 'Erro ao cadastrar cupom no Supabase.';
        if (errPayload?.code === '23505') {
          continue;
        }
        return res.status(502).json({ success: false, message: lastError });
      }

      if (!insertedRow) {
        return res.status(502).json({
          success: false,
          message: lastError || 'Não foi possível gerar um código único para o cupom.'
        });
      }

      await recordCupomHistorico(sessionUser, {
        cupom_id: insertedRow.id,
        cupom_codigo: insertedRow.codigo,
        cupom_titulo: insertedRow.titulo,
        codigo_link: insertedRow.codigo_link || '',
        acao: 'Criado',
        detalhe: insertedRow.ativo ? 'Ativo' : 'Inativo'
      });

      void emitPanelSync('cupons', 'create');
      return res.status(201).json({ success: true, cupom: insertedRow });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao cadastrar cupom.' });
    }
  }

  if (req.method === 'PATCH') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de cupom inválido.' });
    }

    const validated = validateCupomPayload(body, { partial: true });
    if (validated.error) {
      return res.status(400).json({ success: false, message: validated.error });
    }

    const updateFields = validated.data;
    if (!Object.keys(updateFields).length) {
      return res.status(400).json({ success: false, message: 'Nenhum campo válido informado para atualização.' });
    }

    try {
      let prevRow = null;
      const prevRes = await fetch(
        `${SUPABASE_URL}/rest/v1/cupons?id=eq.${encodeURIComponent(id)}&select=id,codigo,titulo,descricao,codigo_link,ativo`,
        { method: 'GET', headers: buildSupabaseHeaders() }
      );
      if (prevRes.ok) {
        const prevList = await prevRes.json().catch(() => null);
        if (Array.isArray(prevList) && prevList[0]) prevRow = prevList[0];
      }

      const url = `${SUPABASE_URL}/rest/v1/cupons?id=eq.${encodeURIComponent(id)}&select=${cupomCols}`;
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
          message: errPayload?.message || 'Erro ao atualizar cupom no Supabase.'
        });
      }

      const updated = await response.json();
      if (!Array.isArray(updated) || updated.length === 0) {
        return res.status(404).json({ success: false, message: 'Cupom não encontrado.' });
      }

      const updatedRow = updated[0];
      const statusChanged = prevRow && prevRow.ativo !== updatedRow.ativo;
      const fieldsChanged =
        !prevRow ||
        prevRow.titulo !== updatedRow.titulo ||
        prevRow.descricao !== updatedRow.descricao ||
        prevRow.codigo_link !== updatedRow.codigo_link;

      let acao = 'Editado';
      let detalhe = 'Dados atualizados';
      if (statusChanged && !fieldsChanged) {
        acao = updatedRow.ativo ? 'Ativado' : 'Desabilitado';
        detalhe = updatedRow.ativo ? 'Status: Inativo → Ativo' : 'Status: Ativo → Inativo';
      } else if (statusChanged && fieldsChanged) {
        detalhe = `Dados atualizados • ${updatedRow.ativo ? 'Ativado' : 'Desabilitado'}`;
      }

      await recordCupomHistorico(sessionUser, {
        cupom_id: updatedRow.id,
        cupom_codigo: updatedRow.codigo,
        cupom_titulo: updatedRow.titulo,
        codigo_link: updatedRow.codigo_link || '',
        acao,
        detalhe
      });

      void emitPanelSync('cupons', 'update');
      return res.status(200).json({ success: true, cupom: updatedRow });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao atualizar cupom.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de cupom inválido.' });
    }

    try {
      const url = `${SUPABASE_URL}/rest/v1/cupons?id=eq.${encodeURIComponent(id)}`;
      const response = await fetch(url, {
        method: 'DELETE',
        headers: buildSupabaseHeaders({ Prefer: 'return=representation' })
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: errPayload?.message || 'Erro ao excluir cupom no Supabase.'
        });
      }

      const deleted = await response.json().catch(() => null);
      const deletedRow = Array.isArray(deleted) ? deleted[0] : null;
      if (deletedRow) {
        await recordCupomHistorico(sessionUser, {
          cupom_id: null,
          cupom_codigo: deletedRow.codigo,
          cupom_titulo: deletedRow.titulo,
          codigo_link: deletedRow.codigo_link || '',
          acao: 'Excluído',
          detalhe: deletedRow.ativo ? 'Estava ativo' : 'Estava inativo'
        });
      }

      void emitPanelSync('cupons', 'delete');
      return res.status(200).json({ success: true });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao excluir cupom.' });
    }
  }

  return res.status(405).json({ success: false, message: 'Método não permitido.' });
}
