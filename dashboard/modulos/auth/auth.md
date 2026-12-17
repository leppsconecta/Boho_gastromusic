# Módulo Auth — Painel Administrativo

## Rotas
- `GET /admin` → `dashboard/modulos/auth/auth.html` (tela de login)
- `POST /api/auth/login` → autentica via Supabase Auth (`/auth/v1/token?grant_type=password`) e define cookie `HttpOnly`
- `POST /api/auth/logout` → limpa o cookie de sessão
- `GET /api/auth/session` → valida o cookie atual via Supabase Auth (`/auth/v1/user`)

## Sessão & Segurança
- Cookie: `tb_admin_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` em HTTPS/produção).
- Rate limit: 8 tentativas a cada 10 minutos por IP em `/api/auth/login`.
- Proteção de rotas:
  - `/dashboard/js/auth-guard.js` verifica `/api/auth/session` em todas as páginas do painel e redireciona para `/admin` se não autenticado.
  - Endpoints `/api/painel/*` exigem sessão válida via `requireAdminSession(req, res)` (`401` se inválido).
