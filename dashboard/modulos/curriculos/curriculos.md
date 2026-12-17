# Módulo: Currículos (`/dashboard/curriculo`)

## Arquivos
- `dashboard/modulos/curriculos/curriculos.html`
- `dashboard/modulos/curriculos/curriculos.js`
- `api/painel/curriculos.js`
- `api/curriculos.js`

## Contrato
- **Rota pública:** `/trabalhe-conosco` (`/curriculo`, `/curriculos`)
- **Rota dashboard:** `/dashboard/curriculo`
- **API pública:** `POST /api/curriculos` (usa `api/_lib/security.js`, honeypot, rate limit, anti-injection).
- **API painel:** `/api/painel/curriculos` (`GET`, `PATCH`, `DELETE`) protegida por `requireAdminSession`.
- **Tabela Supabase:** `thebossburguerjundiai.curriculos`
- **Valores válidos de `status`:** `novo`, `apto`, `descartado` (constraint `curriculos_status_check`, default `novo`).
- **Ação Ver:** abre diretamente o link público `arquivo_url` em nova aba (`target="_blank"`).
