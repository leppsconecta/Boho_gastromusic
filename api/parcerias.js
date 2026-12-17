/**
 * Vercel Serverless Function: /api/parcerias
 * Blindagem contra XSS, SQL Injection, CSV/Formula Injection, CSRF e abuso automatizado (Honeypot + Rate Limit).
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
const VALID_PARTNERSHIP_TYPES = new Set(['Influencers', 'Música', 'Serviço', 'Produto', 'Outros']);
const VALID_ORIGINS = new Set(['Site', 'Cardápio']);

function formatPhoneBr(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) return null;
  return digits.length === 11
    ? `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
    : `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
}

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

    if (body.website_url && String(body.website_url).trim() !== '') {
      return res.status(400).json({ success: false, message: 'Envio bloqueado por verificação de segurança.' });
    }

    const rawExtras = Array.isArray(body.outros_links) ? body.outros_links.slice(0, 5) : [];
    const fieldsToCheck = [
      body.nome,
      body.telefone,
      body.tipo_parceria,
      body.instagram,
      body.tiktok,
      body.descricao,
      ...rawExtras
    ];

    if (fieldsToCheck.some(hasMaliciousPayload)) {
      return res.status(400).json({
        success: false,
        message: 'Foram detectados caracteres ou comandos não permitidos no preenchimento.'
      });
    }

    const cleanName = sanitizeString(body.nome, 100);
    if (!cleanName || !SAFE_NAME_RE.test(cleanName)) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, informe um nome válido (apenas letras e espaços, mínimo de 2 caracteres).'
      });
    }

    const cleanPhone = formatPhoneBr(body.telefone);
    if (!cleanPhone) {
      return res.status(400).json({
        success: false,
        message: 'Informe um telefone válido com DDD (10 ou 11 dígitos).'
      });
    }

    const rawType = sanitizeString(body.tipo_parceria, 40);
    if (!VALID_PARTNERSHIP_TYPES.has(rawType)) {
      return res.status(400).json({
        success: false,
        message: 'Selecione um tipo de parceria válido.'
      });
    }

    const cleanInstagram = sanitizeString(body.instagram, 120) || null;
    const cleanTiktok = sanitizeString(body.tiktok, 120) || null;
    const cleanExtras = rawExtras
      .map((item) => sanitizeString(item, 150))
      .filter(Boolean);

    if (!cleanInstagram && !cleanTiktok && cleanExtras.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Informe ao menos um perfil de rede social (Instagram ou outro canal).'
      });
    }

    const cleanDesc = sanitizeString(body.descricao, 1500);
    if (!cleanDesc || cleanDesc.length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Descreva sua proposta de parceria (mínimo de 5 caracteres).'
      });
    }

    const rawOrigin = sanitizeString(body.origem, 30);
    const cleanOrigin = VALID_ORIGINS.has(rawOrigin) ? rawOrigin : 'Site';

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/inserir_parceria_theboss`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_nome: cleanName,
        p_telefone: cleanPhone,
        p_tipo_parceria: rawType,
        p_instagram: cleanInstagram,
        p_tiktok: cleanTiktok,
        p_outros_links: cleanExtras,
        p_descricao: cleanDesc,
        p_origem: cleanOrigin,
        p_ip: clientIp
      })
    });

    const rpcData = await rpcRes.json().catch(() => ({}));

    if (!rpcRes.ok || rpcData.success === false) {
      return res.status(rpcData.error === 'rate_limit_exceeded' ? 429 : 500).json({
        success: false,
        message: rpcData.message || 'Não foi possível enviar sua proposta de parceria no momento.'
      });
    }

    void emitPanelSync('parcerias', 'insert');

    return res.status(200).json({
      success: true,
      codigo: String(rpcData.codigo || Math.floor(1000 + Math.random() * 9000)).replace(/[^0-9A-Za-z-]/g, '').slice(0, 16),
      message: 'Proposta de parceria enviada com sucesso!'
    });
  } catch (err) {
    console.error('Erro interno em /api/parcerias');
    return res.status(500).json({
      success: false,
      message: 'Erro interno ao processar sua proposta. Tente novamente.'
    });
  }
}
