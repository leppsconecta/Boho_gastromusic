# Padrão Oficial de Formulários Públicos (`site/`)

Todos os formulários públicos do site (como `/feedback`, `/reservas`, `/contato` e modais de avaliação no `/menu`) devem seguir o padrão visual **branco e limpo**:

## Cores e Superfície
- **Container / Card do formulário:** fundo branco (`#FFFFFF`), borda sutil (`1px solid #E2E8DF`), `border-radius: 16px`, sombra leve (`0 12px 32px rgba(0, 0, 0, 0.14)`).
- **Título e labels:** verde escuro institucional (`#122B0C`), `font-weight: 700`, `font-size: 13px`.
- **Subtítulo / texto auxiliar:** cinza esverdeado (`#52634E`).
- **Inputs, Selects e Textareas:**
  - Fundo `#FFFFFF` (ou `#FAFBF9` em repouso)
  - Borda `1px solid #D5DDD2`, `border-radius: 10px`
  - Texto `#122B0C`, placeholder `#8A9986`
  - Foco: `border-color: #183811` (ou `#C89D3C`)
- **Estrelas de avaliação:** dourado `#D4A843` quando ativas, cinza `#D5DDD2` quando inativas.
- **Botão principal de envio:** verde escuro institucional (`#122B0C`) ou dourado (`#E5CD82` com texto `#0B1C07`), `border-radius: 10px`, `font-weight: 700`.
- **Botão fechar (`X`) em modais claros:** ícone escuro (`#122B0C`) sobre fundo `#F1F5F0`.

## Comportamento Pós-Envio
- **Sempre exibir o modal/tela padrão de sucesso** após o envio do formulário, ocultando os campos do formulário e apresentando confirmação clara + botão de retorno/fechamento.
