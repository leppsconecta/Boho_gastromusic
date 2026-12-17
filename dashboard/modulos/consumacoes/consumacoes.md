# 06 — Consumação, Enviar Mimo (`/dashboard/feedback`) e Voucher Público (`/consumacao/:codigo`)

## 1. Modal "Enviar Mimo" em `/dashboard/feedback`
O modal `#bonusModalBackdrop` possui **duas abas** no cabeçalho (`.modal-tabs`):
1. **Cupons:** fluxo rápido para escolher um cupom cadastrado, ajustar o WhatsApp do cliente e disparar a mensagem pronta.
2. **Consumação:** permite criar uma cortesia/voucher diretamente vinculada ao cliente do feedback (pré-preenchendo **Beneficiário** e **@/Contato**).
   - Ao salvar (`POST /api/painel/consumacoes`), a consumação é gravada em `thebossburguerjundiai.consumacoes` com `status = 'pendente'` e `codigo` único de 4 dígitos.
   - Sem fechar o modal, o resultado é **renderizado imediatamente** na tela com o código `#{{codigo}}`, o link público `dominio/consumacao/{{codigo}}`, botões **Copiar link**, **Abrir página** e **Enviar no WhatsApp**.

---

## 2. Banco de Dados (`thebossburguerjundiai.consumacoes`)
- **Colunas:** `id` (`uuid`), `codigo` (`text UNIQUE`), `nome`, `contato`, `tipo` (`Cortesia` | `Sorteio` | `Voucher`), `evento`, `status` (`pendente` | `utilizado` | `expirado`), `validade` (`date`), `descricao`, `feedback_id` (`uuid nullable`), `recorrencia` (`jsonb nullable`), `usos_consumidos` (`jsonb NOT NULL DEFAULT '[]'`), `regra_beneficio` (`jsonb nullable` — `{ modalidade: 'livre' | 'valor' | 'produtos', valor_total?: number, itens?: Array<{ id, nome, qtd }> }`), `criado_em`, `atualizado_em`.
- **Segurança:** RLS habilitado sem exposição pública para `anon`; leitura/escrita administrativa via `/api/painel/consumacoes` (`SUPABASE_SERVICE_ROLE_KEY`).
- **Índices & Performance:**
  - `idx_consumacoes_order_default (criado_em DESC)`
  - `idx_consumacoes_status_order (status, criado_em DESC)`
  - RPC leve `public.painel_contadores_consumacoes()` para contadores das abas com `LIMIT 20`.

---

## 3. Página Pública da Cortesia (`dominio/consumacao/:codigo`)
- **Arquivos:** `site/consumacao.html`, `site/css/consumacao-publica.css`, `site/js/consumacao-publica.js` e `api/consumacao-publica.js`.
- **Experiência do Cliente:** mensagem alto astral parabenizando o cliente por ter ganhado uma cortesia da casa, exibindo código, benefício/descrição, validade, status (`Disponível para uso`, `Já utilizada` ou `Expirada`) e orientação para apresentar na recepção da THE BOSS Burger.
- **Impressão A4:** duplicada da estrutura de comprovante A4 de `/reserva/:codigo` (`#pdfPreviewPanel` + `.print-receipt`), adaptada para **Vale Cortesia / Consumação**, com botão **Imprimir** (`window.print()`).
- **Segurança:** `api/consumacao-publica.js` expõe apenas `primeiroNome`, `codigo`, `tipo`, `evento`, `validade`, `status` e `descricao` (nunca telefone completo ou `feedback_id`).
