/**
 * Vercel Serverless Function: /api/curriculos
 * Blindagem avançada contra XSS, SQL Injection, CSV/Formula Injection, CSRF, Path Traversal e upload malicioso.
 * Credenciais obtidas exclusivamente via variáveis de ambiente do servidor (zero chaves no código).
 */

import crypto from 'node:crypto';
import path from 'node:path';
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

const SAFE_NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]{3,100}$/;
const SAFE_LOCATION_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s.,'()-]{2,60}$/;
const SAFE_ROLE_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s/&.,'()-]{2,100}$/;

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png'
]);

function verifyFileSignature(buffer, ext) {
  if (!buffer || buffer.length < 4) return false;

  switch (ext) {
    case '.pdf':
      return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
    case '.png':
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
    case '.jpg':
    case '.jpeg':
      return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
    case '.docx':
      return buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04;
    case '.doc':
      return buffer[0] === 0xD0 && buffer[1] === 0xCF && buffer[2] === 0x11 && buffer[3] === 0xE0;
    default:
      return false;
  }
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
    console.error('Configuração de servidor incompleta: variáveis SUPABASE_URL ou SUPABASE_ANON_KEY ausentes.');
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

    // Bloqueio imediato de tentativas explícitas de XSS / SQL Injection
    const textFieldsToCheck = [body.fullName, body.city, body.neighborhood, body.role, body.message];
    if (textFieldsToCheck.some(hasMaliciousPayload)) {
      return res.status(400).json({
        success: false,
        message: 'Foram detectados caracteres ou comandos não permitidos no preenchimento.'
      });
    }

    const cleanFullName = sanitizeString(body.fullName, 100);
    const phoneDigits = String(body.phone || '').replace(/\D/g, '').slice(0, 11);
    const cleanGender = sanitizeString(body.gender, 20);
    const cleanAgeRange = sanitizeString(body.ageRange, 30);
    const cleanCity = sanitizeString(body.city, 60);
    const cleanNeighborhood = sanitizeString(body.neighborhood, 60);
    const cleanRole = sanitizeString(body.role, 100);
    const cleanMessage = sanitizeString(body.message, 1000);

    if (!cleanFullName || !SAFE_NAME_RE.test(cleanFullName)) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, informe um nome completo válido (apenas letras e espaços, mínimo de 3 caracteres).'
      });
    }

    if (!phoneDigits || phoneDigits.length < 10 || phoneDigits.length > 11) {
      return res.status(400).json({
        success: false,
        message: 'Informe um telefone válido com DDD (10 ou 11 dígitos numéricos).'
      });
    }

    const formattedPhone = phoneDigits.length === 11
      ? `(${phoneDigits.slice(0, 2)}) ${phoneDigits.slice(2, 7)}-${phoneDigits.slice(7)}`
      : `(${phoneDigits.slice(0, 2)}) ${phoneDigits.slice(2, 6)}-${phoneDigits.slice(6)}`;

    const validGenders = new Set(['Masculino', 'Feminino']);
    if (!cleanGender || !validGenders.has(cleanGender)) {
      return res.status(400).json({ success: false, message: 'Opção de sexo inválida.' });
    }

    const validAgeRanges = new Set([
      '13 a 17 anos',
      '18 a 24 anos',
      '25 a 34 anos',
      '35 a 44 anos',
      '45 a 54 anos',
      '+ de 60 anos'
    ]);
    if (!cleanAgeRange || !validAgeRanges.has(cleanAgeRange)) {
      return res.status(400).json({ success: false, message: 'Faixa etária inválida.' });
    }

    if (!cleanCity || !SAFE_LOCATION_RE.test(cleanCity)) {
      return res.status(400).json({ success: false, message: 'Informe uma cidade válida.' });
    }

    if (!cleanNeighborhood || !SAFE_LOCATION_RE.test(cleanNeighborhood)) {
      return res.status(400).json({ success: false, message: 'Informe um bairro válido.' });
    }

    if (!cleanRole || !SAFE_ROLE_RE.test(cleanRole)) {
      return res.status(400).json({ success: false, message: 'Selecione ou informe um cargo válido.' });
    }

    if (!body.fileBase64 || !body.fileName) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, anexe o arquivo do seu currículo (PDF, Word ou Imagem até 5MB).'
      });
    }

    if (typeof body.fileBase64 !== 'string' || body.fileBase64.length > 7.5 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'O arquivo anexado excede o limite máximo permitido de 5MB.'
      });
    }

    const rawFileName = sanitizeString(path.basename(String(body.fileName)), 120);
    const ext = path.extname(rawFileName).toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return res.status(400).json({
        success: false,
        message: 'Tipo de arquivo não permitido. Envie apenas PDF, Word (.doc, .docx) ou imagens (.jpg, .png).'
      });
    }

    const fileMime = typeof body.fileType === 'string' ? body.fileType.toLowerCase().trim() : '';
    if (fileMime && !ALLOWED_MIME_TYPES.has(fileMime)) {
      return res.status(400).json({
        success: false,
        message: 'Tipo MIME inválido para o arquivo enviado.'
      });
    }

    const cleanBase64 = body.fileBase64.replace(/^data:[^;]+;base64,/, '');
    const fileBuffer = Buffer.from(cleanBase64, 'base64');

    const MAX_FILE_BYTES = 5 * 1024 * 1024;
    if (!fileBuffer.length || fileBuffer.length > MAX_FILE_BYTES) {
      return res.status(400).json({
        success: false,
        message: 'O arquivo anexado é inválido ou excede 5MB.'
      });
    }

    if (!verifyFileSignature(fileBuffer, ext)) {
      return res.status(400).json({
        success: false,
        message: 'O conteúdo do arquivo não coincide com sua extensão. Envie um arquivo legítimo.'
      });
    }

    const randomToken = crypto.randomBytes(16).toString('hex');
    const storageFileName = `${Date.now()}_${randomToken}${ext}`;
    const storagePath = `curriculos/${storageFileName}`;
    const safeOriginalFileName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);

    let fileUrl = null;
    try {
      const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/thebossburger/${storagePath}`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': fileMime || 'application/octet-stream',
          'x-upsert': 'false'
        },
        body: fileBuffer
      });

      if (uploadRes.ok) {
        fileUrl = `${SUPABASE_URL}/storage/v1/object/public/thebossburger/${storagePath}`;
      } else {
        console.error('Aviso: Falha no upload para o Supabase Storage');
      }
    } catch (uploadErr) {
      console.error('Erro de rede ao enviar arquivo para o Supabase Storage');
    }

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/inserir_curriculo_theboss`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_nome: cleanFullName,
        p_telefone: formattedPhone,
        p_sexo: cleanGender,
        p_faixa_etaria: cleanAgeRange,
        p_cidade: cleanCity,
        p_bairro: cleanNeighborhood,
        p_cargo: cleanRole,
        p_mensagem: cleanMessage || null,
        p_arquivo_url: fileUrl,
        p_arquivo_nome: safeOriginalFileName,
        p_ip: clientIp
      })
    });

    if (!rpcRes.ok) {
      return res.status(500).json({
        success: false,
        message: 'Erro ao registrar currículo no banco de dados. Tente novamente.'
      });
    }

    const rpcData = await rpcRes.json().catch(() => ({}));
    if (rpcData && rpcData.success === false) {
      return res.status(rpcData.error === 'rate_limit_exceeded' ? 429 : 400).json({
        success: false,
        message: rpcData.message || 'Não foi possível registrar seu currículo.'
      });
    }

    return res.status(200).json({
      success: true,
      id: rpcData?.id || null,
      message: 'Currículo recebido com sucesso!'
    });
  } catch (err) {
    console.error('Erro interno em /api/curriculos');
    return res.status(500).json({
      success: false,
      message: 'Ocorreu um erro interno ao processar sua solicitação. Tente novamente.'
    });
  }
}
