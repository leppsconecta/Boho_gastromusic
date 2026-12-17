/**
 * Shared security, sanitization, CORS, rate-limiting and env helpers for /api/* serverless functions.
 */

import fs from 'node:fs';
import path from 'node:path';

export const ALLOWED_ORIGINS = [
  'https://www.thebossburger.com.br',
  'https://thebossburger.com.br',
  'https://www.thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.com.br',
  'https://thebossburguerjundiai.vercel.app'
];

export const INJECTION_PATTERNS = [
  /[<>]/,
  /<\s*\/?\s*(?:script|iframe|object|embed|svg|img|math|style|link|meta|base|form|input)\b/i,
  /(?:javascript|vbscript)\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon[a-z]{2,20}\s*=/i,
  /\b(?:union\s+(?:all\s+)?select|drop\s+table|insert\s+into|delete\s+from|update\s+[a-z0-9_]+\s+set|alter\s+table|pg_sleep|information_schema)\b/i
];

export function isOriginAllowed(origin, { allowEmpty = true } = {}) {
  if (!origin) return allowEmpty;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/thebossburguerjundiai(-[a-z0-9]+)?-leppsconecta\.vercel\.app$/.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

export function applyCorsAndSecurityHeaders(req, res, { methods = 'GET, POST, OPTIONS', allowEmptyOrigin = true } = {}) {
  res.setHeader('Vary', 'Origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  const origin = req.headers.origin;
  if (origin) {
    if (!isOriginAllowed(origin, { allowEmpty: allowEmptyOrigin })) {
      res.status(403).json({ success: false, message: 'Origem não autorizada.' });
      return { ok: false, handled: true };
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return { ok: false, handled: true };
  }

  return { ok: true, handled: false };
}

export function hasMaliciousPayload(raw) {
  if (typeof raw !== 'string' || !raw) return false;
  return INJECTION_PATTERNS.some((re) => re.test(raw));
}

export function sanitizeString(str, maxLength = 255, { collapseWhitespace = false } = {}) {
  if (typeof str !== 'string') return '';
  let clean = str
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/<[^>]*>?/gm, '')
    .replace(/[<>]/g, '');

  if (collapseWhitespace) {
    clean = clean.replace(/\s+/g, ' ');
  }

  clean = clean.trim().replace(/^[=+\-@|]+/, '').trim();
  return clean.slice(0, maxLength);
}

export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter({ windowMs = 10 * 60 * 1000, maxAttempts = 5, maxEntries = 5000 } = {}) {
  const ipHits = new Map();

  return function checkRateLimit(clientIp, res) {
    const now = Date.now();
    if (ipHits.size >= maxEntries) {
      for (const [ip, data] of ipHits.entries()) {
        if ((now - data.firstHit) >= windowMs) {
          ipHits.delete(ip);
        }
      }
      if (ipHits.size >= maxEntries) {
        const firstKey = ipHits.keys().next().value;
        if (firstKey) ipHits.delete(firstKey);
      }
    }

    const hitData = ipHits.get(clientIp) || { count: 0, firstHit: now };
    if ((now - hitData.firstHit) > windowMs) {
      hitData.count = 0;
      hitData.firstHit = now;
    }

    if (hitData.count >= maxAttempts && (now - hitData.firstHit) < windowMs) {
      const remainingSecs = Math.ceil((windowMs - (now - hitData.firstHit)) / 1000);
      res.setHeader('Retry-After', remainingSecs);
      res.status(429).json({
        success: false,
        message: 'Muitas solicitações recentes. Aguarde alguns minutos antes de tentar novamente.'
      });
      return false;
    }

    hitData.count += 1;
    ipHits.set(clientIp, hitData);
    return true;
  };
}

export function readLocalEnvVar(name) {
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

export function getSupabaseEnv({ preferServiceRole = false } = {}) {
  const url = process.env.SUPABASE_URL || readLocalEnvVar('SUPABASE_URL');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || readLocalEnvVar('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = process.env.SUPABASE_ANON_KEY || readLocalEnvVar('SUPABASE_ANON_KEY');
  const key = preferServiceRole ? (serviceKey || anonKey) : anonKey;
  return { url, key };
}
