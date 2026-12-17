# 03 — Mapeamento do Banco de Dados (Supabase)

- **Projeto Supabase:** `txlvjukmjjfjufwkkrzm`
- **Schema:** `thebossburguerjundiai`

---

## 1. Tabelas Já Existentes e Ativas no Banco

### `thebossburguerjundiai.curriculos` (RLS: Habilitado)
- Alimentada por `POST /api/curriculos` via RPC `public.inserir_curriculo_theboss`.
- Campos atualmente recebidos pela API: `nome`, `telefone`, `sexo`, `faixa_etaria`, `cidade`, `bairro`, `cargo`, `mensagem`, `arquivo_url` (`curriculos/...`).

### `thebossburguerjundiai.feedbacks` e `thebossburguerjundiai.feedbacks_historico` (RLS: Habilitado ✅ — Sincronizado com `/dashboard/feedback`)
- Alimentada por `POST /api/feedback` via RPC `public.inserir_feedback_theboss`.
- Sincronizada com o painel via `/api/painel/feedbacks` (`GET` com `LIMIT 20` + RPC `painel_contadores_feedbacks` + `?resource=historico`, `POST action=log_historico`, `PATCH` de status).
- Campos em `feedbacks`: `nome`, `contato`, `tipo`, `descricao`, `estrelas`, `sentimento`, `codigo`, `status` (`pendente` | `resolvido`).
- Campos em `feedbacks_historico`: `id`, `feedback_id`, `codigo_feedback`, `acao`, `cliente`, `telefone`, `detalhe`, `criado_em`.

### `thebossburguerjundiai.reservas` (RLS: Habilitado ✅ — Sincronizado com `/dashboard/reservas`)
- **Fonte fiel do módulo Reservas:**
  - **Site público (`/reservas`):** alimentada por `POST /api/reservas` via RPC `public.inserir_reserva_theboss` (`SECURITY DEFINER`, `SET search_path = ''`, rate limit de 5 envios por 10 min/IP).
  - **Painel (`/dashboard/reservas`):** sincronizado em tempo real com `GET`, `POST`, `PATCH` e `DELETE` em `/api/painel/reservas` (`api/painel/reservas.js`).
  - **Segurança / RLS:** como a tabela possui RLS habilitado sem políticas públicas para `anon`, o endpoint administrativo `/api/painel/reservas` requer `SUPABASE_SERVICE_ROLE_KEY` configurado nas variáveis de ambiente do servidor (Vercel / `.env.local`).
- **Colunas reais criadas:**
  - `id` (`uuid`, PK, `DEFAULT gen_random_uuid()`)
  - `codigo` (`text`, NOT NULL — protocolo de 4 dígitos)
  - `nome` (`text`, NOT NULL)
  - `telefone` (`text`, NOT NULL)
  - `tipo` (`text`, NOT NULL — `CHECK IN ('Aniversário', 'Evento Privado', 'Confraternização', 'Cortesia')`)
  - `codigo_cortesia` (`text`, nullable — código validado na tabela `consumacoes`)
  - `sexo_aniversariante` (`text`, nullable — `CHECK IN ('Masculino', 'Feminino')`)
  - `perfil_aniversariante` (`text`, nullable — `CHECK IN ('Adulto', 'Infantil')`)
  - `data_reserva` (`date`, NOT NULL — indexada em `idx_reservas_data_status`)
  - `horario` (`text`, NOT NULL)
  - `qtd_pessoas` (`integer`, NOT NULL — `1..200`)
  - `observacoes` (`text`, NOT NULL, `DEFAULT ''`)
  - `status` (`text`, NOT NULL, `DEFAULT 'pendente'` — `CHECK IN ('pendente', 'confirmado', 'finalizado', 'cancelado')`)
  - `ip_origem` (`text`, nullable)
  - `confirmacao_respondida_em` (`timestamptz`, nullable — data/hora em que o cliente respondeu pelo link `/reserva/:codigo`)
  - `confirmacao_ip` (`text`, nullable — IP registrado na confirmação/cancelamento pelo link)
  - `criado_em` (`timestamptz`, NOT NULL, `DEFAULT now()`)
  - `atualizado_em` (`timestamptz`, NOT NULL, `DEFAULT now()`)

### `thebossburguerjundiai.consumacoes` e `thebossburguerjundiai.consumacoes_historico` (RLS: Habilitado ✅ — Sincronizado com `/dashboard/consumacoes` e `/consumacao/:codigo`)
- **Fonte fiel do módulo Consumações e Enviar Mimo:**
  - **Painel (`/dashboard/consumacoes` e modal Enviar Mimo em `/dashboard/feedback`):** sincronizado com `GET`, `POST`, `PATCH` e `DELETE` em `/api/painel/consumacoes` (`LIMIT 20` + RPC `painel_contadores_consumacoes` + `?resource=historico`).
  - **Página pública (`/consumacao/:codigo`):** leitura via `/api/consumacao-publica`.
- **Colunas reais em `consumacoes`:** `id`, `codigo` (4 dígitos), `nome`, `contato`, `tipo` (`Cortesia` | `Sorteio` | `Voucher`), `evento`, `status` (`pendente` | `utilizado` [exibido como *Consumido*] | `expirado`), `validade`, `descricao`, `feedback_id`, `recorrencia` (`jsonb`), `usos_consumidos` (`jsonb`), `criado_em`, `atualizado_em`.
- **Colunas reais em `consumacoes_historico`:** `id`, `consumacao_id`, `consumacao_codigo`, `consumacao_nome`, `tipo`, `evento`, `destinatario`, `telefone`, `enviado_em`.

### `thebossburguerjundiai.rate_limits` (RLS: Habilitado)
- Tabela auxiliar de controle de taxa de requisições por IP.

---

## 2. Próximas Tabelas Previstas (Etapa Back-end do Painel)
- **`dias_bloqueados`**: `id`, `data_bloqueada` (`date UNIQUE`), `motivo` (`text`), `criado_em`.
- **`promocoes` / `marketing`**: título, descrição, mídia, período, ativo.
- **`cupons`**: código, regra/desconto, validade, limite de uso, ativo.
- **`cardapio_itens`**: categoria, nome, descrição, preço, ordem, disponibilidade.
- **`painel_usuarios` / Supabase Auth**: controle de acesso por e-mail/senha (`/admin`).
