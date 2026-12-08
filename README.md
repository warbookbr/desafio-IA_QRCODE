# Monitor Inteligente de NFC-e (SEFAZ)

Leia o QR Code da nota fiscal do mercado e veja para onde vai o seu dinheiro e como está a qualidade das suas compras.

O app busca a nota no site da SEFAZ, classifica cada item por categoria de gasto e pelo grau de processamento e mostra um resumo do mês com gráficos.

O grau de processamento segue a **classificação NOVA**, criada por pesquisadores da USP e usada no Guia Alimentar para a População Brasileira, do Ministério da Saúde. Ela separa os alimentos em quatro grupos: in natura ou minimamente processados (arroz, frutas, carne fresca), ingredientes culinários (óleo, açúcar, sal), processados (queijo, pão francês, conservas) e ultraprocessados (refrigerante, biscoito recheado, salsicha). Tudo roda no seu computador: não precisa de conta, de chave de API nem de internet para classificar.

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

Sem nenhuma nota lida, o painel explica o que o app faz e oferece **Ver com dados de exemplo**, para conhecer o app antes de usar. Nos dados de exemplo, o botão **Ler uma nota de exemplo** (área Notas) faz a leitura completa sem internet: lê uma página da SEFAZ simulada, classifica os itens com o modelo próprio e grava só no banco de exemplo.

## Como usar

O painel tem três áreas, no menu do topo:

- **Resumo:** escolha o mês no seletor ao lado do título. No topo ficam o texto do resumo, que diz o que mudou em relação aos meses anteriores e o que puxou a diferença, e quatro números: o gasto no mês, quanto foi para itens essenciais, a parte de ultraprocessados e frutas e verduras. Abaixo, as seções "Para onde vai o dinheiro", "Processamento dos alimentos", "Gasto por mês" e "Maiores gastos do mês" vêm abertas no computador e recolhidas no celular, cada uma com uma linha que diz o que ela mostra e, recolhida, uma prévia dos números; clique (ou toque, ou Enter) no título para abrir e fechar, ou use **Abrir tudo**/**Recolher tudo**. Depois que você abre ou fecha uma seção, a escolha vale na próxima visita, neste navegador. Abaixo do texto, uma linha diz quem o redigiu: o app, a partir dos números, ou a IA externa, reescrevendo o texto do app. O "?" ao lado de alguns termos explica o que eles querem dizer.
- **Notas:** leia uma nota (botão **Ler nota** no topo, nas outras áreas) colando o link do QR Code, enviando uma foto dele ou usando a câmera. A nota lida mostra uma faixa de destaques (total, maior categoria, ultraprocessados com a faixa e item de maior valor), uma frase que interpreta a compra, uma linha dizendo quem classificou os itens (modelo próprio, plano B por regras, IA externa ou agente, e quantos já tinham sido vistos antes, no cache) e a tabela dos itens, do maior para o menor valor, com a categoria, o selo da classificação NOVA e a certeza do modelo (abaixo de 60%, marcada como baixa; no celular, aparecem os 5 itens de maior valor e o botão **Ver os N itens**); "Não identificado" quer dizer que o modelo não teve certeza. O histórico mostra uma nota por linha; abra uma para ver o mesmo detalhe.
- **Perfil da casa (opcional):** informe a renda, quem mora na casa (adultos e crianças ou só o total) e uma meta de gasto no mercado. Com isso aparecem o gasto por pessoa, quanto da meta já foi usado e quanto da renda vai para o mercado. **Simular sem salvar** testa valores sem gravar nada.
- **Dados de exemplo:** ficam num banco separado e nunca se misturam com as suas notas. O botão **Voltar aos meus dados** sai do modo de exemplo.

## Privacidade

As notas e o perfil da casa ficam só no banco local, no seu computador. O app guarda os itens e os valores da nota, não o seu CPF.

Se você configurar uma chave do Gemini (opcional), ele só reescreve o texto do resumo do mês salvo, a partir de números já calculados, e o texto fica guardado até os números mudarem. A simulação do perfil e os dados de exemplo usam sempre o texto do próprio app. A renda em reais nunca é enviada.

## O que o resumo leva em conta

- **Ultraprocessados:** a faixa (bom até 20% do valor gasto em alimentos, atenção até 40%, alto acima disso) é uma escolha do projeto, baseada no Guia Alimentar para a População Brasileira, do Ministério da Saúde.
- **Parte da renda:** a comparação usa a Pesquisa de Orçamentos Familiares (POF 2017-2018) do IBGE como referência.
- O resumo avalia a qualidade das compras da casa pelo valor gasto (em reais, não em calorias), não o que cada pessoa come. É uma orientação geral e não substitui um nutricionista.

Fontes e números de referência: [`docs/pesquisa/002_referencias_feedback.md`](docs/pesquisa/002_referencias_feedback.md).

## A IA que classifica os itens

Os itens são classificados por um modelo pequeno, treinado neste projeto, que já vem pronto. Ele foi medido em centenas de itens reais de notas que nunca viu no treino. Quando não tem certeza, o item aparece como "Não identificado", em vez de um palpite.

Como ela foi criada, quanto acerta e como melhorar: [`docs/MODELO_IA.md`](docs/MODELO_IA.md).

## Configuração opcional

Copie `.env.example` para `.env` se quiser mudar algo. As opções principais são `GEMINI_API_KEY` (texto do resumo pelo Gemini), `DATABASE_PATH` (onde fica o banco) e `APP_PORT` (porta do app). As demais estão descritas no próprio `.env.example`.

## Para quem vai desenvolver

Comece pelo [`AGENTS.md`](AGENTS.md): ele tem os comandos, as regras do projeto e os testes. Os outros documentos:

| Documento | O que tem |
|---|---|
| [`INDEX.md`](INDEX.md) | Mapa dos arquivos |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Fases do projeto e em que estado estão |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Como o app é montado e por quê |
| [`docs/BASE_CONTRACT.md`](docs/BASE_CONTRACT.md) | Requisitos e os testes de cada um |
| [`docs/plans/`](docs/plans/README.md) | Plano de cada fase |
| [`docs/pesquisa/`](docs/pesquisa/README.md) | Pesquisas que embasaram as decisões |

## Licenças de terceiros

- Os dados de produtos usados no treino vêm do [Open Food Facts](https://world.openfoodfacts.org), sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). O modelo e os exemplos gerados a partir deles seguem a mesma licença.
- O painel inclui o Chart.js (MIT) e o html5-qrcode (Apache 2.0), com as licenças em `modules/api_ui/static/vendor/`.
- O painel usa as fontes Source Serif 4 e Source Sans 3, da Adobe, sob a SIL Open Font License 1.1. Os arquivos woff2 e a licença (`OFL-Source.txt`) ficam em `modules/api_ui/static/vendor/fontes/`; nada é baixado da internet.
