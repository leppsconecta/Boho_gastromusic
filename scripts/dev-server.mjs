/**
 * Lightweight local dev server for port 3000.
 * Serves static files with vercel.json rewrites AND executes /api/*.js serverless functions.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.PORT) || 3000;
const ROOT = process.cwd();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function loadRewrites() {
  try {
    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    return Array.isArray(vercelConfig.rewrites) ? vercelConfig.rewrites : [];
  } catch {
    return [];
  }
}

const REWRITES = loadRewrites();

function applyRewrites(pathname) {
  for (const rule of REWRITES) {
    if (rule.source === pathname) {
      return rule.destination;
    }
    if (rule.source.includes('(.*)')) {
      const regexStr = '^' + rule.source.replace('(.*)', '(.*)') + '$';
      const match = pathname.match(new RegExp(regexStr));
      if (match) {
        return rule.destination.replace('$1', match[1] || '');
      }
    } else if (rule.source.includes(':')) {
      const regexStr = '^' + rule.source.replace(/:[^/]+/g, '([^/]+)') + '$';
      const match = pathname.match(new RegExp(regexStr));
      if (match) {
        return rule.destination;
      }
    }
  }
  return pathname;
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve(undefined);
      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('application/json')) {
        try {
          return resolve(JSON.parse(raw));
        } catch {
          return resolve(raw);
        }
      }
      return resolve(raw);
    });
    req.on('error', () => resolve(undefined));
  });
}

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const rawPath = urlObj.pathname;
  const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;

  if (pathname.startsWith('/api/')) {
    const rewritten = applyRewrites(pathname);
    const rewrittenUrl = new URL(rewritten, `http://localhost:${PORT}`);
    const apiPath = path.join(ROOT, rewrittenUrl.pathname + '.js');
    if (fs.existsSync(apiPath) && fs.statSync(apiPath).isFile()) {
      try {
        req.query = {
          ...Object.fromEntries(rewrittenUrl.searchParams.entries()),
          ...Object.fromEntries(urlObj.searchParams.entries())
        };
        req.body = await readBody(req);
        enhanceRes(res);
        const mod = await import(`${pathToFileURL(apiPath).href}?t=${Date.now()}`);
        if (typeof mod.default === 'function') {
          await mod.default(req, res);
          return;
        }
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ success: false, message: err.message || 'Erro interno.' }));
        return;
      }
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ success: false, message: 'Endpoint não encontrado.' }));
    return;
  }

  let targetPath = applyRewrites(pathname);
  let filePath = path.join(ROOT, targetPath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (fs.existsSync(filePath + '.html')) {
      filePath = filePath + '.html';
    } else if (fs.existsSync(path.join(filePath, 'index.html'))) {
      filePath = path.join(filePath, 'index.html');
    } else {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Local dev server running at http://localhost:${PORT}`);
});
