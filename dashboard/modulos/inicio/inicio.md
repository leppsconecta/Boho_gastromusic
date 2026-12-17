# 02 — Dashboard / Início (`/dashboard`) — CONECTADO AO SUPABASE

**Arquivos implementados:**
- [dashboard/modulos/inicio/inicio.html](../../dashboard/modulos/inicio/inicio.html)
- [dashboard/css/painel.css](../../dashboard/css/painel.css)
- [dashboard/js/confirm-modal.js](../../dashboard/js/confirm-modal.js) (global reutilizável)
- [dashboard/modulos/inicio/inicio.js](../../dashboard/modulos/inicio/inicio.js)
- [api/_lib/painel/reservas.js](../../api/_lib/painel/reservas.js) (`GET ?resource=bloqueios`, `POST action=bloquear_datas`, `DELETE action=desbloquear_data`)
- [api/reservas.js](../../api/reservas.js) (`GET ?action=blocked-dates` e validação via RPC `inserir_reserva_theboss`)
- Rotas configuradas em [vercel.json](../../vercel.json) e [serve.json](../../serve.json) na branch `dashboard` (`/dashboard` → `/dashboard/modulos/inicio/inicio.html`).

---

## 1. Shell do Painel (Sidebar Recolhida)
- **Largura fixa no desktop:** `58px` em `#081505` (apenas ícones em SVG de linha fina em `#FFF2B4`, sem separador).
- **Expansão:** expande para `210px` **somente ao passar o mouse (`:hover` / `:focus-within`)**, revelando os nomes das rotas.
- **Mobile (`<= 768px`):** barra compacta fixa no rodapé com rolagem horizontal.

## 2. Layout da Tela de Início (2 Colunas em Tela Única `100vh`)
- Grid: `minmax(0, 1.05fr) minmax(460px, 1fr)` com `height: calc(100vh - 40px)` e `align-items: stretch` (ocupa 100% da altura vertical disponível sem espaço vago abaixo).
- Scrollbar oculta na página e nos containers roláveis (`scrollbar-width: none` / `::-webkit-scrollbar { display: none }`).

### Coluna Esquerda — Calendário Mensal
- **Cabeçalho:** Mês/Ano à esquerda; controles `Bloquear data`, `<`, `Hoje`, `>` à direita.
- **Células dos dias (compactas com `grid-auto-rows: minmax(0, 1fr)`):**
  - Exibe por tipo de reserva real da tabela `thebossburguerjundiai.reservas` em fonte compacta (`9px`, sem quebra de linha):
    - `1 Reserva` / `N Reservas` (`Evento Privado` / `Confraternização`)
    - `N Comemo.` (`Aniversário`)
    - `N Cortesia` / `N Cortesias` (`Cortesia`)
  - Dia bloqueado (`thebossburguerjundiai.reservas_datas_bloqueadas`): fundo vermelho discreto, cadeado e rótulo `Bloqueado` (com observação no `title`), bloqueando novas reservas na página pública `/reservas` e na RPC `inserir_reserva_theboss`.
  - Dia atual: destaque em `#E5CD82`.

### Coluna Direita — KPIs + Agenda do Mês
1. **Faixa Superior (4 Cards KPI Reais Clicáveis):**
   - `Feedbacks` (`/dashboard/feedback`) — total
   - `Consumação` (`/dashboard/consumacoes`) — pendentes
   - `Cupons` (`/dashboard/cupons`) — ativos
   - `Currículos` (`/dashboard/curriculo`) — soma total
2. **Bloco Inferior (`Agenda de [Mês]`):**
   - Header em linha única: título à esquerda e filtros **Tipos** (`Reserva`, `Comemo.`, `Cortesia`) + **Status** + botão ícone **Limpar filtros** (`×`, visível apenas quando há filtro aplicado) à direita.
   - Scroll interno na lista (`.reservas-list`).
   - Cada item exibe **tag colorida de tipo** (`Reserva`, `Comemo.`, `Cortesia`) ao lado da data/hora.
   - Dropdown `<select class="status-select">` direto no card persistindo via `PATCH /api/painel/reservas` com cores por status (`Confirmado` verde, `Cancelado` preto, `Pendente` vermelho, `Finalizado` neutro).

## 3. Modais Implementados e Regras Globais
- **Regra Global de Modal:** ao abrir qualquer modal, o `.painel-shell` recebe `inert` e `html/body` recebem `.has-modal-open` (`overflow: hidden`, `pointer-events: none`, `user-select: none`).
- **Confirmação Global (`window.BossConfirm.ask`):** modal padrão para confirmações em todo o painel (`dashboard/js/confirm-modal.js`).
- **Modal de Detalhes do Dia (`#dayModalBackdrop`):**
  - **Tamanho fixo** (`width: 640px`, corpo `#dayModalList` fixo em `330px` com scroll interno).
  - **Abas fixas no header:** `Reservas`, `Comemo.`, `Cortesia` (com contadores dinâmicos).
  - Exibe detalhes da reserva, link WhatsApp de confirmação e alteração de status persistida no banco.
  - Se a data estiver bloqueada, exibe banner com motivo e **botão de lixeira** para excluir o bloqueio (com `BossConfirm`).
  - Botão **Bloquear Data** (em dia livre) pergunta **Apenas esta data** (com seleção/digitação de motivo e chips sugeridos) ou **Mais datas**.
- **Modal Completo de Bloqueio (`#blockModalBackdrop`):**
  - **Tamanho fixo** no desktop (`780px` × `445px` no corpo), sem variar ao trocar de modo.
  - **Coluna esquerda:** pesquisa em tempo real + lista de datas bloqueadas (até 5 visíveis + scroll) + **botão de lixeira** em cada item.
  - **Coluna direita:** alterna entre:
    1. **Seletor de bloqueio:** `Período` e `Dias separados por vírgula` (ambos com escolha explícita de **Mês** e **Ano**), ou `Mês inteiro` (grade de 12 checkboxes de meses sem dropdown) + campo **Observação** com chips rápidos.
    2. **Detalhes do bloqueio clicado:** exibe data e observação com botões **Desbloquear** (usa `BossConfirm`) e **Novo** (volta para o seletor).
