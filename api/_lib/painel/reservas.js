/**
 * Vercel Serverless Function: /api/painel/reservas
 * Sincroniza o módulo /dashboard/reservas com a tabela thebossburguerjundiai.reservas no Supabase.
 * Suporta GET (listagem), POST (cadastro), PATCH (edição / status) e DELETE (exclusão).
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

async function recordReservaHistorico(sessionUser, entry) {
  try {
    const histUrl = `${SUPABASE_URL}/rest/v1/reservas_historico`;
    await fetch(histUrl, {
      method: 'POST',
      headers: buildSupabaseHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        reserva_id: entry.reserva_id || null,
        reserva_codigo: sanitizeText(String(entry.reserva_codigo || ''), 20),
        acao: sanitizeText(String(entry.acao || 'Atualizado'), 40),
        cliente: sanitizeText(String(entry.cliente || ''), 120),
        telefone: sanitizeText(String(entry.telefone || ''), 40),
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
const VALID_TIPOS = new Set(['Aniversário', 'Evento Privado', 'Confraternização', 'Cortesia']);
const VALID_SEXOS = new Set(['Masculino', 'Feminino']);
const VALID_PERFIS = new Set(['Adulto', 'Infantil']);
const VALID_STATUSES = new Set(['pendente', 'confirmado', 'finalizado', 'cancelado']);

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

async function parseSupabaseError(response, fallbackMsg) {
  const payload = await response.json().catch(() => null);
  const code = payload && payload.code ? String(payload.code) : '';
  const msg = payload && payload.message ? String(payload.message) : '';

  if (code === 'PGRST106') {
    return {
      status: 500,
      message: `Schema "${SCHEMA}" não está exposto na Data API do Supabase (PGRST106). Adicione "${SCHEMA}" em Project Settings > Data API > Exposed schemas.`
    };
  }
  if (response.status === 401 || response.status === 403 || code === '42501') {
    return {
      status: 403,
      message: 'Acesso bloqueado pelo RLS da tabela reservas. Configure SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.'
    };
  }
  return {
    status: 502,
    message: msg ? `${fallbackMsg} (${code || response.status}: ${msg})` : fallbackMsg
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

function formatPhoneBR(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) return null;
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
}

function generateFourDigitCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function validateFullPayload(body) {
  const nome = sanitizeText(body.nome, 100);
  if (nome.length < 2) {
    return { error: 'Informe o nome do cliente (mínimo de 2 caracteres).' };
  }

  const telefone = formatPhoneBR(body.telefone);
  if (!telefone) {
    return { error: 'Informe um telefone/WhatsApp válido com DDD (10 ou 11 dígitos).' };
  }

  const tipo = sanitizeText(body.tipo, 40);
  if (!VALID_TIPOS.has(tipo)) {
    return { error: 'Tipo de reserva inválido. Use Aniversário, Evento Privado ou Confraternização.' };
  }

  let sexo_aniversariante = null;
  let perfil_aniversariante = null;
  if (tipo === 'Aniversário') {
    const sexo = sanitizeText(body.sexo_aniversariante ?? body.sexo, 20);
    const perfil = sanitizeText(body.perfil_aniversariante ?? body.perfil, 20);
    if (!VALID_SEXOS.has(sexo) || !VALID_PERFIS.has(perfil)) {
      return { error: 'Para aniversário, selecione Sexo (Masculino/Feminino) e Perfil (Adulto/Infantil).' };
    }
    sexo_aniversariante = sexo;
    perfil_aniversariante = perfil;
  }

  const data_reserva = sanitizeText(body.data_reserva ?? body.data, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data_reserva)) {
    return { error: 'Data da reserva inválida (use YYYY-MM-DD).' };
  }

  const horario = sanitizeText(body.horario ?? body.hora, 5);
  if (!/^\d{2}:\d{2}$/.test(horario)) {
    return { error: 'Horário inválido (use HH:MM).' };
  }

  const qtd_pessoas = parseInt(body.qtd_pessoas ?? body.pessoas, 10);
  if (!Number.isInteger(qtd_pessoas) || qtd_pessoas < 1 || qtd_pessoas > 200) {
    return { error: 'Quantidade de pessoas deve estar entre 1 e 200.' };
  }

  const status = sanitizeText(body.status || 'pendente', 20).toLowerCase();
  if (!VALID_STATUSES.has(status)) {
    return { error: 'Status inválido.' };
  }

  const observacoes = sanitizeText(body.observacoes || '', 400);

  return {
    data: {
      nome,
      telefone,
      tipo,
      sexo_aniversariante,
      perfil_aniversariante,
      data_reserva,
      horario,
      qtd_pessoas,
      observacoes,
      status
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
    'telefone',
    'tipo',
    'sexo_aniversariante',
    'perfil_aniversariante',
    'data_reserva',
    'horario',
    'qtd_pessoas',
    'observacoes',
    'codigo_cortesia',
    'status',
    'origem',
    'criado_em',
    'atualizado_em',
    'criado_por_id',
    'criado_por_email',
    'criado_por_nome'
  ].join(',');

  if (req.method === 'GET') {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const subAction = sanitizeText(
        reqUrl.searchParams.get('action') || reqUrl.searchParams.get('sub') || '',
        30
      ).toLowerCase();

      if (subAction === 'historico') {
        const histUrl = `${SUPABASE_URL}/rest/v1/reservas_historico?select=id,reserva_id,reserva_codigo,acao,cliente,telefone,detalhe,usuario_id,usuario_email,usuario_nome,criado_em&order=criado_em.desc&limit=80`;
        const histRes = await fetch(histUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders()
        });
        if (!histRes.ok) {
          return res.status(502).json({ success: false, message: 'Erro ao carregar histórico de reservas.' });
        }
        const items = await histRes.json();
        return res.status(200).json({ success: true, items: Array.isArray(items) ? items : [] });
      }

      if (subAction === 'bloqueios') {
        const blockUrl = `${SUPABASE_URL}/rest/v1/reservas_datas_bloqueadas?select=data,motivo,criado_em,atualizado_em&order=data.asc`;
        const blockRes = await fetch(blockUrl, {
          method: 'GET',
          headers: buildSupabaseHeaders()
        });
        if (!blockRes.ok) {
          const errInfo = await parseSupabaseError(blockRes, 'Erro ao consultar datas bloqueadas no Supabase.');
          return res.status(errInfo.status).json({ success: false, message: errInfo.message });
        }
        const items = await blockRes.json();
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
      const dateFrom = sanitizeText(reqUrl.searchParams.get('date_from') || '', 10);
      const dateTo = sanitizeText(reqUrl.searchParams.get('date_to') || '', 10);
      const qParam = sanitizeText(reqUrl.searchParams.get('q') || '', 80)
        .replace(/[,()*]/g, ' ')
        .trim();

      const params = new URLSearchParams();
      params.set('select', selectCols);
      params.set('order', 'data_reserva.desc,horario.desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      if (statusParam !== 'all' && VALID_STATUSES.has(statusParam)) {
        params.set('status', `eq.${statusParam}`);
      }

      const hasFrom = /^\d{4}-\d{2}-\d{2}$/.test(dateFrom);
      const hasTo = /^\d{4}-\d{2}-\d{2}$/.test(dateTo);
      if (hasFrom && hasTo) {
        params.set('and', `(data_reserva.gte.${dateFrom},data_reserva.lte.${dateTo})`);
      } else if (hasFrom) {
        params.set('data_reserva', `gte.${dateFrom}`);
      } else if (hasTo) {
        params.set('data_reserva', `lte.${dateTo}`);
      }

      if (qParam) {
        const pattern = `*${qParam}*`;
        const digits = qParam.replace(/\D/g, '');
        const orClauses = [
          `codigo.ilike.${pattern}`,
          `nome.ilike.${pattern}`,
          `tipo.ilike.${pattern}`
        ];
        if (digits) {
          orClauses.push(`telefone.ilike.*${digits}*`);
        } else {
          orClauses.push(`telefone.ilike.${pattern}`);
        }
        params.set('or', `(${orClauses.join(',')})`);
      }

      const listUrl = `${SUPABASE_URL}/rest/v1/reservas?${params.toString()}`;
      const countsUrl = `${SUPABASE_URL}/rest/v1/rpc/painel_contadores_reservas`;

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
        const errInfo = await parseSupabaseError(listRes, 'Erro ao consultar reservas no Supabase.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      const rows = await listRes.json();
      const contentRange = listRes.headers.get('content-range') || '';
      const totalMatch = contentRange.match(/\/(\d+)$/);
      const total = totalMatch ? parseInt(totalMatch[1], 10) : (Array.isArray(rows) ? rows.length : 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      let counts = { all: total, pendente: 0, confirmado: 0, cancelado: 0, finalizado: 0 };
      if (countsRes.ok) {
        const rpcCounts = await countsRes.json().catch(() => null);
        if (rpcCounts && typeof rpcCounts === 'object') {
          counts = rpcCounts;
        }
      }

      const items = Array.isArray(rows) ? rows : [];
      return res.status(200).json({
        success: true,
        items,
        reservas: items,
        pagination: { page, limit, total, totalPages },
        counts
      });
    } catch (err) {
      console.error('Erro interno em GET /api/painel/reservas');
      return res.status(500).json({ success: false, message: 'Erro interno ao carregar reservas.' });
    }
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  if (req.method === 'POST') {
    if (body.action === 'log_historico') {
      const reservaIdRaw = Number(body.reserva_id);
      const reservaId = Number.isInteger(reservaIdRaw) && reservaIdRaw > 0 ? reservaIdRaw : null;
      const reservaCodigo = sanitizeText(body.reserva_codigo || '', 16);
      const acao = sanitizeText(body.acao || 'Enviado WhatsApp', 80) || 'Enviado WhatsApp';
      const cliente = sanitizeText(body.cliente || '', 120);
      const telefone = sanitizeDigits(body.telefone || '', 15);
      const detalhe = sanitizeText(body.detalhe || '', 500);

      try {
        await recordReservaHistorico(sessionUser, {
          reserva_id: reservaId,
          reserva_codigo: reservaCodigo,
          acao,
          cliente,
          telefone,
          detalhe
        });
        void emitPanelSync('reservas', 'historico');
        return res.status(200).json({ success: true });
      } catch {
        return res.status(500).json({ success: false, message: 'Erro ao registrar histórico da reserva.' });
      }
    }

    if (body.action === 'bloquear_datas') {
      const rawDates = Array.isArray(body.datas) ? body.datas : [];
      const uniqueDates = Array.from(
        new Set(
          rawDates
            .map((d) => sanitizeText(String(d || ''), 10))
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        )
      );
      if (uniqueDates.length === 0 || uniqueDates.length > 366) {
        return res.status(400).json({
          success: false,
          message: 'Informe entre 1 e 366 datas válidas no formato YYYY-MM-DD.'
        });
      }

      const motivo = sanitizeText(String(body.motivo || ''), 140);
      const actor = buildHistoricoActor(sessionUser);
      const nowIso = new Date().toISOString();
      const rows = uniqueDates.map((data) => ({
        data,
        motivo,
        criado_por_id: actor.usuario_id,
        criado_por_email: actor.usuario_email,
        criado_por_nome: actor.usuario_nome,
        atualizado_em: nowIso
      }));

      try {
        const url = `${SUPABASE_URL}/rest/v1/reservas_datas_bloqueadas?on_conflict=data&select=data,motivo,criado_em,atualizado_em`;
        const response = await fetch(url, {
          method: 'POST',
          headers: buildSupabaseHeaders({
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=representation'
          }),
          body: JSON.stringify(rows)
        });
        if (!response.ok) {
          const errInfo = await parseSupabaseError(response, 'Erro ao bloquear datas no Supabase.');
          return res.status(errInfo.status).json({ success: false, message: errInfo.message });
        }
        const items = await response.json();
        void emitPanelSync('reservas', 'bloqueio');
        return res.status(200).json({ success: true, items: Array.isArray(items) ? items : rows });
      } catch {
        return res.status(500).json({ success: false, message: 'Erro interno ao bloquear datas.' });
      }
    }

    const validated = validateFullPayload(body);
    if (validated.error) {
      return res.status(400).json({ success: false, message: validated.error });
    }

    const codigo = /^\d{4}$/.test(String(body.codigo || ''))
      ? String(body.codigo)
      : generateFourDigitCode();

    try {
      const actor = buildHistoricoActor(sessionUser);
      const url = `${SUPABASE_URL}/rest/v1/reservas?select=${selectCols}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          codigo,
          ...validated.data,
          origem: 'sistema',
          criado_por_id: actor.usuario_id,
          criado_por_email: actor.usuario_email,
          criado_por_nome: actor.usuario_nome
        })
      });

      if (!response.ok) {
        const errInfo = await parseSupabaseError(response, 'Erro ao cadastrar reserva no Supabase.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      const created = await response.json();
      const createdRow = Array.isArray(created) ? created[0] : created;
      if (createdRow) {
        await recordReservaHistorico(sessionUser, {
          reserva_id: createdRow.id,
          reserva_codigo: createdRow.codigo,
          acao: 'Criado',
          cliente: createdRow.nome,
          telefone: createdRow.telefone || '',
          detalhe: `${formatDateBrSimple(createdRow.data_reserva)} às ${createdRow.horario || '--:--'} • ${createdRow.qtd_pessoas || 1}p`
        });
      }
      void emitPanelSync('reservas', 'insert');
      return res.status(201).json({
        success: true,
        reserva: createdRow
      });
    } catch (err) {
      console.error('Erro interno em POST /api/painel/reservas');
      return res.status(500).json({ success: false, message: 'Erro interno ao cadastrar reserva.' });
    }
  }

  if (req.method === 'PATCH') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de reserva inválido.' });
    }

    let updateFields;
    const isStatusOnly = Object.keys(body).every((k) => k === 'id' || k === 'status');
    if (isStatusOnly) {
      const status = sanitizeText(body.status || '', 20).toLowerCase();
      if (!VALID_STATUSES.has(status)) {
        return res.status(400).json({ success: false, message: 'Status inválido.' });
      }
      updateFields = { status, atualizado_em: new Date().toISOString() };
      if (status === 'pendente') {
        updateFields.confirmacao_respondida_em = null;
        updateFields.confirmacao_ip = null;
      }
    } else {
      const validated = validateFullPayload(body);
      if (validated.error) {
        return res.status(400).json({ success: false, message: validated.error });
      }
      updateFields = { ...validated.data, atualizado_em: new Date().toISOString() };
      if (validated.data.status === 'pendente') {
        updateFields.confirmacao_respondida_em = null;
        updateFields.confirmacao_ip = null;
      }
    }

    try {
      let prevRow = null;
      const prevRes = await fetch(
        `${SUPABASE_URL}/rest/v1/reservas?id=eq.${encodeURIComponent(id)}&select=id,codigo,nome,telefone,status,data_reserva,horario,qtd_pessoas`,
        { method: 'GET', headers: buildSupabaseHeaders() }
      );
      if (prevRes.ok) {
        const prevList = await prevRes.json().catch(() => null);
        if (Array.isArray(prevList) && prevList[0]) prevRow = prevList[0];
      }

      const url = `${SUPABASE_URL}/rest/v1/reservas?id=eq.${encodeURIComponent(id)}&select=${selectCols}`;
      const response = await fetch(url, {
        method: 'PATCH',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify(updateFields)
      });

      if (!response.ok) {
        const errInfo = await parseSupabaseError(response, 'Erro ao atualizar reserva no Supabase.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      const updated = await response.json();
      if (!Array.isArray(updated) || updated.length === 0) {
        return res.status(404).json({ success: false, message: 'Reserva não encontrada.' });
      }

      const updatedRow = updated[0];
      const detalhe =
        prevRow && prevRow.status !== updatedRow.status
          ? `Status: ${prevRow.status} → ${updatedRow.status}`
          : `Dados atualizados • ${formatDateBrSimple(updatedRow.data_reserva)} às ${updatedRow.horario || '--:--'}`;

      await recordReservaHistorico(sessionUser, {
        reserva_id: updatedRow.id,
        reserva_codigo: updatedRow.codigo,
        acao: 'Atualizado',
        cliente: updatedRow.nome,
        telefone: updatedRow.telefone || '',
        detalhe
      });

      void emitPanelSync('reservas', 'update');
      return res.status(200).json({ success: true, reserva: updatedRow });
    } catch (err) {
      console.error('Erro interno em PATCH /api/painel/reservas');
      return res.status(500).json({ success: false, message: 'Erro interno ao atualizar reserva.' });
    }
  }

  if (req.method === 'DELETE') {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const deleteAction = sanitizeText(String(body.action || reqUrl.searchParams.get('action') || ''), 30);
    if (deleteAction === 'desbloquear_data' || deleteAction === 'bloqueios') {
      const targetDate = sanitizeText(String(body.data || reqUrl.searchParams.get('data') || ''), 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return res.status(400).json({ success: false, message: 'Data inválida para desbloqueio.' });
      }
      try {
        const url = `${SUPABASE_URL}/rest/v1/reservas_datas_bloqueadas?data=eq.${encodeURIComponent(targetDate)}`;
        const response = await fetch(url, {
          method: 'DELETE',
          headers: buildSupabaseHeaders()
        });
        if (!response.ok) {
          const errInfo = await parseSupabaseError(response, 'Erro ao desbloquear data no Supabase.');
          return res.status(errInfo.status).json({ success: false, message: errInfo.message });
        }
        void emitPanelSync('reservas', 'bloqueio');
        return res.status(200).json({ success: true });
      } catch {
        return res.status(500).json({ success: false, message: 'Erro interno ao desbloquear data.' });
      }
    }

    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!UUID_RE.test(id)) {
      return res.status(400).json({ success: false, message: 'Identificador de reserva inválido.' });
    }

    try {
      const url = `${SUPABASE_URL}/rest/v1/reservas?id=eq.${encodeURIComponent(id)}`;
      const response = await fetch(url, {
        method: 'DELETE',
        headers: buildSupabaseHeaders({ Prefer: 'return=representation' })
      });

      if (!response.ok) {
        const errInfo = await parseSupabaseError(response, 'Erro ao excluir reserva no Supabase.');
        return res.status(errInfo.status).json({ success: false, message: errInfo.message });
      }

      const deleted = await response.json().catch(() => null);
      const deletedRow = Array.isArray(deleted) ? deleted[0] : null;
      if (deletedRow) {
        await recordReservaHistorico(sessionUser, {
          reserva_id: null,
          reserva_codigo: deletedRow.codigo,
          acao: 'Excluído',
          cliente: deletedRow.nome,
          telefone: deletedRow.telefone || '',
          detalhe: `${formatDateBrSimple(deletedRow.data_reserva)} às ${deletedRow.horario || '--:--'} • ${deletedRow.status || 'pendente'}`
        });
      }

      void emitPanelSync('reservas', 'delete');
      return res.status(200).json({ success: true });
    } catch (err) {
      console.error('Erro interno em DELETE /api/painel/reservas');
      return res.status(500).json({ success: false, message: 'Erro interno ao excluir reserva.' });
    }
  }

  return res.status(405).json({ success: false, message: 'Método não permitido.' });
}
