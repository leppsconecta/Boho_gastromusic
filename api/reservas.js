import { emitPanelSync } from './_lib/realtime-sync.js';
import {
  applyCorsAndSecurityHeaders,
  createRateLimiter,
  getClientIp,
  getSupabaseEnv,
  hasMaliciousPayload,
  sanitizeString as baseSanitizeString
} from './_lib/security.js';

const checkRateLimit = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 5 });

const SAFE_NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]{2,100}$/;
const CODE_CORTESIA_RE = /^\d{3,16}$/;
const VALID_TIPOS = new Set(['Aniversário', 'Evento Privado', 'Confraternização', 'Cortesia']);
const VALID_SEXOS = new Set(['Masculino', 'Feminino']);
const VALID_PERFIS = new Set(['Adulto', 'Infantil']);
const VALID_HORARIOS = new Set([
  '18:00', '19:00', '20:00', '21:00', '21:30'
]);

function sanitizeString(value, maxLength = 500) {
  return baseSanitizeString(value, maxLength, { collapseWhitespace: true });
}

export default async function handler(req, res) {
  const sec = applyCorsAndSecurityHeaders(req, res, { methods: 'GET, POST, OPTIONS' });
  if (!sec.ok) return;

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  if (req.method === 'POST') {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return res.status(415).json({ success: false, message: 'Content-Type deve ser application/json.' });
    }
  }

  const { url: SUPABASE_URL, key: SUPABASE_ANON_KEY } = getSupabaseEnv();

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return res.status(500).json({
      success: false,
      message: 'Serviço temporariamente indisponível. Tente novamente em instantes.'
    });
  }

  if (req.method === 'GET' && String(req.query?.action || '').trim().toLowerCase() === 'blocked-dates') {
    try {
      const spTodayStr = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const url = `${SUPABASE_URL}/rest/v1/reservas_datas_bloqueadas?select=data,motivo&data=gte.${spTodayStr}&order=data.asc`;
      const blockRes = await fetch(url, {
        method: 'GET',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Accept-Profile': 'thebossburguerjundiai'
        }
      });
      if (!blockRes.ok) {
        return res.status(200).json({ success: true, datas: [] });
      }
      const rows = await blockRes.json().catch(() => []);
      return res.status(200).json({
        success: true,
        datas: Array.isArray(rows) ? rows : []
      });
    } catch {
      return res.status(200).json({ success: true, datas: [] });
    }
  }

  const clientIp = getClientIp(req);
  if (!checkRateLimit(clientIp, res)) return;

  if (req.method === 'GET') {
    try {
      const rawCode = String(req.query?.codigo || '').trim();
      if (!CODE_CORTESIA_RE.test(rawCode) || hasMaliciousPayload(rawCode)) {
        return res.status(400).json({
          success: false,
          message: 'Informe um código de cortesia válido (apenas números, 3 a 16 dígitos).'
        });
      }

      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consultar_cortesia_reserva_theboss`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ p_codigo: rawCode })
      });

      const rpcData = await rpcRes.json().catch(() => ({}));
      if (!rpcRes.ok || !rpcData.success) {
        const statusCode = rpcData.error === 'not_found' ? 404 : 400;
        return res.status(statusCode).json({
          success: false,
          message: rpcData.message || 'Cortesia não encontrada ou indisponível.'
        });
      }

      return res.status(200).json({
        success: true,
        cortesia: rpcData.cortesia
      });
    } catch {
      return res.status(500).json({
        success: false,
        message: 'Erro interno ao consultar o código de cortesia.'
      });
    }
  }

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    if (body.website_url && String(body.website_url).trim() !== '') {
      return res.status(400).json({ success: false, message: 'Envio bloqueado por verificação de segurança.' });
    }

    const fieldsToCheck = [
      body.nome,
      body.telefone,
      body.tipo,
      body.sexo,
      body.perfil,
      body.data,
      body.horario,
      body.observacoes
    ];
    if (fieldsToCheck.some(hasMaliciousPayload)) {
      return res.status(400).json({
        success: false,
        message: 'Foram detectados caracteres ou comandos não permitidos no preenchimento.'
      });
    }

    const cleanTipo = sanitizeString(body.tipo, 40);
    if (!VALID_TIPOS.has(cleanTipo)) {
      return res.status(400).json({
        success: false,
        message: 'Selecione um tipo de reserva válido (Aniversário, Evento Privado, Confraternização ou Cortesia).'
      });
    }

    let sourceNome = body.nome;
    let sourceTelefone = body.telefone;
    let cleanCodigoCortesia = '';

    if (cleanTipo === 'Cortesia') {
      cleanCodigoCortesia = sanitizeString(body.codigoCortesia || '', 16);
      if (!CODE_CORTESIA_RE.test(cleanCodigoCortesia) || hasMaliciousPayload(cleanCodigoCortesia)) {
        return res.status(400).json({
          success: false,
          message: 'Informe um código de cortesia válido.'
        });
      }

      const cortesiaRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consultar_cortesia_reserva_theboss`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ p_codigo: cleanCodigoCortesia })
      });

      const cortesiaData = await cortesiaRes.json().catch(() => ({}));
      if (!cortesiaRes.ok || !cortesiaData.success || !cortesiaData.cortesia) {
        const statusCode = cortesiaData.error === 'not_found' ? 404 : 400;
        return res.status(statusCode).json({
          success: false,
          message: cortesiaData.message || 'Cortesia não encontrada ou indisponível.'
        });
      }

      if (cortesiaData.cortesia.nome) {
        sourceNome = cortesiaData.cortesia.nome;
      }
      if (cortesiaData.cortesia.telefone) {
        sourceTelefone = cortesiaData.cortesia.telefone;
      }
    }

    const cleanName = sanitizeString(sourceNome, 100);
    if (!cleanName || !SAFE_NAME_RE.test(cleanName)) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, informe um nome válido (apenas letras e espaços, mínimo de 2 caracteres).'
      });
    }

    const phoneDigits = String(sourceTelefone || '').replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      return res.status(400).json({
        success: false,
        message: 'Informe um WhatsApp/telefone válido com DDD (10 ou 11 dígitos).'
      });
    }
    const cleanPhone = phoneDigits.length === 11
      ? `(${phoneDigits.slice(0, 2)}) ${phoneDigits.slice(2, 7)}-${phoneDigits.slice(7)}`
      : `(${phoneDigits.slice(0, 2)}) ${phoneDigits.slice(2, 6)}-${phoneDigits.slice(6)}`;

    let cleanSexo = '';
    let cleanPerfil = '';
    if (cleanTipo === 'Aniversário') {
      cleanSexo = sanitizeString(body.sexo, 20);
      cleanPerfil = sanitizeString(body.perfil, 20);
      if (!VALID_SEXOS.has(cleanSexo)) {
        return res.status(400).json({
          success: false,
          message: 'Para aniversário, selecione o sexo (Masculino ou Feminino).'
        });
      }
      if (!VALID_PERFIS.has(cleanPerfil)) {
        return res.status(400).json({
          success: false,
          message: 'Para aniversário, selecione se é Adulto ou Infantil.'
        });
      }
    }

    const cleanDate = sanitizeString(body.data, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return res.status(400).json({
        success: false,
        message: 'Informe uma data válida para a reserva.'
      });
    }

    const cleanHorario = sanitizeString(body.horario, 5);
    if (!VALID_HORARIOS.has(cleanHorario)) {
      return res.status(400).json({
        success: false,
        message: 'Selecione um horário válido (18:00, 19:00, 20:00, 21:00 ou 21:30).'
      });
    }

    // Fuso horário oficial de Jundiaí/SP (UTC-03:00 sem horário de verão)
    const nowUtcMs = Date.now();
    const spNowDate = new Date(nowUtcMs - 3 * 60 * 60 * 1000);
    const spTodayStr = spNowDate.toISOString().slice(0, 10);

    if (cleanDate < spTodayStr) {
      return res.status(400).json({
        success: false,
        message: 'Não é possível fazer reserva em uma data passada.'
      });
    }

    const [rY, rM, rD] = cleanDate.split('-').map(Number);

    const [rH, rMin] = cleanHorario.split(':').map(Number);
    const slotUtcMs = Date.UTC(rY, rM - 1, rD, rH + 3, rMin, 0, 0);
    const minAdvanceMs = 2 * 60 * 60 * 1000;
    if (slotUtcMs < (nowUtcMs + minAdvanceMs)) {
      return res.status(400).json({
        success: false,
        message: 'As reservas devem ser solicitadas com no mínimo 2 horas de antecedência.'
      });
    }

    const parsedPessoas = Number(body.pessoas);
    if (!Number.isInteger(parsedPessoas) || parsedPessoas < 1 || parsedPessoas > 150) {
      return res.status(400).json({
        success: false,
        message: 'Informe uma quantidade de pessoas entre 1 e 150.'
      });
    }

    const cleanObs = sanitizeString(body.observacoes || '', 600);

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/inserir_reserva_theboss`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_nome: cleanName,
        p_telefone: cleanPhone,
        p_tipo: cleanTipo,
        p_sexo_aniversariante: cleanSexo,
        p_perfil_aniversariante: cleanPerfil,
        p_data_reserva: cleanDate,
        p_horario: cleanHorario,
        p_qtd_pessoas: parsedPessoas,
        p_observacoes: cleanObs,
        p_ip: clientIp,
        p_codigo_cortesia: cleanCodigoCortesia
      })
    });

    const rpcData = await rpcRes.json().catch(() => ({}));

    if (!rpcRes.ok || rpcData.success === false) {
      const errStatus = rpcData.error === 'rate_limit_exceeded'
        ? 429
        : ((rpcData.error === 'invalid_cortesia' || rpcData.error === 'date_blocked') ? 400 : 500);
      return res.status(errStatus).json({
        success: false,
        message: rpcData.message || 'Não foi possível registrar sua reserva no momento. Tente novamente.'
      });
    }

    void emitPanelSync('reservas', 'insert');
    if (cleanTipo === 'Cortesia') {
      void emitPanelSync('consumacoes', 'update');
    }

    return res.status(200).json({
      success: true,
      codigo: String(rpcData.codigo || Math.floor(1000 + Math.random() * 9000)).replace(/[^0-9A-Za-z-]/g, '').slice(0, 16),
      message: 'Solicitação de reserva enviada com sucesso!'
    });
  } catch (err) {
    console.error('Erro interno em /api/reservas');
    return res.status(500).json({
      success: false,
      message: 'Erro interno ao processar sua reserva. Tente novamente.'
    });
  }
}
