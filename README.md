# Monitor Inteligente de NFC-e

Leia o QR Code da nota fiscal do mercado e veja para onde vai o seu dinheiro e como está a qualidade das suas compras.

![Resumo do mês no painel, com dados de exemplo](docs/imagens/painel_resumo.png)

Feito com Python 3.11, FastAPI, Pydantic, SQLite e scikit-learn. A interface usa HTML, CSS e JavaScript sem framework, com Chart.js.

**Estados:** a leitura foi verificada com notas reais do RS e de GO. Nos outros estados, o app pode não conseguir ler a nota; nesse caso, mostra um erro claro e não inventa dados ([pesquisa sobre os estados](docs/pesquisa/003_2026-12-09_leiautes_nfce_estados.md)).

**Para quem avalia:** os gates, os planos (`docs/plans/`) e o `INDEX.md` servem a quem mantém o projeto, pessoas e agentes de IA, e podem ser ignorados na avaliação.

## O que o app faz

```
QR Code  ->  site da SEFAZ  ->  classificação dos itens  ->  indicadores  ->  painel
```

1. **Lê a nota:** pelo link do QR Code, por uma foto dele ou pela câmera.
2. **Busca os itens** no site da SEFAZ (verificado no RS e em GO; veja **Estados** acima). Nota cancelada ou denegada na SEFAZ (documento sem valor fiscal) é recusada com aviso e não entra nos gastos.
3. **Classifica cada item** por categoria de gasto e pelo grau de processamento, com um modelo próprio que roda no seu computador.
4. **Calcula os indicadores** do mês em Python: gasto, essenciais, ultraprocessados e frutas e verduras.
5. **Mostra o resumo** com um texto curto e gráficos.

Não precisa de conta, de chave de API nem de internet para classificar.

O grau de processamento segue a **classificação NOVA**, criada por pesquisadores da USP e usada no Guia Alimentar para a População Brasileira, do Ministério da Saúde:

| Grupo | Exemplos |
|---|---|
| In natura ou minimamente processados | arroz, frutas, carne fresca |
| Ingredientes culinários | óleo, açúcar, sal |
| Processados | queijo, pão francês, conservas |
| Ultraprocessados | refrigerante, biscoito recheado, salsicha |

## Como rodar

Você precisa do Python 3.11 ou mais novo. Os comandos são para o PowerShell do Windows; no Linux ou no macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`.

1. Instale as dependências:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
2. Suba o app:
   ```powershell
   .\.venv\Scripts\python.exe main.py
   ```
3. Abra `http://localhost:8000` no navegador.

Para conhecer o app sem ler uma nota de verdade, use **Ver com dados de exemplo**. Nesse modo, **Ler uma nota de exemplo** (área Notas) faz a leitura completa sem internet, com uma página da SEFAZ simulada. Os dados de exemplo ficam num banco separado e nunca se misturam com as suas notas. Esse banco é recriado a cada vez que você entra nos dados de exemplo (e ao recarregar a página nesse modo), então a nota de exemplo lida não fica guardada, e o modo vale só na aba do navegador em que foi ligado.

## Como usar

O painel tem três áreas, no menu do topo.

**Resumo:** o texto do mês, que diz o que mudou em relação aos meses anteriores, e quatro números (gasto, essenciais, ultraprocessados e frutas e verduras). Abaixo, quatro seções:

- **Para onde vai o dinheiro:** gasto por categoria.
- **Processamento dos alimentos:** divisão pela classificação NOVA e os ultraprocessados que mais pesaram.
- **Gasto por mês:** comparação com os meses anteriores.
- **Maiores gastos do mês:** os 5 itens de maior valor.

**Notas:** leia uma nota pelo botão **Ler nota**, colando o link do QR Code, enviando uma foto ou usando a câmera. A nota lida mostra:

- os destaques da compra e uma frase que a interpreta;
- quem classificou os itens (modelo próprio, regras, um agente de terminal ou cache);
- a tabela dos itens com a categoria, o grupo NOVA e a certeza do modelo. "Não identificado" quer dizer que o modelo não teve certeza.

**Perfil da casa (opcional):** com a renda, quem mora na casa e uma meta de gasto, aparecem o gasto por pessoa, quanto da meta já foi usado e quanto da renda vai para o mercado.

## Privacidade

- As notas e o perfil da casa ficam só no banco local, no seu computador: o arquivo `data/app.db`, na pasta do app (os dados de exemplo ficam em `data/exemplo.db`). Para usar outro arquivo, defina `DATABASE_PATH`.
- O app guarda os itens e os valores da nota, não o seu CPF.
- Com uma IA externa configurada (opcional, qualquer serviço compatível com a OpenAI, como o Gemini), ela só reescreve o texto do resumo do mês salvo, a partir de números já calculados. São enviados só esse texto e os indicadores em percentuais; a renda em reais e os itens das notas nunca são enviados. A simulação do perfil e os dados de exemplo usam sempre o texto do próprio app.

## O que o resumo leva em conta

- **Ultraprocessados:** bom até 20% do valor gasto em alimentos, atenção até 40% e alto acima disso. A faixa é uma escolha do projeto, baseada no Guia Alimentar para a População Brasileira.
- **Parte da renda:** a comparação usa a Pesquisa de Orçamentos Familiares (POF 2017-2018) do IBGE.
- O resumo avalia a qualidade das compras da casa pelo valor gasto, não o que cada pessoa come. É uma orientação geral e não substitui um nutricionista.

Fontes e números de referência: [`docs/pesquisa/002_referencias_feedback.md`](docs/pesquisa/002_referencias_feedback.md).

