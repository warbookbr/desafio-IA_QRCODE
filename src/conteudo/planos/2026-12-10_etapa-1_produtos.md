# Plano: Conteúdo, etapa 1: produtos

**Status:** Em andamento
**Frente:** Conteúdo · **Etapa:** 1

## Objetivo

Criar a lista de produtos que os minijogos usam (compras em cartões, corrida do carrinho, corredor da feira e jogo da memória): nome genérico, sem marca, com categoria de gasto e grupo NOVA tirados do conjunto de avaliação do Monitor de NFC-e (`tests/fixtures/avaliacao_itens_reais.csv` na branch `main`). Junto vem o gate de conteúdo, que barra marca, dado pessoal e produto fora do formato. Preço fica para a etapa 2.

## Critérios de aceite

1. **Formato validado.** Dado o arquivo de produtos, quando a validação roda, então cada produto tem exatamente `id`, `nome`, `categoria`, `grupoNova` e `unidade`, nos valores permitidos, e um produto com campo faltando, campo desconhecido, tipo errado ou valor fora da lista é recusado com uma mensagem em português que diz o produto e o campo.
2. **Id estável e único.** Dado o arquivo de produtos, quando a validação roda, então `id` e `nome` não se repetem (sem diferença de maiúscula ou acento) e o `id` segue o formato `minusculas_com_sublinhado`; os ids da primeira versão ficam gravados no teste, para que um id mudado ou apagado derrube o gate.
3. **Sem marca.** Dado um texto do conteúdo que contém uma marca da lista barrada (as marcas do conjunto de avaliação e as comuns de mercado), com ou sem acento, em maiúscula ou minúscula, quando o gate roda, então ele falha dizendo o produto e a marca; uma palavra comum que só contém o nome da marca por dentro (como "óleo" e a marca "Olé") não é barrada.
4. **Sem dado pessoal.** Dado um texto do conteúdo com CPF, CNPJ, e-mail, telefone ou número longo, quando o gate roda, então ele falha dizendo o produto e o tipo de dado; o nome do produto só aceita letras, espaço e hífen, o que já barra código de barras, tamanho de embalagem e documento.
5. **Coerência da categoria.** Dado um produto, quando a validação roda, então o grupo "não alimento" só aparece nas categorias de limpeza e higiene e de utilidades, e essas categorias só têm o grupo "não alimento".
6. **Cobertura para os minijogos.** Dado o arquivo de produtos, quando o teste de cobertura roda, então ele tem de 40 a 80 produtos, pelo menos 15 in natura, 5 ingredientes culinários, 5 processados e 15 ultraprocessados, todas as categorias de alimento do Monitor e pelo menos 5 produtos de limpeza e higiene.
7. **Conteúdo real passa no gate.** Dado o `dados/produtos.json` desta etapa, quando `npm run gates:rapido` roda, então a validação, a busca de marcas e a busca de dado pessoal passam sem nenhum problema.

## Como fazer

1. Teste primeiro: `testes/produtos.test.js` com casos inválidos feitos à mão (um por critério) e a conferência do arquivo real; ele falha porque nem a validação nem o arquivo existem.
2. `regras/produtos.js`: validação própria, sem biblioteca, no mesmo estilo de `src/nucleo/contrato/validacao.js` (devolve `{ ok: true, valor }` ou `{ ok: false, erros }`, uma mensagem por problema). Listas de categorias, grupos NOVA e unidades, com o rótulo usado no Monitor.
3. `regras/marcas_barradas.js`: a lista de marcas (as que aparecem nas descrições do CSV de origem, os emitentes das notas de exemplo e as comuns de mercado) e a busca por palavra inteira, sem acento e sem diferença de maiúscula.
4. `regras/dados_pessoais.js`: busca de CPF, CNPJ, e-mail, telefone e número longo.
5. `dados/produtos.json`: de 40 a 80 produtos escolhidos no CSV, preferindo itens sem rótulo incerto, com o nome reescrito à mão (sem marca, tamanho, sabor de linha comercial nem código). A categoria e o grupo NOVA são os do CSV.
6. Atualizar o `README.md` do módulo (seção "Arquivos") e o `ROADMAP.md`.

### Formato do JSON

```json
{
  "versao": 1,
  "fonte": "Conjunto de avaliação do Monitor de NFC-e (branch main), com nome genérico revisado à mão",
  "produtos": [
    { "id": "banana", "nome": "Banana", "categoria": "hortifruti", "grupoNova": "in_natura", "unidade": "kg" }
  ]
}
```

| Campo | Valores |
|---|---|
| `id` | Texto `minusculas_com_sublinhado`, estável: outras etapas e os minijogos se referem ao produto por ele |
| `nome` | Nome genérico para a tela, de 2 a 40 caracteres, só letras, espaço e hífen |
| `categoria` | `alimentacao_basica`, `carnes_proteinas`, `hortifruti`, `laticinios_padaria`, `bebidas`, `lanches_doces`, `limpeza_higiene`, `utilidades_outros` (as categorias de gasto do Monitor) |
| `grupoNova` | `in_natura`, `ingrediente_culinario`, `processado`, `ultraprocessado`, `nao_alimento` |
| `unidade` | Como o produto é vendido: `kg`, `unidade`, `duzia`, `pacote`, `bandeja`, `caixa`, `lata`, `pote`, `garrafa`, `litro` |

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.
