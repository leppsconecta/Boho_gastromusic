/**
 * Vercel Serverless Function: /api/public-consultas
 * Consolida /api/consumacao-publica, /api/reserva-confirmacao e /api/instagram (via rewrite no vercel.json).
 */

import { emitPanelSync } from './_lib/realtime-sync.js';
import { applyCorsAndSecurityHeaders, getSupabaseEnv } from './_lib/security.js';

const { url: SUPABASE_URL, key: SUPABASE_KEY } = getSupabaseEnv({ preferServiceRole: true });
const SCHEMA = 'thebossburguerjundiai';
const CONSUMACAO_CODE_RE = /^[A-Za-z0-9_-]{3,16}$/;
const RESERVA_CODE_RE = /^\d{4}$/;

function buildSupabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Accept-Profile': SCHEMA,
    'Content-Profile': SCHEMA,
    ...extra
  };
}

function isSafeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function maskPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10) return '—';
  return `(${digits.slice(0, 2)}) •••••-${digits.slice(-4)}`;
}

function toConsumacaoSummary(row) {
  const primeiroNome = String(row.nome || '').trim().split(/\s+/)[0] || 'Cliente';
  const todayIso = new Date().toISOString().slice(0, 10);
  let effectiveStatus = row.status || 'pendente';
  if (effectiveStatus === 'pendente' && row.validade && row.validade < todayIso) {
    effectiveStatus = 'expirado';
  }

  return {
    codigo: row.codigo,
    primeiroNome,
    nomeCompleto: row.nome || primeiroNome,
    tipo: row.tipo || 'Cortesia',
    validade: row.validade,
    status: effectiveStatus,
    descricao: row.descricao || '',
    regraBeneficio: row.regra_beneficio || null
  };
}

function toReservaSummary(row) {
  const fullName = String(row.nome || '').trim();
  const primeiroNome = fullName ? fullName.split(/\s+/)[0] : 'Cliente';
  return {
    codigo: row.codigo || '',
    primeiroNome,
    nome: fullName || primeiroNome,
    tipo: row.tipo || '',
    sexo_aniversariante: row.sexo_aniversariante || '',
    perfil_aniversariante: row.perfil_aniversariante || '',
    data_reserva: row.data_reserva || '',
    horario: row.horario || '',
    qtd_pessoas: Number(row.qtd_pessoas) || 1,
    contatoMascarado: maskPhone(row.telefone),
    observacoes: row.observacoes || '',
    status: row.status || 'pendente',
    confirmacao_respondida_em: row.confirmacao_respondida_em || null
  };
}

async function fetchReservaByCode(codigo) {
  const selectCols = 'id,codigo,nome,telefone,tipo,sexo_aniversariante,perfil_aniversariante,data_reserva,horario,qtd_pessoas,observacoes,status,confirmacao_respondida_em';
  const url = `${SUPABASE_URL}/rest/v1/reservas?codigo=eq.${encodeURIComponent(codigo)}&select=${selectCols}&order=criado_em.desc&limit=1`;
  const response = await fetch(url, {
    method: 'GET',
    headers: buildSupabaseHeaders()
  });
  if (!response.ok) {
    return { errorStatus: response.status };
  }
  const rows = await response.json();
  return { row: Array.isArray(rows) && rows.length > 0 ? rows[0] : null };
}

async function handleInstagram(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');

  if (req.method !== 'GET') {
    return res.status(405).json({ live: false });
  }

  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) {
    return res.status(200).json({ live: false, items: [] });
  }

  try {
    const url = `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=18&access_token=${encodeURIComponent(token)}`;
    const igRes = await fetch(url);
    if (!igRes.ok) {
      return res.status(200).json({ live: false, items: [] });
    }

    const data = await igRes.json();
    const items = (data.data || [])
      .map((item) => {
        const src = item.media_type === 'VIDEO' ? (item.thumbnail_url || item.media_url) : item.media_url;
        const permalink = isSafeHttpsUrl(item.permalink)
          ? item.permalink
          : 'https://www.instagram.com/thebossburgerjundiai/';
        return isSafeHttpsUrl(src)
          ? { id: String(item.id || '').replace(/\D/g, ''), src, permalink }
          : null;
      })
      .filter(Boolean);

    return res.status(200).json({ live: items.length > 0, items });
  } catch {
    return res.status(200).json({ live: false, items: [] });
  }
}

