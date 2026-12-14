# Monitor Inteligente de NFC-e

O app lê o QR Code da nota fiscal do mercado e mostra quanto você gastou, com o quê, e se as compras foram saudáveis.

**Onde funciona (estados do Brasil):** testado com notas reais do RS e de GO. Em outros estados a leitura pode falhar; quando isso acontece, o app avisa e não inventa dados ([pesquisa sobre os estados](docs/pesquisa/003_2026-12-09_leiautes_nfce_estados.md)).

## O que faz

1. Lê a nota pelo link do QR Code, por uma foto dele ou pela câmera.
2. Busca os itens no site da SEFAZ. Se a nota foi cancelada, o app avisa e não a conta nos gastos.
3. Separa cada item por tipo de gasto e pelo quanto o alimento é processado.
4. Calcula os números do mês: o total gasto e quanto foi em itens essenciais, em ultraprocessados e em frutas e verduras.
5. Mostra um resumo do mês em texto e em gráficos.

O quanto o alimento é processado segue a classificação NOVA, a mesma do Guia Alimentar para a População Brasileira:

| Grupo | Exemplos |
|---|---|
| In natura ou minimamente processados | arroz, frutas, carne fresca |
| Ingredientes culinários | óleo, açúcar, sal |
| Processados | queijo, pão francês, conservas |
| Ultraprocessados | refrigerante, biscoito recheado, salsicha |

## Como rodar

Precisa do Python 3.11 ou mais novo. No Windows (PowerShell):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```

No Linux ou no macOS, troque `.\.venv\Scripts\python.exe` por `.venv/bin/python`. Depois, abra `http://localhost:8000`.

Para testar sem ler uma nota sua, clique em **Ver com dados de exemplo** no painel. Esses dados ficam guardados à parte e não se misturam com as suas notas.

## Como usar

- **Resumo:** um texto sobre o mês, os quatro números principais e gráficos do gasto por tipo, do processamento dos alimentos, do gasto mês a mês e dos itens mais caros.
- **Notas:** clique em **Ler nota** para adicionar uma nota. Cada item aparece com o tipo de gasto, o grupo NOVA e o quanto o modelo tem certeza.
- **Perfil da casa (opcional):** informe a renda, quantas pessoas moram na casa e uma meta de gasto. O painel passa a mostrar o gasto por pessoa, quanto da meta já foi usado e quanto da renda vai para o mercado.

## Privacidade

- As notas e o perfil ficam só no seu computador, no arquivo `data/app.db` (dá para mudar com `DATABASE_PATH`).
- O app guarda os itens e os valores da nota, não o seu CPF.
- O painel só abre por `localhost` ou `127.0.0.1` (dá para mudar com `APP_HOSTS_PERMITIDOS`), e pedidos de gravação vindos de outro site são recusados.
- A IA externa é opcional. Ela recebe só o texto do resumo e um contexto enxuto (o mês, se há comparação, a direção das mudanças e o percentual de ultraprocessados). Nunca recebe os itens das notas, a renda, a meta, quantas pessoas moram na casa nem o percentual da renda, que permitiria calcular a renda.

## Como a IA funciona

Um modelo pequeno, treinado neste projeto, separa os itens. Ele roda no seu computador, sem internet e sem chave de API.
Quando não tem certeza, marca o item como "Não identificado" em vez de chutar.
As contas são feitas em Python. A IA externa, se você configurar uma, só escreve o texto do resumo.
Detalhes do treino e da medição: [`docs/guias/modelo_ia.md`](docs/guias/modelo_ia.md).

## Onde está cada coisa

- [`modules/`](modules/README.md): o código, dividido por função.
- [`docs/guias/modelo_ia.md`](docs/guias/modelo_ia.md): o modelo que classifica os itens.
- [`docs/projeto/arquitetura.md`](docs/projeto/arquitetura.md): como o app é montado e por quê.
- [`docs/projeto/contrato.md`](docs/projeto/contrato.md): cada função do app e o teste que a confere.
- [`docs/guias/configuracao.md`](docs/guias/configuracao.md): configurações opcionais e como o resumo avalia as compras.
- [`docs/guias/agente_terminal.md`](docs/guias/agente_terminal.md): como usar o app pelo terminal com um agente de IA.
- [`docs/projeto/roadmap.md`](docs/projeto/roadmap.md): fases do projeto, o que foi feito e o que vem a seguir.
- [`INDEX.md`](INDEX.md): mapa completo dos arquivos.

## Para quem desenvolve

Instale também as dependências de desenvolvimento e o navegador usado pelo Gate 3 (uma vez). No Windows (PowerShell):

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m playwright install chromium
git config core.hooksPath .githooks
.\.venv\Scripts\python.exe scripts/gates.py rapido
.\.venv\Scripts\python.exe scripts/gates.py completo
.\.venv\Scripts\python.exe scripts/gates.py lento
```

No Linux ou no macOS:

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m playwright install chromium
git config core.hooksPath .githooks
.venv/bin/python scripts/gates.py rapido
.venv/bin/python scripts/gates.py completo
.venv/bin/python scripts/gates.py lento
```

O Gate 1 (`rapido`) roda só os testes do que mudou e é o mesmo do pre-commit. O Gate 2 (`completo`) roda todos os testes rápidos e as verificações. O Gate 3 (`lento`) roda os testes com navegador. Num zip descompactado, sem a pasta `.git`, o Gate 1 avisa e roda o Gate 2, e o Gate 2 confere os arquivos listados no `.arquivos_do_projeto` que vem no zip; os testes que dependem do git são pulados com o motivo.

Rodar os gates não é preciso para usar o app. Medido no zip descompactado, o Gate 2 leva menos de 1 minuto e o Gate 3 cerca de 1 minuto, mais o download do Chromium na primeira vez; sem git, o Gate 1 vira o Gate 2 e leva o mesmo tempo.

Comandos, regras e testes estão no [`AGENTS.md`](AGENTS.md).

**Para quem avalia:** os gates, os planos (`docs/planos/`) e o `INDEX.md` servem para manter o projeto e não precisam ser lidos na avaliação.

## Licença

O código do projeto está sob a licença MIT (veja o [`LICENSE`](LICENSE)).
Os dados de produtos usados no treino vêm do [Open Food Facts](https://world.openfoodfacts.org), sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/); o modelo gerado a partir deles segue a mesma licença.
O painel inclui o Chart.js (MIT), o html5-qrcode (Apache 2.0) e as fontes Source Serif 4 e Source Sans 3 (SIL OFL 1.1), com as licenças em `modules/api_ui/static/vendor/`.

## Projeto complementar: Casa em Dia

Um jogo educativo, ainda em desenvolvimento, que transforma as mesmas ideias deste projeto (gastos do mês, compras por impulso e alimentação pela escala NOVA) em decisões de uma família ao longo do ano. Foi feito com o mesmo fluxo de trabalho com IA descrito em [`docs/projeto/uso_da_ia.md`](docs/projeto/uso_da_ia.md): planos com critérios de aceite, testes primeiro e revisão independente.

[▶ Jogar no navegador](https://warbookbr.github.io/desafio-IA_QRCODE/) · [Código do jogo (branch `jogo`)](https://github.com/warbookbr/desafio-IA_QRCODE/tree/jogo)
