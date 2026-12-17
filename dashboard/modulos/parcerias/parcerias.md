# Módulo Parcerias — `/dashboard/parcerias`

## Contrato
- **Rota front-end:** `/dashboard/parcerias` → `dashboard/modulos/parcerias/parcerias.html`
- **API admin:** `/api/painel/parcerias` (roteada por `api/painel.js` → `api/_lib/painel/parcerias.js`)
- **API pública (captação):** `POST /api/parcerias` → RPC `inserir_parceria_theboss`
- **Tabela Supabase:** `thebossburguerjundiai.parcerias`

## Status válidos
- `Pendente` (padrão)
- `Apto`
- `Dispensado`

## Padrão de Tabela (Referência: `feedbacks`)
- Toda tabela do painel deve seguir o mesmo padrão estrutural e visual de `dashboard/modulos/feedback/feedback.html`:
  - Container: `section.surface-card.data-table-card` → `div.data-table-wrap` → `table.data-table`
  - Paginação fixa de **20 linhas por página** (preenchendo linhas vazias com `tr.is-empty-row`)
  - Rodapé: `div.table-pagination` com `#paginationInfo` e `#paginationControls`
  - Colunas sem quebra de linha vertical, mantendo altura uniforme das linhas.
- `Influencers`
- `Música`
- `Serviço`
- `Produto`
- `Outros`
