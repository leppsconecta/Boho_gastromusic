# Módulo Arquivos (`/dashboard/arquivos`)

Gerenciador de documentos internos e materiais da empresa, organizado por categorias dinâmicas, pastas e subpastas.

## Rotas
- Página do painel: `/dashboard/arquivos` → `dashboard/modulos/arquivos/arquivos.html`
- API do painel: `/api/painel/arquivos` → `api/_lib/painel/arquivos.js` (via `api/painel.js`)

## Banco de Dados & Storage (Supabase — `txlvjukmjjfjufwkkrzm`)
- Schema: `thebossburguerjundiai`
- Storage Bucket: `thebossburger` | Pasta: `arquivos/<categoria>/<pasta_id>/`
- Tabelas:
  - `thebossburguerjundiai.arquivos_categorias` (`id`, `slug`, `nome`, `cor`, `ordem`, `created_at`, `updated_at`) — padrão inicial: `empresa` (`Docs Empresa`, `#86EFAC`) e `marketing` (`Docs Marketing`, `#FFF2B4`); novas categorias usam `#FBBF24` (âmbar) por padrão ou cor escolhida pelo usuário.
  - `thebossburguerjundiai.arquivos_pastas` (`id`, `categoria`, `categoria_id` FK `ON DELETE CASCADE`, `parent_id` FK `ON DELETE CASCADE`, `nome`, `created_at`, `updated_at`).
  - `thebossburguerjundiai.arquivos_itens` (`id`, `categoria`, `categoria_id` FK `ON DELETE CASCADE`, `pasta_id` FK `ON DELETE CASCADE`, `nome`, `nome_original`, `mime_type`, `tamanho_bytes`, `storage_path`, `url`, `created_at`, `updated_at`).

## Operações da API (`/api/painel/arquivos`)
- `GET`: retorna `categories`, `allFolders`, `fileCounts` (contagem por `pasta_id`), `folders`, `files` e `breadcrumb` da pasta aberta.
- `POST`:
  - `action: 'create_category'`: cria categoria (`nome`, `cor` hex).
  - `action: 'create_folder'`: cria pasta ou subpasta vinculada à categoria.
  - `action: 'upload_file'`: exige `pasta_id` (proibido envio na raiz), valida MIME/extensão e tamanho (`<= 3,3 MB`), envia ao Storage e registra em `arquivos_itens`.
  - `action: 'download_zip'`: compacta até 40 arquivos selecionados em `arquivos-theboss.zip` via `node:zlib`.
- `PATCH`: renomeia/atualiza `category` (`nome`, `cor`), `folder` (`nome`) ou `file` (`nome`).
- `DELETE`: exclui `category`, `folder` (recursivo) ou `file`/`files`, removendo os objetos no Storage e os registros no banco.

## Regras de Interface e Segurança
- Todas as categorias iniciam recolhidas; apenas 1 categoria e 1 pasta principal ficam expandidas por vez (acordeão com autofoco ao topo da sidebar).
- Ícones das pastas em âmbar (`#FBBF24`) por padrão e exibição da contagem real de arquivos em cada pasta/subpasta.
- Vitrine de arquivos à direita com grid de até 6 colunas, card **Enviar arquivo** sempre na primeira posição, prévia em modal `4x4` com botão de download, dois cliques no nome para renomear com `Enter`, barra de progresso no envio e spinner ao preparar `.zip`.
- Acesso protegido por `requireAdminSession`, validação de `Origin`, UUID, path traversal (`arquivos/`), sanitização de texto e CSP estrita (sem `innerHTML` dinâmico).
