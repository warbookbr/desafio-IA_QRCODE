# Monitor Inteligente de NFC-e

Lê o QR Code da nota fiscal do mercado e mostra para onde vai o seu dinheiro e como está a qualidade das suas compras.

**Onde funciona (estados do Brasil):** a leitura foi verificada com notas reais do RS e de GO. Nos outros estados, o app pode não conseguir ler a nota; nesse caso, mostra um erro claro e não inventa dados ([pesquisa sobre os estados](docs/pesquisa/003_2026-12-09_leiautes_nfce_estados.md)).

## O que faz

1. Lê a nota pelo link do QR Code, por uma foto dele ou pela câmera.
2. Busca os itens no site da SEFAZ. Nota cancelada ou denegada é recusada com aviso.
3. Classifica cada item por categoria de gasto e por grau de processamento, com um modelo que roda no seu computador.
4. Calcula em Python os indicadores do mês: gasto, essenciais, ultraprocessados e frutas e verduras.
5. Mostra um resumo em texto e gráficos.

O grau de processamento segue a classificação NOVA, usada no Guia Alimentar para a População Brasileira:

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

Para conhecer o app sem uma nota real, use **Ver com dados de exemplo** no painel.
Esses dados ficam num banco separado, que é recriado a cada entrada no modo e não se mistura com as suas notas.

## Como usar

- **Resumo:** o texto do mês, quatro indicadores e gráficos de categorias, processamento, gasto por mês e maiores gastos.
- **Notas:** leia uma nota pelo botão **Ler nota** e veja os itens com categoria, grupo NOVA e certeza do modelo.
- **Perfil da casa (opcional):** renda, moradores e meta, para ver o gasto por pessoa, a meta usada e a parte da renda.

## Privacidade

- As notas e o perfil ficam só no banco local, `data/app.db` (mude com `DATABASE_PATH`).
- O app guarda os itens e os valores da nota, não o seu CPF.
- A IA externa é opcional e só recebe o texto do resumo e os indicadores em percentuais, nunca a renda em reais nem os itens.

## Como a IA funciona

Os itens são classificados por um modelo pequeno, treinado neste projeto, que roda sem internet e sem chave.
Quando não tem certeza, o item aparece como "Não identificado", em vez de um palpite.
Somas e percentuais são calculados em Python; a IA externa, se configurada, só redige o texto do resumo.
Detalhes do treino e da medição: [`docs/MODELO_IA.md`](docs/MODELO_IA.md).

## Onde está cada coisa

- [`modules/`](modules/README.md): o código, um módulo por responsabilidade.
- [`docs/MODELO_IA.md`](docs/MODELO_IA.md): o modelo que classifica os itens.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): como o app é montado e por quê.
- [`docs/BASE_CONTRACT.md`](docs/BASE_CONTRACT.md): requisitos e os testes de cada um.
- [`docs/CONFIGURACAO.md`](docs/CONFIGURACAO.md): variáveis opcionais e critérios do resumo.
- [`docs/AGENTE_TERMINAL.md`](docs/AGENTE_TERMINAL.md): como operar o app por um agente de terminal.
- [`docs/ROADMAP.md`](docs/ROADMAP.md): fases do projeto, o que foi feito e o que vem a seguir.
- [`INDEX.md`](INDEX.md): mapa completo dos arquivos.

## Para quem desenvolve

- Gate 1, só o que mudou: `scripts/gates.py rapido` (roda no pre-commit).
- Gate 2, todos os testes rápidos e as verificações: `scripts/gates.py completo`.
- Gate 3, testes lentos com navegador: `scripts/gates.py lento`.

Comandos, regras e testes estão no [`AGENTS.md`](AGENTS.md).

**Para quem avalia:** os gates, os planos (`docs/plans/`) e o `INDEX.md` servem a quem mantém o projeto e podem ser ignorados.

## Licença

Os dados de produtos usados no treino vêm do [Open Food Facts](https://world.openfoodfacts.org), sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/); o modelo gerado a partir deles segue a mesma licença.
O painel inclui o Chart.js (MIT), o html5-qrcode (Apache 2.0) e as fontes Source Serif 4 e Source Sans 3 (SIL OFL 1.1), com as licenças em `modules/api_ui/static/vendor/`.
