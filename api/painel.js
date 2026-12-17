/**
 * Vercel Serverless Function: /api/painel
 * Roteador único para /api/painel/* (via rewrite no vercel.json).
 * Mantém o projeto dentro do limite de 12 Serverless Functions do plano Hobby.
 */

import arquivosHandler from './_lib/painel/arquivos.js';
import cardapioHandler from './_lib/painel/cardapio.js';
import consumacoesHandler from './_lib/painel/consumacoes.js';
import cuponsHandler from './_lib/painel/cupons.js';
import curriculosHandler from './_lib/painel/curriculos.js';
import feedbacksHandler from './_lib/painel/feedbacks.js';
import parceriasHandler from './_lib/painel/parcerias.js';
import reservasHandler from './_lib/painel/reservas.js';

const HANDLERS = {
  arquivos: arquivosHandler,
  cardapio: cardapioHandler,
  consumacoes: consumacoesHandler,
  cupons: cuponsHandler,
  curriculos: curriculosHandler,
  feedbacks: feedbacksHandler,
  parcerias: parceriasHandler,
  reservas: reservasHandler
};

function resolveResource(req) {
  const fromQuery = String(req.query?.resource || '').trim().toLowerCase();
  if (fromQuery) return fromQuery;

  const urlPath = String(req.url || '').split('?')[0];
  const match = urlPath.match(/\/api\/painel\/([^/]+)/i);
  return match ? match[1].toLowerCase() : '';
}

export default async function handler(req, res) {
  const resource = resolveResource(req);
  const target = HANDLERS[resource];

  if (!target) {
    return res.status(404).json({ success: false, message: 'Rota do painel não encontrada.' });
  }

  if (!process.env.VERCEL) {
    try {
      const freshMod = await import(`./_lib/painel/${resource}.js?t=${Date.now()}`);
      if (typeof freshMod.default === 'function') {
        return freshMod.default(req, res);
      }
    } catch {
      // Fallback para o handler estático
    }
  }

  return target(req, res);
}
