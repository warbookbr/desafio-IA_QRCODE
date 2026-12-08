# Arquitetura da Solução

Este documento descreve a arquitetura **como ela está no código hoje** e registra as decisões que levaram a ela. O que ainda é plano fica no [`ROADMAP`](ROADMAP.md).

## Visão geral

Monólito modular em Python 3.11+ com `FastAPI`, `Pydantic` e `SQLite`. A API e o painel web são servidos na mesma porta. A aplicação roda com um único comando (`python main.py`), sem Docker e sem serviços externos obrigatórios.

| Camada | Módulo | Tecnologia | Responsabilidade |
|---|---|---|---|
| Leitura e SEFAZ | `modules/qr_sefaz/` | `opencv-contrib-python-headless` 4.x (`WeChatQRCode`), `httpx`, `BeautifulSoup4` | Decodifica o QR Code de uma foto, valida o link (só `.gov.br`) e extrai os itens da NFC-e na página da SEFAZ. |
| Categorização e feedback | `modules/ai_categorizer/` | `scikit-learn`, `NumPy`, `Pydantic`, `google-genai` | Classifica os itens (categoria de gasto e escala NOVA) com o modelo próprio, sem chave e sem internet; plano B por regras se o modelo não carregar. Gera o texto de feedback (pelo código, ou pelo Gemini quando há chave). |
| Indicadores | `modules/indicadores/` | Python puro, `Pydantic` | Calcula os indicadores financeiros e nutricionais a partir dos agregados do `storage` e do perfil da casa. Sem banco, rede nem IA. |
| Persistência | `modules/storage/` | `SQLite` | Banco local criado automaticamente (`DATABASE_PATH`), deduplicação pela chave de 44 dígitos, cache de classificações (com origem e versão), agregados por mês, categoria, grupo NOVA e item, o perfil da casa (uma linha) e o cache dos textos reescritos pela IA externa. |
| API e painel | `modules/api_ui/` | `FastAPI`, HTML/CSS/JS, `Chart.js` | Rotas REST (`/api/scan`, `/api/analytics`, `/api/indicadores`, `/api/perfil`, `/docs`) e painel com leitura pela câmera, envio de foto ou link colado. `Chart.js` e `html5-qrcode` ficam em `static/vendor/` (sem CDN). |
| Testes | `tests/` | `pytest` | Valida os requisitos de [`BASE_CONTRACT.md`](BASE_CONTRACT.md) sem usar internet (SEFAZ e IA simuladas). |
| Gates, ferramentas e treino | `scripts/` | `ruff`, `playwright`, `scikit-learn` | Gates de qualidade, ferramentas de desenvolvimento e treino do modelo próprio (`scripts/treino/`). Não fazem parte do programa que roda para o usuário. |

### Leitura do QR Code

Há dois caminhos:

- **Câmera no navegador:** a leitura acontece no próprio navegador, com a biblioteca `html5-qrcode`, e o painel envia o link já decodificado.
- **Foto enviada:** o servidor decodifica primeiro com o `WeChatQRCode` do OpenCV, que usa dois modelos de rede neural pequenos (detecção e super-resolução, cerca de 1 MB no total, em `modules/qr_sefaz/modelos_wechat/`). Se ele não ler, a segunda tentativa é o `cv2.QRCodeDetector`, na imagem original, em tons de cinza e binarizada.

Em qualquer caso, a pessoa pode colar o link do QR Code. A SEFAZ não aceita consulta só pela chave de 44 dígitos, porque exige o código de segurança que vem no link.

### Fluxo de uma nota

1. O link do QR Code é validado e a página da SEFAZ é buscada.
2. Se a chave já existe no banco, a nota não é consultada de novo.
3. Cada item passa pelo cache de classificações; só os itens novos vão para o modelo próprio (ou para o plano B por regras, se o modelo não carregar). Item com certeza abaixo do limite do modelo vira "Não identificado", aparece separado nos gráficos e não vai para o cache.
4. O módulo `indicadores` calcula somas e percentuais da nota; o texto de feedback (`ai_categorizer/feedback.py`) apenas descreve esses números. Os percentuais da escala NOVA consideram só os alimentos identificados, e o texto informa quanto do valor ficou sem classificação.
5. Nota, itens e classificações são gravados no SQLite.

