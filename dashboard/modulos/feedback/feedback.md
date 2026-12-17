# Módulo: Feedback (`/dashboard/feedback`)

## Arquivos
- `dashboard/modulos/feedback/feedback.html`
- `dashboard/modulos/feedback/feedback.js`
- `api/feedback.js`

## Contrato
- **Rota pública:** `/feedback`
- **Rota dashboard:** `/dashboard/feedback`
- **API pública:** `POST /api/feedback` (usa `api/_lib/security.js`, honeypot, rate limit, anti-injection).
