/**
 * Vercel Serverless Function: /api/auth
 * Consolida /api/auth/login, /api/auth/logout e /api/auth/session (via rewrite no vercel.json).
 */

import {
  applyCorsAndSecurityHeaders,
  createRateLimiter,
  getClientIp,
  getSupabaseEnv,
  hasMaliciousPayload,
  sanitizeString
} from './_lib/security.js';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  requireAdminSession
} from './_lib/auth.js';

const checkLoginRateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxAttempts: 8
});

function resolveAuthAction(req) {
  const fromQuery = String(req.query?.action || '').trim().toLowerCase();
  if (fromQuery) return fromQuery;

  const reqUrl = String(req.url || '');
  if (reqUrl.includes('/login')) return 'login';
  if (reqUrl.includes('/logout')) return 'logout';
  if (reqUrl.includes('/session')) return 'session';
  return '';
}

async function handleLogin(req, res) {
  const cors = applyCorsAndSecurityHeaders(req, res, { methods: 'POST, OPTIONS' });
  if (cors.handled) return;

  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  const clientIp = getClientIp(req);
  if (!checkLoginRateLimit(clientIp, res)) return;

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawEmail = typeof body.email === 'string' ? body.email : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';

  if (hasMaliciousPayload(rawEmail)) {
    return res.status(400).json({ success: false, message: 'Dados inválidos.' });
  }

  const email = sanitizeString(rawEmail, 160, { collapseWhitespace: true }).toLowerCase();
  const password = rawPassword.trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 6) {
    return res.status(400).json({ success: false, message: 'Informe um e-mail e senha válidos.' });
  }

  const { url, key } = getSupabaseEnv({ preferServiceRole: false });
  if (!url || !key) {
    return res.status(500).json({ success: false, message: 'Configuração de autenticação ausente.' });
  }

  try {
    const authRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    const authData = await authRes.json().catch(() => ({}));

    if (!authRes.ok || !authData.access_token) {
      return res.status(401).json({
        success: false,
        message: 'E-mail ou senha inválidos.'
      });
    }

    const cookie = buildSessionCookie(authData.access_token, authData.expires_in || 3600, req);
    res.setHeader('Set-Cookie', cookie);

    return res.status(200).json({
      success: true,
      user: {
        email: authData.user?.email || email
      }
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Erro ao autenticar. Tente novamente.'
    });
  }
}

async function handleLogout(req, res) {
  const cors = applyCorsAndSecurityHeaders(req, res, { methods: 'POST, OPTIONS' });
  if (cors.handled) return;

  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  res.setHeader('Set-Cookie', buildClearSessionCookie(req));
  return res.status(200).json({ success: true });
}

async function handleSession(req, res) {
  const cors = applyCorsAndSecurityHeaders(req, res, { methods: 'GET, OPTIONS' });
  if (cors.handled) return;

  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Método não permitido.' });
  }

  const user = await requireAdminSession(req, res);
  if (!user) return;

  return res.status(200).json({
    success: true,
    authenticated: true,
    user
  });
}

export default async function handler(req, res) {
  const action = resolveAuthAction(req);
  if (action === 'login') return handleLogin(req, res);
  if (action === 'logout') return handleLogout(req, res);
  if (action === 'session') return handleSession(req, res);

  return res.status(404).json({ success: false, message: 'Rota de autenticação não encontrada.' });
}