async function handleConsumacaoPublica(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ success: false, message: 'Serviço temporariamente indisponível.' });
  }

  const codigo = String(req.query?.codigo || '').trim();
  if (!CONSUMACAO_CODE_RE.test(codigo)) {
    return res.status(400).json({ success: false, message: 'Código de cortesia inválido.' });
  }

  try {
    const selectCols = 'codigo,nome,tipo,validade,status,descricao,regra_beneficio';
    const url = `${SUPABASE_URL}/rest/v1/consumacoes?codigo=eq.${encodeURIComponent(codigo)}&select=${selectCols}&limit=1`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Accept-Profile': SCHEMA
      }
    });

    if (!response.ok) {
      return res.status(502).json({ success: false, message: 'Erro ao consultar cortesia.' });
    }

    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Cortesia não encontrada.' });
    }

    return res.status(200).json({
      success: true,
      consumacao: toConsumacaoSummary(rows[0])
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Erro interno ao consultar cortesia.' });
  }
}

async function handleReservaConfirmacao(req, res) {
  const sec = applyCorsAndSecurityHeaders(req, res, { methods: 'GET, POST, OPTIONS' });
  if (!sec.ok) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({
      success: false,
      message: 'Serviço temporariamente indisponível.'
    });
  }

  if (req.method === 'GET') {
    const codigo = String(req.query?.codigo || '').trim();
    if (!RESERVA_CODE_RE.test(codigo)) {
      return res.status(400).json({ success: false, message: 'Código de reserva inválido.' });
    }

    try {
      const result = await fetchReservaByCode(codigo);
      if (result.errorStatus) {
        return res.status(502).json({ success: false, message: 'Erro ao consultar reserva.' });
      }
      if (!result.row) {
        return res.status(404).json({ success: false, message: 'Reserva não encontrada.' });
      }

      return res.status(200).json({
        success: true,
        reserva: toReservaSummary(result.row)
      });
    } catch {
      console.error('Erro em GET /api/reserva-confirmacao');
      return res.status(500).json({ success: false, message: 'Erro interno ao consultar reserva.' });
    }
  }

  if (req.method === 'POST') {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const codigo = String(body.codigo || '').trim();
    const acao = String(body.acao || '').trim().toLowerCase();

    if (!RESERVA_CODE_RE.test(codigo)) {
      return res.status(400).json({ success: false, message: 'Código de reserva inválido.' });
    }
    if (acao !== 'confirmar' && acao !== 'cancelar') {
      return res.status(400).json({ success: false, message: 'Ação inválida.' });
    }

    const nextStatus = acao === 'confirmar' ? 'confirmado' : 'cancelado';
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = forwarded
      ? forwarded.split(',')[0].trim().slice(0, 45)
      : (req.socket?.remoteAddress || '127.0.0.1');
    const nowIso = new Date().toISOString();

    try {
      const selectCols = 'id,codigo,nome,telefone,tipo,sexo_aniversariante,perfil_aniversariante,data_reserva,horario,qtd_pessoas,observacoes,status,confirmacao_respondida_em';
      const patchUrl =
        `${SUPABASE_URL}/rest/v1/reservas` +
        `?codigo=eq.${encodeURIComponent(codigo)}` +
        `&status=eq.pendente` +
        `&select=${selectCols}`;

      const patchRes = await fetch(patchUrl, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          status: nextStatus,
          confirmacao_respondida_em: nowIso,
          confirmacao_ip: clientIp,
          atualizado_em: nowIso
        })
      });

      if (!patchRes.ok) {
        return res.status(502).json({ success: false, message: 'Erro ao registrar confirmação.' });
      }

      const updated = await patchRes.json();
      if (Array.isArray(updated) && updated.length > 0) {
        const row = updated[0];
        const statusLabel = nextStatus === 'confirmado' ? 'Confirmado' : 'Cancelado';
        const acaoLabel = acao === 'confirmar' ? 'Confirmada pelo cliente' : 'Cancelada pelo cliente';

        try {
          await fetch(`${SUPABASE_URL}/rest/v1/reservas_historico`, {
            method: 'POST',
            headers: buildSupabaseHeaders({
              'Content-Type': 'application/json',
              Prefer: 'return=minimal'
            }),
            body: JSON.stringify({
              reserva_id: row.id || null,
              reserva_codigo: row.codigo || codigo,
              acao: acaoLabel,
              cliente: row.nome || '',
              telefone: row.telefone || '',
              detalhe: `Status: Pendente -> ${statusLabel} (via link de confirmação)`,
              usuario_id: null,
              usuario_nome: 'Cliente (link público)',
              usuario_email: ''
            })
          });
        } catch {
          // Não bloqueia a resposta ao cliente se o log falhar
        }

        void emitPanelSync('reservas', 'update');
        void emitPanelSync('reservas', 'historico');
        return res.status(200).json({
          success: true,
          reserva: toReservaSummary(row)
        });
      }

      const existing = await fetchReservaByCode(codigo);
      if (!existing.row) {
        return res.status(404).json({ success: false, message: 'Reserva não encontrada.' });
      }

      return res.status(409).json({
        success: false,
        alreadyAnswered: true,
        message: 'Esta reserva já foi respondida anteriormente e não pode ser alterada.',
        reserva: toReservaSummary(existing.row)
      });
    } catch {
      console.error('Erro em POST /api/reserva-confirmacao');
      return res.status(500).json({ success: false, message: 'Erro interno ao registrar resposta.' });
    }
  }

  return res.status(405).json({ success: false, message: 'Método não permitido.' });
}

