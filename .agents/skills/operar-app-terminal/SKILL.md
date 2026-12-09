---
name: operar-app-terminal
description: Opera o Monitor de NFC-e pelo terminal com `python -m modules.agente_cli`. Lê uma nota pelo link do QR Code (ou a nota de exemplo, sem internet), revisa os itens que o modelo próprio não classificou com segurança e analisa as compras no chat a partir do resumo do mês. Use quando a pessoa pedir para ler uma nota, revisar categorias ou perguntar sobre os gastos e a escala NOVA.
---

# Operar o app pelo terminal

O app tem um módulo para agentes de terminal: `modules/agente_cli/`. Toda saída é JSON. Erros também saem em JSON (`erro`, `tipo`, `detalhes`), com código de saída diferente de zero: `2` para uso inválido, `1` para o resto.

## Antes de começar

- Rode a partir da raiz do repositório, com o ambiente virtual:
  - Windows: `.\.venv\Scripts\python.exe -m modules.agente_cli <comando>`
  - Linux/macOS: `.venv/bin/python -m modules.agente_cli <comando>`
- O banco é o mesmo do painel (`DATABASE_PATH`, lido também do `.env`). Para testar sem mexer nas notas reais, aponte `DATABASE_PATH` para um arquivo temporário.
- Só o `ler-nota --link` usa a internet, para buscar a nota no site da SEFAZ. O `ler-nota --exemplo` e os outros comandos funcionam offline.
- `revisar` e `classificar` só têm o que fazer depois de uma nota lida no mesmo banco. Sem link real, use `ler-nota --exemplo`.

## Comandos

| Comando | O que faz |
|---|---|
| `ler-nota --link "<link do QR Code>"` | Lê a nota na SEFAZ, classifica os itens e grava, como o painel. Se a nota já foi lida, devolve a gravada (`duplicada: true`). Cada item traz `motivo_revisao` |
| `ler-nota --exemplo` | Lê a nota de exemplo do painel (página da SEFAZ simulada, anonimizada), sem internet, e grava no `DATABASE_PATH`, como uma nota lida. Não use junto com `--link` |
| `revisar` | Lista os itens a revisar, um por descrição, do maior valor para o menor, com `categorias_validas` e `grupos_nova_validos` |
| `classificar --arquivo itens.json` | Grava a sua classificação, com origem `agente`. Sem `--arquivo`, lê o JSON da entrada padrão |
| `resumo --mes AAAA-MM` | Indicadores do mês, os mesmos do painel. Sem `--mes`, o mês atual |

## Fluxo

1. `ler-nota --link "..."` com o link que a pessoa passou. Em erro, mostre a mensagem do campo `erro` como está e pare. Não invente itens nem valores.
2. Se `itens_para_revisao` for maior que zero, rode `revisar`.
3. Classifique os itens listados e grave com `classificar`. Confira na resposta `itens_atualizados` e `restantes_para_revisao`.
4. Para conversar sobre as compras, rode `resumo --mes AAAA-MM` e responda a partir dele.

### Fluxo offline (para testar sem uma nota real)

Aponte `DATABASE_PATH` para um banco de teste, para não misturar a nota de exemplo com as notas reais, e rode o mesmo fluxo começando pela nota de exemplo:

```bash
export DATABASE_PATH=/tmp/teste_agente.db     # PowerShell: $env:DATABASE_PATH = "$env:TEMP\teste_agente.db"
.venv/bin/python -m modules.agente_cli ler-nota --exemplo
.venv/bin/python -m modules.agente_cli revisar
.venv/bin/python -m modules.agente_cli classificar --arquivo itens.json
.venv/bin/python -m modules.agente_cli resumo
```

A nota de exemplo é gravada com a data de hoje, então aparece no `resumo` do mês atual. Lida de novo no mesmo banco, volta com `duplicada: true`. Com o modelo próprio versionado, o `revisar` lista os mesmos dois itens do exemplo real abaixo.

## Critérios para revisar

- Revise só os itens que o `revisar` lista. Os outros já foram classificados com segurança pelo modelo próprio; não os reclassifique por conta própria.
- Motivos: `nao_identificado` (o modelo não teve certeza e não arriscou) e `certeza_baixa` (certeza da categoria abaixo de `limite_certeza_baixa`, o mesmo limite do selo "baixa" do painel).
- Use a `descricao_original` exatamente como o `revisar` mostra. Ela é a chave do cache: a mesma descrição em notas futuras reaproveita a sua classificação.
- Use só os valores de `categorias_validas` e `grupos_nova_validos`, escritos exatamente como aparecem. "Não identificado" é recusado.
- Escala NOVA, em resumo:
  - In natura / Minimamente processado: frutas, verduras, carnes frescas ou congeladas sem tempero, ovos, arroz, feijão, leite, café, erva-mate.
  - Ingrediente culinário processado: óleo, azeite, manteiga, açúcar, sal.
  - Alimento processado: queijos, pães simples, conservas, cerveja.
  - Alimento ultraprocessado: refrigerante, biscoito recheado, salgadinho, salsicha, linguiça, nuggets, pizza congelada, achocolatado.
  - Não aplicável (Não alimento): limpeza, higiene, utilidades. O app marca o item como não alimento por este grupo.
