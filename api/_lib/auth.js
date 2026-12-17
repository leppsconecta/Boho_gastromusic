/**
 * Shared authentication & HttpOnly session cookie helpers for /api/auth/* and /api/painel/*.
 */

import { getSupabaseEnv } from './security.js';

export const SESSION_COOKIE_NAME = 'tb_admin_session';

export function parseCookies(req) {
  const header = req.headers?.cookie;
  const cookies = {};
  if (!header || typeof header !== 'string') return cookies;

  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function isHttpsRequest(req) {
  const proto = req.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export function buildSessionCookie(token, maxAgeSeconds = 3600, req = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(60, Math.floor(Number(maxAgeSeconds) || 3600))}`
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie(req = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export async function verifySupabaseAccessToken(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false, user: null };
  }

  const { url, key } = getSupabaseEnv({ preferServiceRole: false });
  if (!url || !key) {
    return { valid: false, user: null };
  }

  try {
    const response = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      return { valid: false, user: null };
    }

    const data = await response.json();
    if (!data || !data.id) {
      return { valid: false, user: null };
    }

    const meta = data.user_metadata && typeof data.user_metadata === 'object' ? data.user_metadata : {};
    const nome = String(meta.name || meta.full_name || meta.nome || '').trim();

    return {
      valid: true,
      user: {
        id: data.id,
        email: data.email || '',
        nome
      }
    };
  } catch {
    return { valid: false, user: null };
  }
}

export function buildHistoricoActor(user) {
  const email = user && typeof user.email === 'string' ? user.email.trim() : '';
  const nome = user && typeof user.nome === 'string' ? user.nome.trim() : '';
  return {
    usuario_id: user && user.id ? user.id : null,
    usuario_email: email,
    usuario_nome: nome || email || 'Usuário'
  };
}

export async function requireAdminSession(req, res) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const { valid, user } = await verifySupabaseAccessToken(token);

  if (!valid) {
    res.status(401).json({
      success: false,
      authenticated: false,
      message: 'Sessão inválida ou expirada. Faça login novamente.'
    });
    return null;
  }

  return user;
}
