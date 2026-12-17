# 05 — Reservas (`/dashboard/reservas` + Página Pública `/reservas`)

## 1. Módulo Administrativo (`/dashboard/reservas`)
Implementado em [dashboard/modulos/reservas/reservas.html](../../dashboard/modulos/reservas/reservas.html) e [dashboard/modulos/reservas/reservas.js](../../dashboard/modulos/reservas/reservas.js), reutilizando [dashboard/css/painel.css](../../dashboard/css/painel.css) e [dashboard/js/confirm-modal.js](../../dashboard/js/confirm-modal.js).

### Barra Superior (`.toolbar-card`)
- **Abas de filtro por status (`.filter-tabs`):** `Todos`, `Pendente`, `Confirmado`, `Cancelado` e `Finalizado`, cada uma exibindo o contador dinâmico de registros.
- **Campo de pesquisa fixo:** `#reservaSearchInput` filtrando em tempo real por código, nome do cliente, telefone/contato, data ou tipo de reserva.
- **Ação principal:** `+ Cadastrar Reserva` abre o modal de criação.

### Tabela com Paginação Fixa (`.data-table-card`)
- **Paginação fixa de 20 linhas (`PAGE_SIZE = 20`).**
- **Colunas:** `#`, `Código`, `Data/Hora`, `Cliente`, `Qtd`, `Contato` (número formatado + link direto `wa.me/55...`), `Tipo`, `Status` (seletor inline `.status-select.is-table-pill`), `Obs` (abre modal de leitura/edição da observação) e `Ações` (Editar e Excluir com confirmação via `window.BossConfirm.ask`).
- **Detalhe na coluna Cliente:** quando `tipo === 'Aniversário'`, exibe logo abaixo do nome um texto pequeno (`.client-sub-meta`, `10.5px`) com `Sexo • Perfil` (ex.: `Feminino • Adulto` ou `Masculino • Infantil`) **sem aumentar a altura da linha**.

### Modal Nova / Editar Reserva (`#reservaModalBackdrop`)
- **Linha 1:** `Nome do cliente`, `Contato` (máscara `(00) 00000-0000`), `Tipo de reserva` (`Aniversário`, `Evento Privado`, `Confraternização`).
- **Campos condicionais (quando `Aniversário`):** `Sexo` (`Feminino` | `Masculino`) e `Perfil` (`Adulto` | `Infantil`).
- **Linha 2:** `Data`, `Hora`, `Pessoas` (`1` a `200`), `Status`.
- **Linha 3:** `Observação` (`textarea` opcional).

### Sincronização com Banco de Dados (`thebossburguerjundiai.reservas`)
- **Fonte fiel:** tabela `thebossburguerjundiai.reservas` no Supabase (zero dados mockados em `reservas.js`).
- **Endpoint:** `/api/painel/reservas` (`api/painel/reservas.js`), com operações `GET` (listagem ordenada por `data_reserva DESC, horario DESC`), `POST` (cadastro), `PATCH` (edição completa ou atualização inline de `status`) e `DELETE` (exclusão).

---

## 2. Página Pública de Solicitação de Reservas (`/reservas`)
Implementada na branch `main` (e sincronizada na `dashboard`):
- **Arquivos:** `site/reservas.html`, `site/js/reservas-public.js` e `api/reservas.js`.
- **Banco de Dados:** grava diretamente em `thebossburguerjundiai.reservas` via RPC `public.inserir_reserva_theboss` e consulta cortesias via `public.consultar_cortesia_reserva_theboss`.
- **Tipos permitidos no site:** `Aniversário`, `Evento Privado`, `Confraternização` e `Cortesia`.
- **Regra de Cortesia:** ao selecionar `Cortesia`, oculta os demais campos e solicita o código da cortesia; ao buscar na tabela `thebossburguerjundiai.consumacoes`, preenche `nome` e `telefone` e libera `data`, `horario`, `pessoas` e `observacoes`.
- **Regra de Aniversário:** ao selecionar `Aniversário`, solicita obrigatoriamente **Sexo** (`Masculino` / `Feminino`) e **Perfil** (`Adulto` / `Infantil`).
- **Horários:** alinhados ao funcionamento da casa (**Terça a Domingo, das 18h às 22h30**; bloqueia segunda-feira e datas passadas).
- **Segurança:** CORS fechado, `Content-Type: application/json`, *honeypot* (`website_url`), bloqueio anti-XSS/SQL/CSV injection e rate limit (5 envios / 10 min por IP).

---

## 3. Página Independente de Confirmação (`/reserva/:codigo`)
- **Arquivos:** `site/reserva-confirmacao.html`, `site/css/reserva-confirmacao.css`, `site/js/reserva-confirmacao.js` e `api/reserva-confirmacao.js`.
- **Fluxo:** exibe resumo não sensível da reserva (primeiro nome, código, data, horário, pessoas, tipo e tolerância de 10 min) com botões **Confirmar reserva** e **Cancelar reserva**.
- **Dupla confirmação:** ao clicar em qualquer botão, abre modal (*"Você escolheu a opção 'Confirmar'/'Cancelar', confirma?"*) antes de gravar no Supabase.
- **Uso único (rastreio):** atualiza `status`, `confirmacao_respondida_em` e `confirmacao_ip` apenas quando `status = 'pendente'` e `confirmacao_respondida_em IS NULL`. Acessos posteriores exibem apenas o status final travado.
