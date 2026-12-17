# Regras do Projeto — THE BOSS Burger Jundiaí

Estas regras valem automaticamente para todos os chats e módulos deste workspace.

## 1. Ambiente e Deploy
- **Nunca** executar `git push` ou deploy na Vercel (`vercel`, `vercel --prod`). O deploy é sempre manual pelo usuário.
- **Nunca** subir servidor ou ocupar a porta `3000`; o usuário já executa `npm run dev` nessa porta.
- Trabalhar **ponta a ponta** (Front + API + Migration no Supabase) no mesmo chat quando a demanda cruzar camadas.

## 2. Segurança e CSP
- **CSP estrita (`vercel.json`)**: zero `<script>` inline, zero handlers inline (`onclick=`, etc.) e zero `innerHTML` dinâmico. Construir DOM apenas com `document.createElement`, `textContent` e `replaceChildren`.
- **Nunca** expor chaves (`SUPABASE_SERVICE_ROLE_KEY`, tokens ou segredos) em arquivos de `site/` ou `dashboard/`. Credenciais ficam apenas em `process.env` / `.env.local` nas funções de `api/`.
- Endpoints públicos em `api/` devem reutilizar `api/_lib/security.js` (CORS, headers de segurança, anti-injection, sanitização, IP/rate limit) em vez de duplicar helpers.
- Nunca confiar apenas na validação do front-end: validar formato, regras de negócio e integridade no backend/RPC.

## 3. Banco de Dados (Supabase)
- Projeto Supabase: `txlvjukmjjfjufwkkrzm` | Schema principal: `thebossburguerjundiai`.
- Documentação de referência: `docs/painel/` (manter apenas contratos essenciais: rotas, tabelas/RPCs, valores válidos de `status` e regras de negócio).
- Fluxo de Cortesia → Reserva:
  - Código de cortesia aceita apenas números (`3` a `16` dígitos).
  - Ao buscar cortesia, `nome` e `telefone` vêm vinculados da tabela `consumacoes` e ficam bloqueados (`readOnly`) no formulário público e garantidos no servidor.
  - Ao confirmar a reserva com cortesia, a RPC `inserir_reserva_theboss` marca `consumacoes.status = 'utilizado'` e o front redireciona para o comprovante oficial `/reserva/:codigo`.

## 4. UI, Navegação e Estrutura de Módulos
- Modais abertos devem bloquear interação e scroll ao fundo (`inert` / lock de scroll).
- Dropdowns públicos (`site/`): `<select>` nativo no desktop (`> 768px`) e sheet estilo iOS no mobile (`<= 768px`) via `site/js/ios-select.js`.
- **Padrão de fatiamento para novos módulos** (ou refatoração de módulos grandes em `dashboard/modulos/<modulo>/`):
  - `<modulo>.html` — estrutura da tela (carregando scripts externos na ordem: service → ui → modal → orquestrador).
  - `<modulo>-service.js` — chamadas de API/Supabase e tratamento de dados.
  - `<modulo>-ui.js` — renderização de tabela, cards, filtros e contadores via DOM API.
  - `<modulo>-modal.js` — abertura, fechamento e ações dos modais do módulo.
  - `<modulo>.js` — orquestração leve e ligação de eventos.
  - `<modulo>.md` (ou contrato em `docs/painel/`) — rotas, tabelas/RPCs, valores válidos de `status` e regras de negócio.

## 5. Verificação Obrigatória
- Antes de concluir qualquer alteração:
  1. Rodar `node --check` em todos os arquivos `.js` modificados.
  2. Verificar resposta HTTP `200` nas rotas afetadas em `http://localhost:3000`.
