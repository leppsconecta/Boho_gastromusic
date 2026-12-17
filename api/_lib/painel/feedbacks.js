/**
 * Vercel Serverless Function: /api/painel/feedbacks
 * Sincroniza o módulo /dashboard/feedback com a tabela thebossburguerjundiai.feedbacks no Supabase.
 * Suporta GET (paginação LIMIT 20 + filtros + contadores RPC) e PATCH (atualização de status).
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
const VALID_STATUSES = new Set(['pendente', 'em_analise', 'resolvido']);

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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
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
    'data',
    'codigo',
    'nome',
    'contato',
    'estrelas',
    'descricao',
    'sentimento',
    'tipo',
    'origem',
    'status',
    'produto_id',
    'produto_nome',
    'produto_categoria',
    'produto_subcategoria'
  ].join(',');

  if (req.method === 'GET') {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const resource = sanitizeText(reqUrl.searchParams.get('resource') || '', 30).toLowerCase();

      if (resource === 'historico') {
        const histUrl = `${SUPABASE_URL}/rest/v1/feedbacks_historico?select=id,feedback_id,codigo_feedback,acao,cliente,telefone,detalhe,usuario_id,usuario_email,usuario_nome,criado_em&order=criado_em.desc&limit=80`;
        const histRes = await fetch(histUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders()
        });
        if (!histRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao carregar histórico de feedbacks.' });
        }
        const items = await histRes.json();
        return res.status(200).json({ success: true, items: Array.isArray(items) ? items : [] });
      }

      const rawPage = parseInt(reqUrl.searchParams.get('page') || '1', 10);
      const rawLimit = parseInt(reqUrl.searchParams.get('limit') || '20', 10);
      const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 20) : 20;
      const offset = (page - 1) * limit;

      const tipoParam = sanitizeText(reqUrl.searchParams.get('tipo') || 'all', 40);
      const fonteParam = sanitizeText(reqUrl.searchParams.get('fonte') || 'all', 40);
      const comTelefone = reqUrl.searchParams.get('com_telefone') === '1';
      const qParam = sanitizeText(reqUrl.searchParams.get('q') || '', 80)
        .replace(/[,()*]/g, ' ')
        .trim();

      const params = new URLSearchParams();
      params.set('select', selectCols);
      params.set('order', 'created_at.desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      const andConditions = [];

      if (tipoParam && tipoParam !== 'all') {
        if (tipoParam === 'Elogio') {
          params.set('tipo', 'in.(Elogio,Atendimento)');
        } else if (tipoParam === 'Cardápio') {
          andConditions.push('or(origem.eq.Cardápio,tipo.in.(Cardápio,Qualidade do Pedido,Produto))');
        } else {
          params.set('tipo', `eq.${tipoParam}`);
        }
      }

      if (fonteParam && fonteParam !== 'all') {
        params.set('origem', `eq.${fonteParam}`);
      }

      if (comTelefone) {
        andConditions.push('contato.neq.', 'contato.neq.sem_contato', 'contato.not.is.null');
      }

      if (qParam) {
        const pattern = `*${qParam}*`;
        andConditions.push(
          `or(codigo.ilike.${pattern},nome.ilike.${pattern},contato.ilike.${pattern},descricao.ilike.${pattern},origem.ilike.${pattern})`
        );
      }

      if (andConditions.length > 0) {
        params.set('and', `(${andConditions.join(',')})`);
      }

      const listUrl = `${SUPABASE_URL}/rest/v1/feedbacks?${params.toString()}`;
      const countsUrl = `${SUPABASE_URL}/rest/v1/rpc/painel_contadores_feedbacks`;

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
        const payload = await listRes.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: payload?.message || 'Erro ao consultar feedbacks no Supabase.'
        });
      }

      const rows = await listRes.json();
      const contentRange = listRes.headers.get('content-range') || '';
      const totalMatch = contentRange.match(/\/(\d+)$/);
      const total = totalMatch ? parseInt(totalMatch[1], 10) : (Array.isArray(rows) ? rows.length : 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      let counts = { all: total, Elogio: 0, Reclamação: 0, Sugestão: 0, Cardápio: 0 };
      if (countsRes.ok) {
        const rpcCounts = await countsRes.json().catch(() => null);
        if (rpcCounts && typeof rpcCounts === 'object') {
          counts = rpcCounts;
        }
      }

      const items = Array.isArray(rows) ? rows : [];

      // Carregar mimos enviados + rastreio de voucher (consumacoes e reservas)
      if (items.length > 0) {
        const feedbackIds = items.map((item) => item.id).filter(Boolean);
        if (feedbackIds.length > 0) {
          const mimosParams = new URLSearchParams();
          mimosParams.set('select', 'id,feedback_id,tipo,cupom_id,cupom_codigo,consumacao_id,voucher_codigo,enviado_em,enviado_por');
          mimosParams.set('feedback_id', `in.(${feedbackIds.join(',')})`);
          mimosParams.set('order', 'enviado_em.desc');

          const linkedConsParams = new URLSearchParams();
          linkedConsParams.set('select', 'id,feedback_id,codigo,status,criado_em');
          linkedConsParams.set('feedback_id', `in.(${feedbackIds.join(',')})`);
          linkedConsParams.set('order', 'criado_em.desc');

          const [mimosRes, linkedConsRes] = await Promise.all([
            fetch(`${SUPABASE_URL}/rest/v1/feedback_mimos?${mimosParams.toString()}`, {
              method: 'GET',
              headers: buildSupabaseHeaders()
            }),
            fetch(`${SUPABASE_URL}/rest/v1/consumacoes?${linkedConsParams.toString()}`, {
              method: 'GET',
              headers: buildSupabaseHeaders()
            })
          ]);

          const mimosRows = mimosRes.ok ? await mimosRes.json().catch(() => []) : [];
          const linkedConsRows = linkedConsRes.ok ? await linkedConsRes.json().catch(() => []) : [];
          const mimosList = Array.isArray(mimosRows) ? [...mimosRows] : [];

          // Garantir que todo voucher criado com feedback_id apareça vinculado no histórico de mimo
          if (Array.isArray(linkedConsRows)) {
            const existingConsIds = new Set(mimosList.map((m) => m.consumacao_id).filter(Boolean));
            linkedConsRows.forEach((cons) => {
              if (!existingConsIds.has(cons.id)) {
                mimosList.push({
                  id: `cons-${cons.id}`,
                  feedback_id: cons.feedback_id,
                  tipo: 'consumacao',
                  cupom_id: null,
                  cupom_codigo: null,
                  consumacao_id: cons.id,
                  voucher_codigo: cons.codigo,
                  enviado_em: cons.criado_em,
                  enviado_por: 'Painel'
                });
              }
            });
          }

          if (mimosList.length > 0) {

            const consumacaoIds = [...new Set(mimosList.map((m) => m.consumacao_id).filter(Boolean))];
            const voucherCodigos = [...new Set(mimosList.map((m) => m.voucher_codigo).filter(Boolean))];

            const consumacoesMap = new Map();
            const reservasMap = new Map();

            const trackingRequests = [];
            if (consumacaoIds.length > 0) {
              const cParams = new URLSearchParams();
              cParams.set('select', 'id,codigo,status');
              cParams.set('id', `in.(${consumacaoIds.join(',')})`);
              trackingRequests.push(
                fetch(`${SUPABASE_URL}/rest/v1/consumacoes?${cParams.toString()}`, {
                  method: 'GET',
                  headers: buildSupabaseHeaders()
                }).then(async (r) => {
                  if (!r.ok) return;
                  const data = await r.json().catch(() => []);
                  if (Array.isArray(data)) {
                    data.forEach((c) => consumacoesMap.set(c.id, c));
                  }
                })
              );
            }

            if (voucherCodigos.length > 0) {
              const rParams = new URLSearchParams();
              rParams.set('select', 'codigo,created_at,status');
              rParams.set('codigo', `in.(${voucherCodigos.join(',')})`);
              rParams.set('order', 'created_at.desc');
              trackingRequests.push(
                fetch(`${SUPABASE_URL}/rest/v1/reservas?${rParams.toString()}`, {
                  method: 'GET',
                  headers: buildSupabaseHeaders()
                }).then(async (r) => {
                  if (!r.ok) return;
                  const data = await r.json().catch(() => []);
                  if (Array.isArray(data)) {
                    data.forEach((resRow) => {
                      if (resRow.codigo && !reservasMap.has(resRow.codigo)) {
                        reservasMap.set(resRow.codigo, resRow);
                      }
                    });
                  }
                })
              );
            }

            if (trackingRequests.length > 0) {
              await Promise.all(trackingRequests);
            }

            const mimosByFeedback = new Map();
            mimosList.forEach((m) => {
              const cons = m.consumacao_id ? consumacoesMap.get(m.consumacao_id) : null;
              const resv = m.voucher_codigo ? reservasMap.get(m.voucher_codigo) : null;
              const enriched = {
                ...m,
                voucher_status: cons ? cons.status : (resv ? 'utilizado' : null),
                utilizado_em: resv ? resv.created_at : null
              };
              const arr = mimosByFeedback.get(m.feedback_id) || [];
              arr.push(enriched);
              mimosByFeedback.set(m.feedback_id, arr);
            });

            items.forEach((item) => {
              item.mimos = mimosByFeedback.get(item.id) || [];
            });
          }
        }
      }

      return res.status(200).json({
        success: true,
        items,
        pagination: { page, limit, total, totalPages },
        counts
      });
    } catch (err) {
      console.error('Erro interno em GET /api/painel/feedbacks');
      return res.status(500).json({ success: false, message: 'Erro interno ao carregar feedbacks.' });
    }
  }

  if (req.method === 'POST') {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};

    if (body.action === 'send_mimo') {
      const feedback_id = typeof body.feedback_id === 'string' && UUID_RE.test(body.feedback_id.trim())
        ? body.feedback_id.trim()
        : null;
      const tipo = body.tipo === 'cupom' || body.tipo === 'consumacao' ? body.tipo : '';
      const cupom_id = typeof body.cupom_id === 'string' && UUID_RE.test(body.cupom_id.trim())
        ? body.cupom_id.trim()
        : null;
      const cupom_codigo = sanitizeText(String(body.cupom_codigo || ''), 60) || null;
      const consumacao_id = typeof body.consumacao_id === 'string' && UUID_RE.test(body.consumacao_id.trim())
        ? body.consumacao_id.trim()
        : null;
      const voucher_codigo = sanitizeText(String(body.voucher_codigo || ''), 60) || null;

      if (!feedback_id || !tipo) {
        return res.status(400).json({ success: false, message: 'Dados inválidos para registrar envio de mimo.' });
      }

      try {
        const actor = buildHistoricoActor(sessionUser);
        const mimoUrl = `${SUPABASE_URL}/rest/v1/feedback_mimos?select=id,feedback_id,tipo,cupom_id,cupom_codigo,consumacao_id,voucher_codigo,enviado_em,enviado_por`;
        const mimoRes = await fetch(mimoUrl, {
          method: 'POST',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({
            feedback_id,
            tipo,
            cupom_id,
            cupom_codigo,
            consumacao_id,
            voucher_codigo,
            enviado_por: actor.usuario_nome || actor.usuario_email || 'Painel'
          })
        });

        if (!mimoRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao registrar envio de mimo.' });
        }

        const created = await mimoRes.json();
        void emitPanelSync('feedbacks', 'mimo');
        return res.status(201).json({
          success: true,
          mimo: Array.isArray(created) ? created[0] : created
        });
      } catch {
        return res.status(500).json({ success: false, message: 'Erro interno ao registrar mimo.' });
      }
    }

    if (body.action !== 'log_historico') {
      return res.status(400).json({ success: false, message: 'Ação inválida.' });
    }

    const feedback_id = typeof body.feedback_id === 'string' && UUID_RE.test(body.feedback_id.trim())
      ? body.feedback_id.trim()
      : null;
    const codigo_feedback = sanitizeText(String(body.codigo_feedback || ''), 20);
    const acao = sanitizeText(String(body.acao || ''), 120);
    const cliente = sanitizeText(String(body.cliente || ''), 120);
    const telefone = sanitizeText(String(body.telefone || 'sem_contato'), 40) || 'sem_contato';
    const detalhe = sanitizeText(String(body.detalhe || ''), 120);

    if (!acao || !cliente) {
      return res.status(400).json({ success: false, message: 'Dados incompletos para registrar histórico.' });
    }

    try {
      const histUrl = `${SUPABASE_URL}/rest/v1/feedbacks_historico?select=id,feedback_id,codigo_feedback,acao,cliente,telefone,detalhe,usuario_id,usuario_email,usuario_nome,criado_em`;
      const histRes = await fetch(histUrl, {
        method: 'POST',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          feedback_id,
          codigo_feedback,
          acao,
          cliente,
          telefone,
          detalhe,
          ...buildHistoricoActor(sessionUser)
        })
      });

      if (!histRes.ok) {
        return res.status(502).json({ success: false, message: 'Erro ao registrar histórico de feedback.' });
      }

      const created = await histRes.json();
      void emitPanelSync('feedbacks', 'historico');
      return res.status(201).json({
        success: true,
        entry: Array.isArray(created) ? created[0] : created
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Erro interno ao registrar histórico.' });
    }
  }

  if (req.method === 'PATCH') {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const status = sanitizeText(body.status || '', 30).toLowerCase();

    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de feedback inválido.' });
    }
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: 'Status inválido.' });
    }

    try {
      const url = `${SUPABASE_URL}/rest/v1/feedbacks?id=eq.${encodeURIComponent(id)}&select=${selectCols}`;
      const response = await fetch(url, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({ status })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        return res.status(502).json({
          success: false,
          message: payload?.message || 'Erro ao atualizar status do feedback.'
        });
      }

      const updated = await response.json();
      if (!Array.isArray(updated) || updated.length === 0) {
        return res.status(404).json({ success: false, message: 'Feedback não encontrado.' });
      }

      void emitPanelSync('feedbacks', 'update');
      return res.status(200).json({ success: true, feedback: updated[0] });
    } catch (err) {
      console.error('Erro interno em PATCH /api/painel/feedbacks');
      return res.status(500).json({ success: false, message: 'Erro interno ao atualizar feedback.' });
    }
  }

  return res.status(405).json({ success: false, message: 'Método não permitido.' });
}