- Se a descrição não deixa claro o que é o produto, deixe o item de fora e diga à pessoa qual ficou sem classificação. Não adivinhe.
- `nome_padronizado` é opcional: um nome legível, sem código do produto. Sem ele, o app monta um a partir da descrição.
- O `classificar` grava tudo ou nada. Se a resposta for um erro, corrija o que `detalhes` aponta e envie de novo.

Formato do arquivo (também aceita a lista pura, sem o objeto `itens`):

```json
{"itens": [
  {"descricao_original": "Doce De Leite Santa Clara Pote 400G",
   "nome_padronizado": "Doce de Leite 400 g",
   "categoria_financeira": "Lanches e Doces",
   "classificacao_nutricional": "Alimento processado"}
]}
```

## Critérios para analisar as compras

- Todo número que você citar vem do JSON do `resumo` (valores em reais, percentuais, médias). Cite como está. Não calcule somas, médias ou percentuais novos, e não estime o que não está lá. Se a pessoa pedir um número que o resumo não traz, diga que ele não está disponível.
- O texto pronto do app fica em `feedback.texto`. Use-o como ponto de partida, não como única resposta.
- Onde olhar: `financeiro.por_categoria` (para onde vai o dinheiro), `financeiro.divisao` (essenciais e dispensáveis), `financeiro.maiores_itens`, `financeiro.tendencia` (comparação com os meses anteriores, pode ser `null`), `nutricional.por_grupo` e `nutricional.percentual_ultraprocessados` com a `faixa_ultraprocessados` (`bom`, `atencao` ou `alto`), `nutricional.ultraprocessados_que_mais_pesam`.
- Se `itens_para_revisao` for maior que zero ou `nutricional.nao_identificado` tiver valor, avise que parte do gasto ainda não foi classificada e ofereça revisar antes.
- Respeite os `limites`: o resumo avalia as compras da casa pelo valor gasto, não o que cada pessoa come, e não substitui um nutricionista.

## Privacidade

- Não peça, não repita e não grave CPF, nome do consumidor ou outros dados pessoais. A análise fala de compras e categorias, não de pessoas.
- A renda e a meta do perfil da casa (quando `perfil_usado` é `true`) ficam na conversa com a pessoa. Não as leve para outros serviços.

## Exemplo real

Saída do `revisar` depois de ler uma nota de teste (fixture anonimizada, banco temporário, modelo próprio versionado):

```json
{
  "total": 2,
  "limite_certeza_baixa": 0.6,
  "categorias_validas": [
    "Alimentação Básica",
    "Carnes e Proteínas",
    "Hortifruti",
    "Laticínios e Padaria",
    "Bebidas",
    "Lanches e Doces",
    "Limpeza e Higiene",
    "Utilidades e Outros"
  ],
  "grupos_nova_validos": [
    "In natura / Minimamente processado",
    "Ingrediente culinário processado",
    "Alimento processado",
    "Alimento ultraprocessado",
    "Não aplicável (Não alimento)"
  ],
  "itens": [
    {
      "descricao_original": "Chopp Senhor Do Malte Pilsen Pet 1 L 107",
      "nome_padronizado": "Chopp Senhor Do Malte Pilsen Pet 1 L 107",
      "categoria_financeira": "Bebidas",
      "classificacao_nutricional": "Alimento ultraprocessado",
      "origem": "modelo_proprio",
      "certeza_categoria": 0.5732,
      "certeza_nova": 0.6546,
      "motivo": "certeza_baixa",
      "ocorrencias": 1,
      "valor_total": 15.65
    },
    {
      "descricao_original": "Doce De Leite Santa Clara Pote 400G",
      "nome_padronizado": "Doce De Leite Santa Clara Pote 400G",
      "categoria_financeira": "Laticínios e Padaria",
      "classificacao_nutricional": "Alimento processado",
      "origem": "modelo_proprio",
      "certeza_categoria": 0.5151,
      "certeza_nova": 0.5098,
      "motivo": "certeza_baixa",
      "ocorrencias": 1,
      "valor_total": 13.8
    }
  ]
}
```

Saída do `classificar` com os dois itens:

```json
{
  "origem": "agente",
  "gravados": [
    {
      "descricao_original": "Chopp Senhor Do Malte Pilsen Pet 1 L 107",
      "categoria_financeira": "Bebidas",
      "classificacao_nutricional": "Alimento processado",
      "itens_atualizados": 1
    },
    {
      "descricao_original": "Doce De Leite Santa Clara Pote 400G",
      "categoria_financeira": "Lanches e Doces",
      "classificacao_nutricional": "Alimento processado",
      "itens_atualizados": 1
    }
  ],
  "itens_atualizados": 2,
  "restantes_para_revisao": 0
}
```

Categoria inválida (nada é gravado, código de saída 1):

```json
{
  "erro": "Classificação recusada: corrija os itens abaixo. Nada foi gravado.",
  "tipo": "entrada_invalida",
  "detalhes": [
    "itens.0.categoria_financeira: 'Doces' não é válido. Use um destes: Alimentação Básica, Carnes e Proteínas, Hortifruti, Laticínios e Padaria, Bebidas, Lanches e Doces, Limpeza e Higiene, Utilidades e Outros"
  ]
}
```

No painel, a nota passa a mostrar "13 pelo modelo próprio, 2 por um agente" na linha de quem classificou, e os dois itens aparecem com "Agente" na coluna Certeza.