O diagnóstico pode chamar a IA externa e demorar. As rotas rodam esse trabalho em uma thread separada (`run_in_threadpool`), para o servidor continuar atendendo outras requisições. O painel monta as tabelas só com `textContent`, para que nenhum texto vindo da nota seja interpretado como HTML.

## Modelo próprio de classificação

Desde o plano 004 (Fase 2), quem classifica os itens é um modelo pequeno treinado no projeto. Ele roda dentro do app, sem chave e sem internet.

**Ordem:** cache → modelo próprio → plano B por regras. As regras só entram quando o modelo não carrega (arquivo ausente ou corrompido) ou falha. O Gemini não classifica itens; com `GEMINI_API_KEY`, ele só redige o diagnóstico a partir dos números calculados pelo código.

**Cache com origem e versão:** cada entrada de `cache_classificacao` guarda `origem` (`regras`, `modelo_proprio`, `ia_externa`, `agente`) e `versao`. A entrada só é reaproveitada se veio de uma origem de prioridade maior que a do classificador atual, ou da mesma origem e da mesma versão. Bancos antigos são migrados na inicialização: as entradas ganham origem `regras` e versão desconhecida, e por isso são refeitas. O schema do banco é conferido uma vez por processo, não a cada conexão.

**Modelo:** n-gramas de caracteres (2 a 4, com borda de palavra) e palavras inteiras, transformados por `HashingVectorizer` (16.384 + 4.096 posições), e duas regressões logísticas: uma para a categoria de gasto (8 classes) e outra para o grupo NOVA dos alimentos (4 classes). O texto é normalizado igual no treino e na execução: maiúsculas, sem acento, sem códigos de produto e com os números trocados por `0`. Limpeza e Utilidades recebem "Não aplicável (Não alimento)".

**Formato:** `modules/ai_categorizer/modelo/modelo_itens.json` (versão, configuração, classes, limite e medições) e `modelo_itens.npz` (pesos em `float16`, lidos sem `pickle`), cerca de 400 KB no total. Como o `HashingVectorizer` não guarda estado, o arquivo não depende da versão do scikit-learn. A versão é a data do treino mais o início do SHA-256 dos pesos.

**Limite de certeza:** abaixo dele, categoria e NOVA viram "Não identificado"; se só a certeza do grupo NOVA ficar abaixo, só a NOVA vira "Não identificado". O treino escolhe o limite no conjunto de avaliação: entre os candidatos (0,00 a 0,90), o de **maior saldo** (acertos menos erros de categoria; "Não identificado" não conta nem como um nem como outro), desde que o acerto da categoria fique em pelo menos **80%** (`PISO_ACERTO_CATEGORIA` em `scripts/treino/avaliar_modelo.py`). Em empate, vale o limite mais alto. Com os 421 itens de avaliação, o limite ficou em **0,40**. Decisão de 2026-12-08: só o maior saldo, com o modelo da primeira rodada, levava o limite a 0,70 e a 72% de acerto; só o piso (o maior limite acima de 80%), com o modelo atual, levava a 0,75 e deixava 19% dos itens sem classificação. A combinação evita os dois problemas.

### Dados de treino

| Fonte | O que entra | Exemplos |
|---|---|---|
| Open Food Facts, produtos com `en:brazil` em `countries_tags` | Nome do produto e marca; categorias do Open Food Facts mapeadas para as categorias de gasto (`MAPA_CATEGORIAS` em `scripts/treino/dados_treino.py`) e `nova_group` como grupo NOVA | 72.008 |
| `scripts/treino/itens_granel.csv` (lista própria) | Hortifruti, cortes de carne, miúdos, peixes, frios, laticínios, padaria, grãos, farinhas, massas, ingredientes, temperos e conservas, com o grupo NOVA de cada linha; a coluna opcional `complementos` junta ao nome o que a nota costuma trazer ("Resfriado", "Bandeja", uma marca) | 22.240 |
| `scripts/treino/nao_alimentos.csv` (lista própria) | Limpeza, higiene e utilidades por família: cozinha, mesa, casa, jardim, pesca, vestuário, calçados, ferramentas, papelaria, pet (o Open Food Facts só tem alimentos) | 26.262 |

