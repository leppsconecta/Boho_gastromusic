/**
 * Vercel Serverless Function: /api/feedback
 * Blindagem contra XSS, SQL Injection, CSV/Formula Injection, CSRF e abuso automatizado (Honeypot + Rate Limit).
 * Credenciais obtidas exclusivamente via variáveis de ambiente do servidor.
 */

import { emitPanelSync } from './_lib/realtime-sync.js';
import {
  applyCorsAndSecurityHeaders,
  createRateLimiter,
  getClientIp,
  getSupabaseEnv,
  hasMaliciousPayload,
  sanitizeString
} from './_lib/security.js';

const { url: SUPABASE_URL, key: SUPABASE_ANON_KEY } = getSupabaseEnv();
const checkRateLimit = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 5 });

const SAFE_NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]{2,100}$/;

export default async function handler(req, res) {
  const sec = applyCorsAndSecurityHeaders(req, res, { methods: 'POST, OPTIONS' });
  if (!sec.ok) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ success: false, message: 'Formato de requisição inválido.' });
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return res.status(500).json({
      success: false,
      message: 'Serviço temporariamente indisponível. Tente novamente em instantes.'
    });
  }

  const clientIp = getClientIp(req).slice(0, 45);
  if (!checkRateLimit(clientIp, res)) return;

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    // Honeypot anti-bot
    if (body.website_url && String(body.website_url).trim() !== '') {
      return res.status(400).json({ success: false, message: 'Envio bloqueado por verificação de segurança.' });
    }

    if ([body.nome, body.contato, body.tipo, body.descricao].some(hasMaliciousPayload)) {
      return res.status(400).json({
        success: false,
        message: 'Foram detectados caracteres ou comandos não permitidos no preenchimento.'
      });
    }

    const rawName = sanitizeString(body.nome, 100);
    if (rawName && !SAFE_NAME_RE.test(rawName)) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, informe um nome válido (apenas letras e espaços, mínimo de 2 caracteres).'
      });
    }
    const cleanName = rawName || 'Anônimo';

    // Validação estrita do telefone opcional (apenas dígitos numéricos)
    let cleanContact = 'sem_contato';
    const rawContact = typeof body.contato === 'string' ? body.contato.trim() : '';
    if (rawContact && rawContact !== 'sem_contato') {
      const contactDigits = rawContact.replace(/\D/g, '');
      if (contactDigits.length < 10 || contactDigits.length > 11) {
        return res.status(400).json({
          success: false,
          message: 'Caso informe um telefone, digite um número válido com DDD (10 ou 11 dígitos).'
        });
      }
      cleanContact = contactDigits.length === 11
        ? `(${contactDigits.slice(0, 2)}) ${contactDigits.slice(2, 7)}-${contactDigits.slice(7)}`
        : `(${contactDigits.slice(0, 2)}) ${contactDigits.slice(2, 6)}-${contactDigits.slice(6)}`;
    }

    const cleanMessage = sanitizeString(body.descricao, 1200);
    if (!cleanMessage || cleanMessage.length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, escreva sua mensagem de feedback (mínimo de 5 caracteres).'
      });
    }

    const parsedStars = Number(body.estrelasNum);
    const starsNum = Number.isInteger(parsedStars) ? Math.min(5, Math.max(1, parsedStars)) : 5;

    const validTypes = new Set(['Elogio', 'Sugestão', 'Reclamação']);
    const rawType = sanitizeString(body.tipo, 40);
    const cleanType = validTypes.has(rawType) ? rawType : 'Elogio';

    const validOrigins = new Set(['Site', 'Cardápio']);
    const rawOrigin = sanitizeString(body.origem, 30);
    const cleanOrigin = validOrigins.has(rawOrigin) ? rawOrigin : 'Site';

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const rawProductId = typeof body.produto_id === 'string' ? body.produto_id.trim() : '';
    const cleanProductId = UUID_RE.test(rawProductId) ? rawProductId : null;
    const cleanProductName = sanitizeString(body.produto_nome, 120) || null;
    const cleanProductCategory = sanitizeString(body.produto_categoria, 80) || null;
    const cleanProductSubcategory = sanitizeString(body.produto_subcategoria, 80) || null;

    const starsFormatted = `${'⭐'.repeat(starsNum)} (${starsNum}/5)`;
    const sentimento = starsNum >= 4 ? 'Positivo' : (starsNum === 3 ? 'Neutro' : 'Negativo');

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/inserir_feedback_theboss`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_nome: cleanName,
        p_contato: cleanContact,
        p_estrelas: starsFormatted,
        p_descricao: cleanMessage,
        p_sentimento: sentimento,
        p_tipo: cleanType,
        p_ip: clientIp,
        p_origem: cleanOrigin,
        p_produto_id: cleanProductId,
        p_produto_nome: cleanProductName,
        p_produto_categoria: cleanProductCategory,
        p_produto_subcategoria: cleanProductSubcategory
      })
    });

    const rpcData = await rpcRes.json().catch(() => ({}));

    if (!rpcRes.ok || rpcData.success === false) {
      return res.status(rpcData.error === 'rate_limit_exceeded' ? 429 : 500).json({
        success: false,
        message: rpcData.message || 'Não foi possível registrar seu feedback no momento. Tente novamente.'
      });
    }

    void emitPanelSync('feedbacks', 'insert');

    return res.status(200).json({
      success: true,
      codigo: String(rpcData.codigo || Math.floor(1000 + Math.random() * 9000)).replace(/[^0-9A-Za-z-]/g, '').slice(0, 16),
      message: 'Feedback enviado com sucesso!'
    });
  } catch (err) {
    console.error('Erro interno em /api/feedback');
    return res.status(500).json({
      success: false,
      message: 'Erro interno ao processar seu feedback. Tente novamente.'
    });
  }
}
