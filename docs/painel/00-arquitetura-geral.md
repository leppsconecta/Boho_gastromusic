# 00 — Arquitetura Geral do Painel Administrativo

## 1. Princípio de Design e Tecnologia
- **Stack do Front-end:** HTML5 semântico + CSS3 puro + JavaScript Vanilla modular (zero frameworks, zero bibliotecas de animação, zero efeitos pesados).
- **Estilo Visual ("Nu e Cru"):** Tipografia clean, espaçamento direto, bordas finas, zero sombras difusas pesadas, zero `backdrop-filter`.
- **Paleta Oficial — Modo Escuro Verde (alinhada ao site principal `site/css/style.css`):**
  - Fundo da aplicação: `#0B1C07` (derivado profundo de `--boss-forest` `#15370D`)
  - Superfície de cards / modais / inputs: `#122B0C` (e `#183811` para hover/cabeçalhos)
  - Sidebar recolhida: `#081505`
  - Borda padrão: `1px solid rgba(255, 242, 180, 0.14)`
  - Ação primária & Destaques: `#FFF2B4` (`--boss-cream`) e `#E5CD82` (`--boss-gold`) com texto `#15370D`
  - Texto principal: `#FFFDF2`
  - Texto secundário / discreto: `#E5CD82` / `#97AF91` (derivado legível de `--boss-sage`)
  - Estados operacionais discretos:
    - Confirmado / Ativo: `#86EFAC` sobre `rgba(34, 197, 94, 0.14)`
    - Bloqueado / Pendente crítico: `#FCA5A5` sobre `rgba(220, 38, 38, 0.18)`
    - Finalizado / Neutro: `#B6C7B1` sobre `rgba(255, 255, 255, 0.06)`
- **Tipografia:** `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif` com `font-variant-numeric: tabular-nums` em datas, horários, telefones e contadores.

## 2. Estrutura de Pastas

```text
thebossburguerjundiai/
├── docs/
│   └── painel/
│       ├── 00-arquitetura-geral.md
│       ├── 01-login-e-seguranca.md
│       ├── 02-dashboard-inicio.md
│       ├── 03-banco-de-dados.md
│       ├── 04-modulos-rotas.md
│       ├── 05-reservas.md
│       └── 06-consumacao-e-mimo.md
│
├── site/                      <- Site público (branch main + dashboard)
│   ├── assets/
│   ├── components/
│   ├── css/
│   ├── js/
│   └── *.html                 (inclui reservas.html)
│
├── dashboard/                 <- Painel administrativo (exclusivo branch dashboard)
│   ├── css/
│   │   └── painel.css
│   ├── js/
│   │   ├── boss-store.js      -> Camada global SWR + Optimistic UI + Sync (window.BossStore)
│   │   ├── boss-toast.js      -> Notificador global pós-salvamento 2,8s (window.BossToast)
│   │   └── confirm-modal.js   -> Modal global reutilizável (window.BossConfirm.ask)
│   └── modulos/
│       ├── inicio/
│       ├── reservas/
│       ├── curriculos/
│       ├── marketing/
│       ├── cupons/
│       ├── consumacoes/
│       ├── feedback/
│       └── cardapio/
│
└── api/                       <- Serverless Functions Vercel (site público + futuras APIs do painel)
```

## 3. Rotas Independentes e Branches
- **Branch `main` (Produção — `https://www.thebossburger.com.br`):** publica apenas `site/` e `api/` (`/`, `/contato`, `/galeria`, `/reservas`, `/trabalhe-conosco`, `/feedback`, `/cardapio`). Rotas `/dashboard*` e `/admin` são bloqueadas (`404`).
- **Branch `dashboard` (Local):** mantém `dashboard/` e `docs/painel/` para desenvolvimento local em `http://localhost:3000/dashboard*`:
  - `/dashboard` → `/dashboard/modulos/inicio/inicio.html`
  - `/dashboard/reservas` → `/dashboard/modulos/reservas/reservas.html`
  - `/dashboard/curriculo` → `/dashboard/modulos/curriculos/curriculos.html`
  - `/dashboard/marketing` → `/dashboard/modulos/marketing/marketing.html`
  - `/dashboard/cupons` → `/dashboard/modulos/cupons/cupons.html`
  - `/dashboard/consumacoes` → `/dashboard/modulos/consumacoes/consumacoes.html`
  - `/dashboard/feedback` → `/dashboard/modulos/feedback/feedback.html`
  - `/dashboard/cardapio` → `/dashboard/modulos/cardapio/cardapio.html`
  - `/admin` → Login (etapa final)

## 4. Regras de Construção
1. Manter a branch `main` exclusivamente com o site público (`site/` e `api/`) — nunca publicar `dashboard/` na `main` sem autenticação real (`/admin`).
2. Nenhuma lógica de autenticação ou chave privada pode ficar exposta no front-end.
3. Todo módulo e tabela são mapeados nos `.md`s antes da implementação definitiva.
4. **Modais com fundo 100% inativo:** ao abrir qualquer modal, o fundo fica travado (`inert`, `pointer-events: none`, `user-select: none` e `overflow: hidden`).
5. **Sidebar sem separador:** barra lateral recolhida contínua, expandindo apenas ao passar o mouse (`:hover`).
6. **Zero deploy automático:** nunca executar `vercel` (`--prod` ou preview) nem `git push` automaticamente; todo envio ao Git e publicação na Vercel será feito manualmente pelo proprietário quando estiver pronto.
7. **Notificador Global (`window.BossToast` — `dashboard/js/boss-toast.js`):** carregado em todos os módulos do painel (`dashboard/modulos/*/*.html`). Exibe um toast discreto no canto inferior direito por ~2,8 segundos (`BossToast.success`, `BossToast.error`, `BossToast.info`) **somente após a confirmação real do servidor/Supabase** (nunca antes da resposta da API), garantindo que a confirmação visual represente dados efetivamente persistidos.
8. **Regra Global de Fatiamento de Módulos (300–500 linhas por arquivo):** nenhum script de módulo deve ultrapassar ~600 linhas. Todo módulo complexo em `dashboard/modulos/<modulo>/` deve ser fatiado em arquivos especializados carregados em ordem no `<modulo>.html` (100% compatível com CSP sem `inline script`):
   - `<modulo>.state.js` → estado, constantes, mapeadores e formatadores puros.
   - `<modulo>.api.js` → chamadas `fetch` + `BossStore` (`subscribe`/`mutate`) + `BossToast`.
   - `<modulo>.render.js` → renderização segura (`createElement`/`textContent`) de tabela, contadores, filtros e paginação.
   - `<modulo>.modals.js` → modais (criar/editar, envio, histórico, detalhes).
   - `<modulo>.js` → orquestrador leve (event listeners e inicialização).