- O recorte de 2026-12-08 tem 37.208 produtos do Brasil com nome (de 4.954.788 na base). Só 11.459 têm alguma categoria e 7.733 têm grupo NOVA; entram no treino os 11.438 que têm categoria mapeada ou grupo NOVA. Uma parte dos produtos marcados como vendidos no Brasil tem nome em espanhol.
- **Volume pequeno no Open Food Facts:** Hortifruti (74 produtos, muitos processados, como coco ralado, leite de coco e polpas) e Carnes (495, a maioria industrializada: empanados, embutidos, hambúrgueres). Também são poucos os não alimentos de Utilidades (só da lista própria). Por isso a lista própria de itens a granel. Os itens de Hortifruti do conjunto de avaliação são, na prática, medidos contra essa lista.
- Cada nome gera variações no formato da NFC-e: maiúsculas, sem acento, palavras abreviadas ("REFRIGERANTE" → "REFRI"), cortadas ou sem vogais, peso ("2L", "500 G"), "KG" e código do produto no fim. No total, 120.510 exemplos.
- Exemplos iguais (depois da normalização) a um item do conjunto de avaliação são retirados do treino; no treino atual, 5 saíram.
- **Rodada 2 do treino (2026-12-08):** as listas próprias foram ampliadas (granel de 326 para 2.015 nomes; não alimentos de 122 para 1.230 tipos), escritas de memória pelo agente, sem consultar as descrições do conjunto de avaliação. Com elas, o acerto da categoria no conjunto de avaliação subiu de 81% para 94%, e o do grupo NOVA, de 68% para 82%.
- **Mapa de categorias revisto:** tapioca, amidos, granola e coco ralado saem do Hortifruti (o Open Food Facts os marca como "vegetais" ou "frutas") e vão para Alimentação Básica; frutas secas e castanhas vão para Lanches e Doces; categorias em espanhol (sobremesas, sorvetes, molhos, pães, cereais) ganham categoria de gasto, e os suplementos em espanhol são descartados.
- **Pesos no ajuste** (`scripts/treino/treinar_modelo.py`): os exemplos da lista a granel pesam 2 (`PESO_POR_FONTE`), porque descrevem o que mais aparece nas notas e são poucos perto do Open Food Facts. Na categoria, as classes pesam o mesmo (`EQUILIBRIO_CATEGORIA = 1`). No grupo NOVA, a compensação das classes pequenas é parcial (`EQUILIBRIO_NOVA = 0,5`): com compensação total, o modelo trocava mais ultraprocessados por processados do que ganhava nas classes pequenas. Os valores foram escolhidos nos produtos separados do treino, não no conjunto de avaliação.
- **Validação interna por tipo:** nos não alimentos, todas as marcas e materiais de um mesmo tipo ("Frigideira") ficam do mesmo lado da divisão entre treino e validação, para a medição não contar como acerto um tipo já visto com outra marca.
- O download (`scripts/treino/baixar_open_food_facts.py`) lê o CSV completo em streaming e grava só o recorte em `dados_treino/`, fora do git. O app nunca baixa nada.

