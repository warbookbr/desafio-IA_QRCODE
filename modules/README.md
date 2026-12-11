# Módulos

Cada pasta cuida de uma parte do app. A leitura de uma nota passa por elas nesta ordem:

```
qr_sefaz  ->  ai_categorizer  ->  storage  ->  indicadores  ->  api_ui ou agente_cli
(lê a nota)   (classifica)       (grava)      (calcula)        (mostra)
```

| Pasta | O que faz | Por onde começar a ler |
|---|---|---|
| `qr_sefaz/` | Lê o QR Code e busca os itens da nota no site da SEFAZ | `scraper.py` |
| `ai_categorizer/` | Dá a categoria de gasto e o grupo NOVA de cada item e monta os textos do resumo | `classifier.py` |
| `storage/` | Grava e consulta o banco SQLite: notas, itens, classificações e perfil da casa | `repository.py` |
| `indicadores/` | Calcula os números do mês, como gasto, essenciais e ultraprocessados | `calculo.py` |
| `servicos/` | Junta os passos acima para as duas interfaces, como ler uma nota ou montar o resumo do mês | `leitura.py` |
| `api_ui/` | Interface web: as rotas da API e o painel em `static/` | `routes.py` |
| `agente_cli/` | Interface de terminal para um agente de IA, com saída em JSON | `comandos.py` |

Fora das pastas, `configuracao.py` reúne as variáveis do `.env` num objeto validado, usado por todos os módulos.

## Regras de convivência

- As regras de negócio ficam nos cinco primeiros módulos da tabela. `api_ui` e `agente_cli` só chamam `servicos/` e mostram o resultado.
- `api_ui` e `agente_cli` não importam um ao outro.
- `servicos/` não conhece HTTP: ele levanta um erro, e cada interface decide como mostrá-lo.

O que cada módulo pode e não pode fazer está no [`AGENTS.md`](../AGENTS.md). O motivo das decisões está em [`docs/projeto/arquitetura.md`](../docs/projeto/arquitetura.md).
