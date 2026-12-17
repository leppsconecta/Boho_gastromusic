# 04 — Mapa dos Módulos, Rotas e Branches

## Separação de Branches (`main` vs `dashboard`)
- **Branch `main` (Produção — `https://www.thebossburger.com.br`):** contém **exclusivamente** o site público (`site/`, `api/`), sem nenhum arquivo de `dashboard/` ou `docs/`. Qualquer acesso a `/dashboard*` ou `/admin` retorna `404`.
- **Branch `dashboard` (Desenvolvimento local do Painel):** contém `site/`, `api/`, `dashboard/` e `docs/painel/` para desenvolvimento e testes em `localhost:3000`.

---

## Rotas Públicas do Site (`main` e `dashboard`)
- `/` (`/main`, `/home`) → Home (`site/index.html`) — inclui horário `Terça a Domingo • 18h às 22h30` e Delivery `Anota AI` + `iFood`
- `/contato` → Contato (`site/contato.html`)
- `/galeria` → Galeria (`site/galeria.html`)
- `/reservas` → Solicitação de Reservas (`site/reservas.html` → `POST /api/reservas` → `thebossburguerjundiai.reservas`)
- `/trabalhe-conosco` (`/curriculo`) → Currículos (`site/trabalhe-conosco.html` → `POST /api/curriculos`)
- `/feedback` → Feedback (`site/feedback.html` → `POST /api/feedback`)
- `/consumacao/:codigo` → Voucher público de cortesia/consumação (`site/consumacao.html` → `GET /api/consumacao-publica`)
- `/cardapio` → Redirect Cardápio

---

## Módulos do Painel (exclusivos da branch `dashboard`)

| # | Rota | Arquivo HTML | Status |
|---|---|---|---|
| **1** | `/dashboard` (Início) | `dashboard/modulos/inicio/inicio.html` | **Concluído (Front-end)** |
| **2** | `/dashboard/reservas` | `dashboard/modulos/reservas/reservas.html` | **Sincronizado (Front-end + Supabase via `/api/painel/reservas`)** |
| **3** | `/dashboard/curriculo` | `dashboard/modulos/curriculos/curriculos.html` | **Concluído (Front-end)** |
| **4** | `/dashboard/marketing` | `dashboard/modulos/marketing/marketing.html` | **Concluído (Front-end)** |
| **5** | `/dashboard/cupons` | `dashboard/modulos/cupons/cupons.html` | **Concluído (Front-end)** |
| **6** | `/dashboard/consumacoes` | `dashboard/modulos/consumacoes/consumacoes.html` | **Sincronizado (Front-end + Supabase via `/api/painel/consumacoes`)** |
| **7** | `/dashboard/feedback` | `dashboard/modulos/feedback/feedback.html` | **Sincronizado (Front-end + Supabase via `/api/painel/feedbacks`)** |
| **8** | `/dashboard/cardapio` | `dashboard/modulos/cardapio/cardapio.html` | **Sincronizado (Front-end + Supabase via `/api/painel/cardapio`)** |
| **9** | `/dashboard/parcerias` | `dashboard/modulos/parcerias/parcerias.html` | **Sincronizado (Front-end + Supabase via `/api/painel/parcerias`)** |
| **10** | `/dashboard/arquivos` | `dashboard/modulos/arquivos/arquivos.html` | **Sincronizado (Front-end + Supabase Storage/DB via `/api/painel/arquivos`)** |
| **11** | `/admin` (Login & Auth + Integração Banco) | `dashboard/index.html` + `api/painel/*` | **Sincronizado** |