**Atribuição:** os dados de produtos vêm do [Open Food Facts](https://world.openfoodfacts.org), disponibilizados sob a [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). O recorte e os exemplos gerados a partir dele são obras derivadas sob a mesma licença; o recorte bruto não é versionado e pode ser refeito pelo script.

### Medição do modelo

Medido em 2026-12-08, modelo `2026-12-08-69ed9bef`, com `scripts/treino/avaliar_modelo.py` e `scripts/treino/treinar_modelo.py`.

**Conjunto de avaliação (itens reais de NFC-e):** **421 descrições distintas** em `tests/fixtures/avaliacao_itens_reais.csv`, de oito notas reais da SEFAZ-RS: as duas anonimizadas das fixtures e mais seis lidas em 2026-12-08, das quais só as descrições dos itens foram guardadas (sem CPF, nome, chave ou valores). Os rótulos foram feitos pelo agente de IA e revisados por um segundo agente; os casos ambíguos (café solúvel, creme de leite, margarina, achocolatado e massas frescas) foram decididos pelo usuário. Os duvidosos têm observação. Esses itens nunca entram no treino.

| Limite | Acerto da categoria | Acerto do grupo NOVA (331 alimentos) | "Não identificado" | Erros de categoria |
|---|---|---|---|---|
| 0,00 | 396 de 421 (94%) | 273 de 331 (82%) | 0% | 25 |
| **0,40 (atual)** | **395 de 421 (94%)** | **271 de 331 (82%)** | **1% (6 itens)** | **20** |
| 0,50 | 387 de 421 (92%) | 264 de 331 (80%) | 4% | 18 |
| 0,60 | 373 de 421 (89%) | 245 de 331 (74%) | 9% | 12 |
| 0,75 | 340 de 421 (81%) | 219 de 331 (66%) | 19% | 3 |

- Com 19 itens o acerto parecia 89%; com 421 ficou em 81% na primeira rodada e em 94% depois da ampliação das listas.
- Erros que sobram: confusão entre processado e ultraprocessado no grupo NOVA, e alguns itens de mercearia que ficam entre Alimentação Básica e Lanches e Doces.
- Como incluir notas novas no conjunto e melhorar o modelo: [`MODELO_IA.md`](MODELO_IA.md).

**Produtos separados do treino (15% dos produtos, com todas as variações):** medida maior, mas em texto gerado a partir do Open Food Facts e das listas, não em texto real de nota.

| Medida | Sem limite | Limite 0,40 |
|---|---|---|
| Acerto da categoria (16.737 exemplos) | 88,2% | 87,5% |
| Itens como "Não identificado" | 0% | 2,1% |
| Acerto do grupo NOVA (10.670 exemplos) | 78,3% | 76,5% |

### Como retreinar

```
python scripts/treino/baixar_open_food_facts.py   # ~2 min, só o recorte do Brasil
python scripts/treino/treinar_modelo.py           # ~1 min, grava o modelo e as medições
python scripts/treino/avaliar_modelo.py           # tabela por limite e erro por item
python scripts/treino/adicionar_nota_avaliacao.py --link "..."   # inclui uma nota real no conjunto de avaliação (duas etapas)
```

O treino é reproduzível na mesma máquina (sementes fixas, uma thread). Em outra máquina, os pesos podem diferir no último dígito e gerar outra versão. Depois de retreinar, atualize os números desta seção; o teste `lento` confere que os números gravados no modelo batem com a medição.

## Indicadores e feedback (Fase 3)

Decisões aprovadas pelo usuário em 2026-12-08 ([plano 005](plans/005_2026-12-08_feedback_monitoramento.md)). As referências (Guia Alimentar para a População Brasileira, 2014, e POF 2017-2018 do IBGE), com as tabelas e as fontes, estão em [`pesquisa/002_referencias_feedback.md`](pesquisa/002_referencias_feedback.md). Todas as constantes ficam nomeadas em `modules/indicadores/constantes.py`.

**Camadas:** o `storage` faz as consultas (`agregados.py`: valor por mês, categoria, grupo NOVA e tipo; valor por item no mês); o `indicadores` calcula, só com Python puro; o `ai_categorizer` (`feedback.py`) redige o texto a partir dos indicadores prontos; o `api_ui` (`rotas_indicadores.py`) só orquestra.

**Base dos valores:** a soma dos itens (`itens_nota.valor_total`), não o valor pago da nota. Descontos e acréscimos ficam de fora dos indicadores.

| Decisão | Valor | Constante |
|---|---|---|
| Essenciais | Alimentação Básica, Hortifruti, Carnes e Proteínas, Laticínios e Padaria, Limpeza e Higiene; também as bebidas do grupo NOVA in natura (água, café, erva-mate) | `CATEGORIAS_ESSENCIAIS`, `NOVA_BEBIDA_ESSENCIAL` |
| Dispensáveis | Lanches e Doces e as demais Bebidas | `CATEGORIAS_DISPENSAVEIS` |
| À parte | Utilidades e Outros; "Não identificado" aparece separado | `CATEGORIAS_A_PARTE` |
| Base nutricional | Valor dos alimentos com grupo NOVA identificado; o valor "Não identificado" é informado à parte, como parte da base mais o que ficou de fora | `GRUPOS_DA_BASE` (em `nutricional.py`) |
| Faixas de ultraprocessados (parte do valor da base) | Até 20% bom; acima de 20% até 40% atenção; acima de 40% alto. Escolha do projeto: o Guia Alimentar não fixa percentuais | `LIMITE_ULTRA_BOM`, `LIMITE_ULTRA_ATENCAO` |
| Sinal positivo | Parte da base em Hortifruti do grupo in natura | — |
| Peso por pessoa | Adulto 1; criança (até 12 anos) 0,5; com só o número de pessoas, cada uma pesa 1 | `PESO_ADULTO`, `PESO_CRIANCA` |
| Tendência | Mês escolhido contra a média dos até 3 meses de calendário anteriores **que têm notas**; só aparece com o mês escolhido e pelo menos um anterior. Nos ultraprocessados, a média é das partes de cada mês | `MESES_ANTERIORES_TENDENCIA`, `MINIMO_MESES_TENDENCIA` |
| Tendência do mês em andamento | Mês fechado compara o gasto real. Mês em andamento compara a **projeção do mês** (a mesma conta da meta) com a média, no total e por categoria; a resposta marca `projetado: true` e traz `projecao_mes` (e `projecao` por categoria), além do gasto real em `atual`. Com menos de 7 dias passados, a projeção é instável: `poucos_dias: true`, sem variação nem categorias, e o texto diz que ainda é cedo. A tendência dos ultraprocessados é percentual e não é projetada | `MINIMO_DIAS_TENDENCIA_PROJETADA` |
| Projeção da meta | Mês em andamento: gasto ÷ dias passados × dias do mês. Mês fechado: o próprio gasto. Mês futuro: sem projeção. Com menos de 7 dias, o texto cita só a parte usada, sem a projeção | — |
| Parte da renda | Gasto do mês ÷ renda, comparado com a coluna "alimentação em casa na despesa total" da POF (calculada pelo projeto, ver pesquisa 002). A classe vem da renda em salários mínimos: até 2 SM, mais de 25 SM ou, entre elas, a média nacional, sem interpolar | `SALARIO_MINIMO_REFERENCIA`, `ANO_SALARIO_MINIMO_REFERENCIA`, `REFERENCIA_POF_*` |

**Limites que o painel mostra** (em `limites`; o texto não os repete): o valor gasto não equivale a calorias; a nota mostra as compras da casa, não o que cada pessoa come; não é avaliação de saúde. A referência da POF é contexto, não régua: o denominador dela é a despesa total, não a renda, e inclui refeições fora de casa.

**Perfil da casa:** tabela `perfil_casa` com uma linha só (`id = 1`), criada também em bancos antigos na inicialização. Campos opcionais: renda mensal, pessoas (um número) ou adultos e crianças (não os dois), meta mensal. Renda e meta precisam ser maiores que zero; as rotas recusam valores inválidos com 422.

**Texto de feedback:** montado pelo código, só com os números dos indicadores, e curto, porque os cartões do painel já mostram os números. Período: 3 ou 4 frases (gasto do mês e comparação; faixa de ultraprocessados e o item que mais pesa; meta e renda, se houver perfil). Nota: 2 ou 3 frases (valor, com o que ficou sem classificação; maior categoria e item de maior valor; faixa de ultraprocessados). Com `GEMINI_API_KEY`, o Gemini reescreve o texto no mesmo tamanho (prompt em `prompts.py`, saída JSON validada por `TextoReescritoIA`); a reescrita é descartada se trouxer algum número que não está no texto do código. Sem chave ou com falha, fica o texto do código.

**Quando o Gemini é chamado:** no período, só no `GET /api/indicadores` do banco real. A simulação (`POST /api/indicadores/simular`) e os dados de exemplo usam sempre o texto do código. O texto reescrito fica na tabela `cache_texto_ia` (`modules/storage/textos_ia.py`), com chave = SHA-256 do que vai no prompt (texto do código e indicadores, em JSON com chaves ordenadas), da versão do prompt (`VERSAO_PROMPT_REESCRITA`) e do modelo (`GEMINI_MODEL`). Os mesmos números não chamam o Gemini de novo; nota nova ou perfil alterado mudam o hash e a reescrita é refeita. Falha ou resposta recusada não é guardada. A tabela guarda no máximo 200 textos (os mais antigos saem). O texto da nota é reescrito uma vez, ao ler a nota, e fica em `diagnostico_ia`.

**Privacidade:** os schemas dos indicadores não guardam a renda em reais, só o percentual; por isso a renda nunca chega ao prompt (teste `test_renda_em_reais_nunca_vai_no_prompt`).

### Rotas

| Rota | Faz |
|---|---|
| `GET /api/perfil` | Perfil salvo (`salvo: false` e campos vazios se nunca foi salvo) |
| `PUT /api/perfil` | Salva o perfil (substitui o anterior) |
| `GET /api/indicadores?mes=AAAA-MM` | Indicadores e feedback do mês (sem `mes`, o mês atual), com o perfil salvo |
| `POST /api/indicadores/simular?mes=AAAA-MM` | O mesmo, com o perfil enviado no corpo, sem salvar |
| `POST /api/exemplos` | Recria o banco de exemplo com as notas sintéticas (até o mês atual e os 3 anteriores) |

A resposta dos indicadores traz também `serie_mensal` (total dos itens e parte de ultraprocessados de cada mês com notas, até o mês escolhido, no máximo 12), usada no gráfico de tendência.

### Painel

O painel (`modules/api_ui/static/`) é dividido em módulos ES por área, sem framework e sem CDN; todo texto vindo da API entra por `textContent`. Ao abrir, mostra o mês atual ou, se ele não tem notas, o último mês com notas. Indicadores que vêm `null` não aparecem; sem perfil, aparece um convite discreto para preenchê-lo. A simulação do perfil mostra um aviso de que nada foi salvo.

### Dados de exemplo

Banco separado (`DATABASE_EXEMPLO_PATH`, ou `exemplo.db` ao lado do banco real), nunca o mesmo arquivo do banco real (`BancoExemploInvalido`). O `storage` escolhe o banco por uma `ContextVar` (`usar_banco_exemplo()`); o `api_ui` liga essa variável num middleware ASGI quando a requisição traz o cabeçalho `X-Dados-Exemplo: 1`. O painel guarda o modo de exemplo no `sessionStorage` (só aquela aba) e manda o cabeçalho em todas as chamadas. As notas de exemplo (`modules/api_ui/exemplos/notas_exemplo.json`) usam itens das fixtures com mercados fictícios e datas relativas a hoje; são classificadas pelo classificador local e o texto de cada nota é o do código, sem IA externa.

## Qualidade e gates

| Nível | Quando roda | O que roda |
|---|---|---|
| Gate 1 | pre-commit (`.githooks/pre-commit`) | Verificações de arquivo, `ruff` e testes rápidos dos módulos alterados |
| Gate 2 | CI a cada push, em `windows-latest` e `ubuntu-latest` | O mesmo no repositório inteiro, com todos os testes rápidos |
| Gate 3 | CI em PR para `main`, ou manual | Testes marcados como `lento` (auditoria da interface, comparação de detectores, medição do modelo próprio real) |

O mapa módulo → testes fica em `scripts/gates.py`. O servidor de demonstração e a auditoria da interface ficam em `scripts/dev/` e simulam a SEFAZ com as fixtures, sem internet.

## Decisões

| Decisão | Motivo |
|---|---|
| Python + FastAPI + SQLite em um único processo | O avaliador roda o projeto a partir do `.zip` com um comando, sem contas nem serviços externos. |
| `gasto_total` do `/api/analytics` é o valor pago; a diferença para a soma dos itens aparece em `descontos_acrescimos` | O valor pago (total da nota) inclui descontos e acréscimos que os itens não mostram; assim total pago = soma das categorias + `descontos_acrescimos` e os números fecham. |
| Cada salto de redirecionamento da SEFAZ é validado (`httpx` com gancho de requisição) | Validar só o destino final deixaria uma requisição sair para um domínio fora de `.gov.br` no meio do caminho. |
| `/api/scan-html` só com `MODO_DEMONSTRACAO=1` | A rota grava qualquer HTML no banco; fica restrita à demonstração e aos testes. |
| Dados de exemplo escolhidos por cabeçalho e `ContextVar`, não por rotas próprias | As mesmas rotas e telas servem aos dois bancos; sem o cabeçalho, nada muda, e o banco de exemplo nunca é o real. O modo fica só na aba (`sessionStorage`), sem estado no servidor. |
| `Chart.js` e `html5-qrcode` dentro do projeto (`static/vendor/`) | O painel funciona sem internet e sem depender de CDN; as licenças (MIT e Apache 2.0) vão junto. |
| Sem Docker | Acrescenta uma dependência de instalação sem ganho para a avaliação e aumenta o risco de não rodar. |
| Scraping com `httpx` no próprio servidor | Os portais da SEFAZ (como o da SEFAZ-RS) costumam bloquear IPs de nuvem e usam redirecionamentos que exigem controle de sessão e cabeçalhos. |
| Só OpenCV para decodificar o QR Code, sem `pyzbar` | O `pyzbar` depende da biblioteca nativa `libzbar`, que no Linux e no macOS precisa ser instalada fora do pip. |
| `WeChatQRCode` com modelos como primeira tentativa, `QRCodeDetector` como segunda | Nas imagens sintéticas degradadas, lê 23 de 25 casos, contra 15 do `QRCodeDetector` (medição abaixo). |
| `opencv-contrib-python-headless` fixado na versão 4.x | O `WeChatQRCode` só existe no pacote contrib. No OpenCV 4.x ele usa os modelos Caffe oficiais do repositório `WeChatCV/opencv_3rdparty`; no 5.x passou a exigir modelos ONNX, publicados fora da organização do OpenCV. O resultado medido foi o mesmo nas duas versões. |
| Saída da IA validada por schema Pydantic | Evita interpretar texto livre do modelo. |
| O código calcula, a IA explica | Evita números inventados no feedback. |
| Indicadores em um módulo próprio, só com Python puro | Os cálculos ficam fáceis de testar com números conhecidos, sem banco nem rede. |
| Reescrita da IA com número fora do texto do código é descartada | Garante que a IA só reescreve, sem inventar números. |
| `scikit-learn` com n-gramas de caracteres e regressão logística | Modelo clássico, pequeno e rápido no CPU, bom para textos curtos e abreviados; escrever um classificador à mão daria mais código para manter. |
| Modelo salvo em JSON + NPZ, sem `pickle`/`joblib` | O arquivo não depende da versão do scikit-learn e não executa código ao ser lido. |
| Open Food Facts como fonte de treino, mais listas próprias para granel e não alimentos | É a única base aberta com grupo NOVA de produtos brasileiros; granel e não alimentos quase não existem nela. |
| Itens reais de notas, anonimizados, como conjunto de avaliação | Mede o modelo no texto real da NFC-e, não no texto gerado para o treino. |
| Abaixo do limite de certeza, "Não identificado" sem cair nas regras | Melhor admitir a dúvida do que um palpite das regras. |
| O Gemini não classifica itens | O modelo próprio é a IA principal; a IA externa fica opcional, só para o texto (Fase 4). |
| Cache com origem e versão | Classificações antigas ou de um classificador mais fraco não escondem um modelo novo. |
| Testes rápidos com um modelo pequeno treinado na hora | Não dependem do modelo versionado nem de internet; o modelo real é testado no Gate 3. |
| Mapa manual módulo → testes em vez de `pytest-testmon` | Não acrescenta dependência enquanto o projeto é pequeno. |
| Hook próprio em `.githooks/` em vez do framework `pre-commit` | Não acrescenta dependência e funciona igual no Windows (o Git for Windows traz o `sh`). |
| `ruff` com as regras E, F, W, I, B e UP, linha de 100 | Pega erros e imports fora de ordem sem exigir reescrita do código existente. |

## Medição dos detectores de QR Code

Medido em 2026-12-08 com `scripts/dev/comparar_detectores_qr.py` sobre 25 imagens sintéticas geradas por `scripts/dev/qr_sintetico.py`: um QR Code no formato do link da SEFAZ-RS (chave fictícia) com borrão, borrão de movimento, rotação, perspectiva, baixa resolução, baixo contraste, sombra e uma combinação que imita uma foto de celular, cada uma em três níveis.

| Detector | Lê (de 25) | Tempo médio por imagem |
|---|---|---|
| `QRCodeDetector` (usado até o plano 003) | 15 | 47 ms |
| `WeChatQRCode` sem modelos | 20 | 52 ms |
| `WeChatQRCode` com modelos | 23 | 20 ms |
| Projeto hoje (`WeChatQRCode` com modelos e, se falhar, `QRCodeDetector`) | 23 | 23 ms |

- O `QRCodeDetector` falhou em todos os casos de baixa resolução (cerca de 3 pixels por módulo ou menos), na perspectiva forte e nas fotos de celular simuladas de nível médio e forte.
- O `WeChatQRCode` sem modelos recuperou a baixa resolução e a perspectiva, mas não os borrões médios nem as fotos simuladas mais difíceis.
- Com os modelos, só os dois casos de borrão forte (gaussiano e de movimento) ficaram sem leitura. Para eles, a tela pede uma foto mais nítida ou o link colado.
- Os números foram os mesmos com o OpenCV 4.14 (modelos Caffe) e com o 5.1 (modelos ONNX, medido em um ambiente virtual separado).

**Decisão:** o ganho nas imagens sintéticas foi claro, então o projeto passou a usar o `WeChatQRCode` com modelos, mantendo o `QRCodeDetector` como segunda tentativa.

**Fotos reais (2026-12-08):** duas fotos de QR Code de notas reais, tiradas com celular e recortadas no QR Code. Os quatro caminhos leram as duas (2 de 2), e o link lido passou na validação da SEFAZ. As fotos tinham boa nitidez, então não diferenciaram os detectores; a decisão continua apoiada nas imagens sintéticas. As fotos não entram no repositório, porque a chave dá acesso à nota.

Os modelos vêm do repositório `WeChatCV/opencv_3rdparty`, branch `wechat_qrcode` (licença Apache 2.0), e foram conferidos pelo SHA-1 listado no `opencv_extra` (`testdata/dnn/download_models.py`).

## Mudanças previstas

As próximas fases do roadmap alteram esta arquitetura. Este documento será atualizado quando cada uma for concluída.

- **Fase 3 (em andamento):** o módulo de indicadores, o perfil da casa e o feedback do período já estão no código (seção "Indicadores e feedback"); faltam o painel, as bibliotecas do painel dentro do projeto e os dados de exemplo ([plano 005](plans/005_2026-12-08_feedback_monitoramento.md)).
- **Fase 4:** a IA externa passa a ser qualquer serviço compatível com o padrão OpenAI, configurado pelo `.env`, e só enriquece o texto do feedback.

## Arquitetura anterior (descontinuada)

O primeiro desenho era serverless: frontend no GitLab Pages, backend em Google Apps Script (`UrlFetchApp` para contornar CORS) e Google Sheets como banco. Foi abandonado porque a SEFAZ bloqueava as requisições vindas da nuvem do Google e porque o projeto dependeria de infraestrutura fora do `.zip`.
