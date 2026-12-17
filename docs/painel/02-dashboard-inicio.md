# 02 — Dashboard / Início (`/dashboard`) — CONCLUÍDO (Front-end)

**Arquivos implementados:**
- [dashboard/modulos/inicio/inicio.html](../../dashboard/modulos/inicio/inicio.html)
- [dashboard/css/painel.css](../../dashboard/css/painel.css)
- [dashboard/js/confirm-modal.js](../../dashboard/js/confirm-modal.js) (global reutilizável)
- [dashboard/modulos/inicio/inicio.js](../../dashboard/modulos/inicio/inicio.js)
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
  - Exibe por tipo de evento em fonte compacta (`9px`, sem quebra de linha):
    - `1 Reserva` / `N Reservas`
    - `N Comemo.`
    - `N Cortesia` / `N Cortesias`
    - `N Promoção` / `N Promoções`
    - `N Promoter`
    - `N Feriado`
  - Dia bloqueado: fundo vermelho discreto, cadeado e rótulo `Bloqueado` (com observação no `title`).
  - Dia atual: destaque em `#E5CD82`.

### Coluna Direita — KPIs + Agenda do Mês
1. **Faixa Superior (5 Cards KPI Clicáveis com texto completo):**
   - `Feedbacks` (`/dashboard/feedback`)
   - `Consumação` (`/dashboard/consumacoes`)
   - `Promocional` (`/dashboard/marketing`)
   - `Cupons` (`/dashboard/cupons`)
   - `Currículos` (`/dashboard/curriculo`)
2. **Bloco Inferior (`Agenda de [Mês]`):**
   - Header em linha única: título à esquerda e filtros **Tipos** + **Status** + botão ícone **Limpar filtros** (`×`, visível apenas quando há filtro aplicado) à direita.
   - Scroll interno na lista (`.reservas-list`).
   - Cada item exibe **tag colorida de tipo** (`Reserva`, `Comemo.`, `Cortesia`, `Promoção`, `Promoter`, `Feriado`) ao lado da data/hora.
   - Dropdown `<select class="status-select">` direto no card para reservas/comemorações/promoter com cores por status (`Confirmado` verde, `Cancelado` preto, `Pendente` vermelho, `Finalizado` neutro).

## 3. Modais Implementados e Regras Globais
- **Regra Global de Modal:** ao abrir qualquer modal, o `.painel-shell` recebe `inert` e `html/body` recebem `.has-modal-open` (`overflow: hidden`, `pointer-events: none`, `user-select: none`).
- **Confirmação Global (`window.BossConfirm.ask`):** modal padrão para confirmações em todo o painel (`dashboard/js/confirm-modal.js`).
- **Modal de Detalhes do Dia (`#dayModalBackdrop`):**
  - **Tamanho fixo** (`width: 640px`, corpo `#dayModalList` fixo em `330px` com scroll interno).
  - **Abas fixas no header:** `Reservas`, `Comemo.`, `Cortesia`, `Promoções`, `Promoter`, `Feriado` (com contadores dinâmicos).
  - Exibe descrição e detalhes completos por categoria:
    - **Cortesia / Voucher:** código, status, beneficiário, contato, benefício, valor/limite, validade e quem liberou.
    - **Promoter:** ação que fará no dia, `@Instagram`, pessoas na lista, acordo/benefício, observações, WhatsApp e status.
    - **Promoção / Feriado:** descrição completa, horário/vigência e regras/observações.
  - Se a data estiver bloqueada, exibe banner com motivo e **botão de lixeira** para excluir o bloqueio (com `BossConfirm`).
  - Botão **Bloquear Data** (em dia livre) pergunta **Apenas esta data** (com seleção/digitação de motivo e chips sugeridos) ou **Mais datas**.
- **Modal Completo de Bloqueio (`#blockModalBackdrop`):**
  - **Tamanho fixo** no desktop (`780px` × `445px` no corpo), sem variar ao trocar de modo.
  - **Coluna esquerda:** pesquisa em tempo real + lista de datas bloqueadas (até 5 visíveis + scroll) + **botão de lixeira** em cada item.
  - **Coluna direita:** alterna entre:
    1. **Seletor de bloqueio:** `Período` e `Dias separados por vírgula` (ambos com escolha explícita de **Mês** e **Ano**), ou `Mês inteiro` (grade de 12 checkboxes de meses sem dropdown) + campo **Observação** com chips rápidos.
    2. **Detalhes do bloqueio clicado:** exibe data e observação com botões **Desbloquear** (usa `BossConfirm`) e **Novo** (volta para o seletor).