## A IA que classifica os itens

Os itens são classificados por um modelo pequeno, treinado neste projeto, que já vem pronto. Ele foi medido em centenas de itens reais de notas que nunca viu no treino. Quando não tem certeza, o item aparece como "Não identificado", em vez de um palpite. Somas e percentuais são calculados em Python; a IA só redige o texto a partir deles.

A IA externa (opcional) hoje só redige o texto do resumo; ela não classifica itens. Para usá-la também nos itens que ficam como "Não identificado", veja [Como usar a IA externa também nos itens incertos](docs/MODELO_IA.md#como-usar-a-ia-externa-também-nos-itens-incertos).

Como o modelo foi criado, quanto acerta e como melhorar: [`docs/MODELO_IA.md`](docs/MODELO_IA.md).

## Usar com um agente de terminal

Um agente de IA de terminal (por exemplo, Claude Code ou Antigravity) pode operar o app pela linha de comando. Ele lê a nota, revisa só os itens que o modelo deixou como "Não identificado" ou com certeza baixa e conversa com você sobre as compras a partir dos números do resumo.

Antes dos comandos, aponte `DATABASE_PATH` para um banco de teste, para não misturar os testes com as suas notas. No PowerShell:

```powershell
$env:DATABASE_PATH = "$env:TEMP\teste_agente.db"
```

No Linux ou no macOS:

```bash
export DATABASE_PATH=/tmp/teste_agente.db
```

O `revisar` e o `classificar` só têm o que fazer depois de uma nota lida no mesmo banco. Para testar sem internet, comece pela nota de exemplo, a mesma do painel:

```powershell
.\.venv\Scripts\python.exe -m modules.agente_cli ler-nota --exemplo
.\.venv\Scripts\python.exe -m modules.agente_cli revisar
.\.venv\Scripts\python.exe -m modules.agente_cli classificar --arquivo itens.json
.\.venv\Scripts\python.exe -m modules.agente_cli resumo
```

Com uma nota real, troque `--exemplo` por `--link "link do QR Code"`. O `resumo` aceita `--mes 2026-12`; sem ele, usa o mês atual.

O `itens.json` é uma lista com os itens que o `revisar` mostrou. Use a `descricao_original` exatamente como ele mostra e uma categoria e um grupo NOVA das listas `categorias_validas` e `grupos_nova_validos` que ele devolve:

```json
[
  {
    "descricao_original": "Doce De Leite Santa Clara Pote 400G",
    "categoria_financeira": "Lanches e Doces",
    "classificacao_nutricional": "Alimento processado"
  }
]
```

A saída é sempre JSON. A classificação do agente aparece no painel como "Agente" e vale para as próximas notas com o mesmo item. Peça ao agente para seguir a skill [`.agents/skills/operar-app-terminal/SKILL.md`](.agents/skills/operar-app-terminal/SKILL.md).

## Configuração opcional

Copie `.env.example` para `.env` se quiser mudar algo.

| Variável | Para que serve |
|---|---|
| `IA_BASE_URL` | Endereço de um serviço de IA compatível com a OpenAI (ex.: Gemini ou OpenAI; exemplos no `.env.example`) |
| `IA_API_KEY` | Chave desse serviço |
| `IA_MODELO` | Modelo que reescreve o texto do resumo (ex.: `gemini-2.5-flash`) |
| `DATABASE_PATH` | Onde fica o banco |
| `APP_PORT` | Porta do app |
| `APP_HOST` | Endereço em que o app escuta. Padrão `127.0.0.1`: só o seu computador abre o painel. O app não tem login; com `0.0.0.0`, quem estiver na mesma rede vê suas notas e sua renda |

A IA externa só é usada com as três `IA_*` preenchidas; sem alguma delas, ou se a chamada falhar, o resumo usa o texto do próprio app. As demais estão descritas no próprio `.env.example`.

## Para quem vai desenvolver

Comece pelo [`AGENTS.md`](AGENTS.md): ele tem os comandos, as regras do projeto e os testes. Para gerar o `.zip` de entrega (só o que está commitado), rode `scripts/empacotar.py`.

| Documento | O que tem |
|---|---|
| [`INDEX.md`](INDEX.md) | Mapa dos arquivos |
| [`modules/README.md`](modules/README.md) | O que cada módulo faz |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Fases do projeto e em que estado estão |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Como o app é montado e por quê |
| [`docs/BASE_CONTRACT.md`](docs/BASE_CONTRACT.md) | Requisitos e os testes de cada um |
| [`docs/plans/`](docs/plans/README.md) | Plano de cada fase |
| [`docs/USO_DA_IA.md`](docs/USO_DA_IA.md) | Como a IA foi usada na criação do projeto |
| [`docs/pesquisa/`](docs/pesquisa/README.md) | Pesquisas que embasaram as decisões |

## Licenças de terceiros

<details>
<summary>Dados, bibliotecas e fontes usados no projeto</summary>

- Os dados de produtos usados no treino vêm do [Open Food Facts](https://world.openfoodfacts.org), sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). O modelo e os exemplos gerados a partir deles seguem a mesma licença.
- O painel inclui o Chart.js (MIT) e o html5-qrcode (Apache 2.0), com as licenças em `modules/api_ui/static/vendor/`.
- O painel usa as fontes Source Serif 4 e Source Sans 3, da Adobe, sob a SIL Open Font License 1.1. Os arquivos woff2 e a licença (`OFL-Source.txt`) ficam em `modules/api_ui/static/vendor/fontes/`; nada é baixado da internet.

</details>