async function handleMenuPublico(req, res) {
  applyCorsAndSecurityHeaders(req, res, { methods: 'GET, OPTIONS' });
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ success: false, message: 'Configuração do servidor incompleta.' });
  }

  try {
    const [catResp, itemResp] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/cardapio_categorias?select=id,nome,subcategorias,ordem&order=ordem.asc,nome.asc`, {
        headers: buildSupabaseHeaders()
      }),
      fetch(
        `${SUPABASE_URL}/rest/v1/cardapio?select=id,nome,descricao,preco,categoria_id,subcategoria,imagens,destaque,promocional,ordem&oculto=eq.false&order=destaque.desc,promocional.desc,ordem.asc,nome.asc`,
        { headers: buildSupabaseHeaders() }
      )
    ]);

    if (!catResp.ok || !itemResp.ok) {
      return res.status(502).json({ success: false, message: 'Erro ao consultar cardápio.' });
    }

    const [categorias, rawItens] = await Promise.all([catResp.json(), itemResp.json()]);
    const safeCategorias = Array.isArray(categorias) ? categorias : [];
    const catNameById = new Map(safeCategorias.map((c) => [c.id, c.nome]));
    const itens = (Array.isArray(rawItens) ? rawItens : []).map((item) => ({
      ...item,
      categoria: catNameById.get(item.categoria_id) || ''
    }));
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return res.status(200).json({
      success: true,
      categorias: safeCategorias,
      itens
    });
  } catch {
    console.error('Erro em GET /api/menu');
    return res.status(500).json({ success: false, message: 'Erro interno ao carregar cardápio.' });
  }
}

function resolveResource(req) {
  const fromQuery = String(req.query?.resource || '').trim().toLowerCase();
  if (fromQuery) return fromQuery;

  const reqUrl = String(req.url || '');
  if (reqUrl.includes('consumacao-publica')) return 'consumacao';
  if (reqUrl.includes('reserva-confirmacao')) return 'reserva-confirmacao';
  if (reqUrl.includes('instagram')) return 'instagram';
  if (reqUrl.includes('/api/menu')) return 'menu';
  return '';
}

export default async function handler(req, res) {
  const resource = resolveResource(req);
  if (resource === 'consumacao') return handleConsumacaoPublica(req, res);
  if (resource === 'reserva-confirmacao') return handleReservaConfirmacao(req, res);
  if (resource === 'instagram') return handleInstagram(req, res);
  if (resource === 'menu') return handleMenuPublico(req, res);

  return res.status(404).json({ success: false, message: 'Endpoint público não encontrado.' });
}
