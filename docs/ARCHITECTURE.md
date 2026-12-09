# Arquitetura da Solução

Este documento descreve a arquitetura **como ela está no código hoje** e registra as decisões que levaram a ela. O que ainda é plano fica no [`ROADMAP`](ROADMAP.md).

## Visão geral

Monólito modular em Python 3.11+ com `FastAPI`, `Pydantic` e `SQLite`. A API e o painel web são servidos na mesma porta. A aplicação roda com um único comando (`python main.py`), sem Docker e sem serviços externos obrigatórios.

| Camada | Módulo | Tecnologia | Responsabilidade |
|---|---|---|---|
| Leitura e SEFAZ | `modules/qr_sefaz/` | `opencv-contrib-python-headless` 4.x (`WeChatQRCode`), `httpx`, `BeautifulSoup4` | Decodifica o QR Code de uma foto, valida o link (só `.gov.br`) e extrai os itens da NFC-e na página da SEFAZ. |
| Categorização e feedback | `modules/ai_categorizer/` | `scikit-learn`, `NumPy`, `Pydantic`, `httpx` | Classifica os itens (categoria de gasto e escala NOVA) com o modelo próprio, sem chave e sem internet; plano B por regras se o modelo não carregar. Gera o texto de feedback (pelo código, ou reescrito pela IA externa quando configurada). |
| Indicadores | `modules/indicadores/` | Python puro, `Pydantic` | Calcula os indicadores financeiros e nutricionais a partir dos agregados do `storage` e do perfil da casa. Sem banco, rede nem IA. |
| Persistência | `modules/storage/` | `SQLite` | Banco local criado automaticamente (`DATABASE_PATH`), deduplicação pela chave de 44 dígitos, cache de classificações (com origem e versão), agregados por mês, categoria, grupo NOVA e item, o perfil da casa (uma linha) e o cache dos textos reescritos pela IA externa. |
| API e painel | `modules/api_ui/` | `FastAPI`, HTML/CSS/JS, `Chart.js` | Rotas REST (`/api/scan`, `/api/analytics`, `/api/indicadores`, `/api/perfil`, `/docs`) e painel com leitura pela câmera, envio de foto ou link colado. `Chart.js` e `html5-qrcode` ficam em `static/vendor/` (sem CDN). |
| Agente de terminal | `modules/agente_cli/` | `argparse`, `Pydantic` | `python -m modules.agente_cli` com `ler-nota`, `revisar`, `classificar` e `resumo`, saída em JSON. Só orquestra, como o `api_ui`: reaproveita a leitura da nota e os indicadores do painel (por `servicos`) e a revisão do `ai_categorizer`. |
| Serviços compartilhados | `modules/servicos/` | Python, `Pydantic` | Orquestração que o painel e o agente de terminal fazem igual: ler a nota pelo link, detalhar a nota lida, perfil salvo e indicadores do mês. Sem regra de negócio nova e sem HTTP. |
| Testes | `tests/` | `pytest` | Valida os requisitos de [`BASE_CONTRACT.md`](BASE_CONTRACT.md) sem usar internet (SEFAZ e IA simuladas). |
| Gates, ferramentas e treino | `scripts/` | `ruff`, `playwright`, `scikit-learn` | Gates de qualidade, pacote de entrega (`scripts/empacotar.py`), ferramentas de desenvolvimento e treino do modelo próprio (`scripts/treino/`). Não fazem parte do programa que roda para o usuário. |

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

O diagnóstico pode chamar a IA externa e demorar. Esse trabalho roda em uma thread separada (`asyncio.to_thread` em `servicos/leitura.py`; `run_in_threadpool` na rota `/api/scan-html`), para o servidor continuar atendendo outras requisições. O painel monta as tabelas só com `textContent`, para que nenhum texto vindo da nota seja interpretado como HTML.

## Modelo próprio de classificação

Os itens são classificados por um modelo pequeno, treinado no projeto (`modules/ai_categorizer/modelo_proprio.py`), que roda sem chave e sem internet. A ordem é cache → modelo próprio → plano B por regras, e abaixo do limite de certeza o item vira "Não identificado". A IA externa não classifica itens.

Dados de treino, formato do arquivo, regra do limite de certeza, medição e como retreinar: [`MODELO_IA.md`](MODELO_IA.md). As decisões técnicas do modelo estão na tabela de "Decisões" abaixo.

## Agente de terminal (Fase 5a)

Um agente de IA de terminal (por exemplo, Claude Code ou Antigravity) opera o app pela linha de comando, seguindo a skill `.agents/skills/operar-app-terminal/SKILL.md`. O modelo próprio continua classificando tudo; o agente só revisa o que ficou incerto.

1. `ler-nota --link` faz o mesmo que a leitura por link do painel (`ler_nota_pelo_link` em `servicos/leitura.py`). `ler-nota --exemplo` (exclusivo com `--link`) lê, sem internet, a mesma nota de exemplo do botão do painel (`ler_nota_de_exemplo` em `servicos/nota_exemplo.py`) e grava no `DATABASE_PATH`, para testar `revisar` e `classificar` sem uma nota real.
2. `revisar` lista os itens "Não identificado" e os de certeza da categoria abaixo de `LIMITE_CERTEZA_BAIXA` (`ai_categorizer/schemas.py`, 0,6), um por descrição. É o mesmo critério do selo "baixa" do painel: a API manda `certeza_baixa` em cada item e o JS não guarda o número.
3. `classificar` valida a entrada pelo schema `ClassificacaoAgente` (só categorias e grupos NOVA válidos, sem "Não identificado") e grava, numa transação só, em todos os itens com a mesma descrição e no cache, com origem `agente`. A certeza do modelo é apagada nesses itens, porque deixou de valer. O painel mostra "por um agente" na linha de quem classificou e "Agente" na coluna Certeza.
4. `agente` é a origem de maior prioridade no cache: numa nova leitura do mesmo item, a classificação do agente é reaproveitada, mesmo com um modelo novo.
5. `resumo --mes` devolve os indicadores do painel (`montar_indicadores` em `servicos/periodo.py`) com o texto do código, sem IA externa. O agente conversa com a pessoa a partir desses números e não grava texto no painel.

Toda saída é um schema Pydantic (`agente_cli/schemas.py`) em JSON. Os erros também, com `tipo` e código de saída diferente de zero. Só o `ler-nota --link` usa a internet.

## Indicadores e feedback (Fase 3)

Decisões aprovadas pelo usuário em 2026-12-08 ([plano 005](plans/done/005_2026-12-08_feedback_monitoramento.md)). As referências (Guia Alimentar para a População Brasileira, 2014, e POF 2017-2018 do IBGE), com as tabelas e as fontes, estão em [`pesquisa/002_referencias_feedback.md`](pesquisa/002_referencias_feedback.md). Todas as constantes ficam nomeadas em `modules/indicadores/constantes.py`.

**Camadas:** o `storage` faz as consultas (`agregados.py`: valor por mês, categoria, grupo NOVA e tipo; valor por item no mês; valor por mês e categoria do dia 1 até um dia do mês, para a tendência do mês em andamento); o `indicadores` calcula, só com Python puro; o `ai_categorizer` (`feedback.py`) redige o texto a partir dos indicadores prontos; o `servicos` (`periodo.py`) junta as três partes e o `api_ui` (`rotas_indicadores.py`) só expõe as rotas.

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
| Tendência do mês em andamento | **Mesmo período, sem veredito.** Mês em andamento compara o gasto do dia 1 até hoje (inclusive) com a média do gasto do dia 1 até o mesmo dia nos meses anteriores com notas, no total e por categoria; se um mês anterior tem menos dias que o dia de hoje (dia 31 contra fevereiro), ele entra inteiro. O `storage` faz a consulta (`consultar_gastos_ate_o_dia`); o `indicadores` só soma. A resposta marca `em_andamento: true` e `ate_o_dia`, e só descreve: `variacao_valor` e `variacao_percentual` nulos e `maiores_altas` vazia; o texto diz "até o dia N, as compras somam X; nos meses anteriores, até o dia N, a média foi Y" e o cartão mostra os dois valores em cor neutra. **Veredito só em mês fechado:** gasto real do mês contra a média dos meses inteiros, com variação, percentual e maiores altas. **Motivo:** as compras de mercado vêm em blocos (um rancho grande e compras menores), então a projeção linear (gasto ÷ dias passados × dias do mês) superestima muito: uma compra de R$ 61,90 no dia 5 virava "R$ 239,86, 369% acima" no dia 8. Sem projeção, a tendência aparece desde o primeiro dia. A tendência dos ultraprocessados é percentual e não muda | — |
| Projeção da meta | É o único lugar com projeção, marcada como estimativa ("no ritmo atual", "se o ritmo continuar"). Mês em andamento: gasto ÷ dias passados × dias do mês. Mês fechado: o próprio gasto. Mês futuro: sem projeção. Com menos de 7 dias, o texto cita só a parte usada, sem a projeção | `MINIMO_DIAS_PROJECAO_META` |
| Parte da renda | Gasto do mês ÷ renda, comparado com a coluna "alimentação em casa na despesa total" da POF (calculada pelo projeto, ver pesquisa 002). A classe vem da renda em salários mínimos: até 2 SM, mais de 25 SM ou, entre elas, a média nacional, sem interpolar | `SALARIO_MINIMO_REFERENCIA`, `ANO_SALARIO_MINIMO_REFERENCIA`, `REFERENCIA_POF_*` |

**Limites que o painel mostra** (em `limites`; o texto não os repete): o resumo avalia a qualidade das compras da casa pelo valor gasto, não o que cada pessoa come; é uma orientação geral e não substitui um nutricionista. A referência da POF é contexto, não régua: o denominador dela é a despesa total, não a renda, e inclui refeições fora de casa.

**Perfil da casa:** tabela `perfil_casa` com uma linha só (`id = 1`), criada também em bancos antigos na inicialização. Campos opcionais: renda mensal, pessoas (um número) ou adultos e crianças (não os dois), meta mensal. Renda e meta precisam ser maiores que zero; as rotas recusam valores inválidos com 422.

**Texto de feedback:** montado pelo código, só com os números dos indicadores, e curto, porque os cartões do painel já mostram os números. Período (no máximo duas frases curtas): não repete os números dos cartões e cita categorias, nunca a descrição crua dos itens da nota. A primeira diz o que mudou e o que puxou a diferença; a segunda é, com perfil, a da meta e da renda sem os percentuais dos cartões ("no ritmo atual, o mês passaria da meta, e a parte da renda no mercado está abaixo da referência do IBGE") e, sem perfil, a dos ultraprocessados. A primeira frase compara o gasto com a média dos meses anteriores (ou do mês anterior, se só há um): no mês em andamento, o mesmo período, só descrito ("Até o dia 8, você gastou 12% a mais que nos meses anteriores no mesmo período"); no mês fechado, o mês inteiro, com veredito ("Novembro de 2026 fechou 74% acima da média dos meses anteriores"). Abaixo de 3% de diferença, "quase o mesmo". Ela cita a categoria de maior variação absoluta em reais (fora "Não identificado"), com o valor atual e a média, só se a variação for de pelo menos R$ 10,00 (`MINIMO_VARIACAO_CATEGORIA`). A frase dos ultraprocessados diz como mudou a parte deles nos alimentos ("caíram de 39,7% para 9,6%"; abaixo de 2 pontos, "ficou estável"; sem alimentos identificados, não aparece). Sem comparação possível (sem meses anteriores, ou sem compras no mesmo período deles), não gasta frase dizendo isso: vai direto à categoria que mais pesou e à categoria em que os ultraprocessados mais pesaram. O percentual da diferença é calculado em Python. Nota: uma frase curta que interpreta, sem repetir os números da faixa de destaques (total, itens, maior categoria, percentual de ultraprocessados, item de maior valor) e sem a descrição dos itens: faixa alta ou de atenção com as categorias que puxaram os ultraprocessados (até duas, com ao menos 25% do valor deles: "A parte de ultraprocessados ficou alta, puxada por Carnes e Proteínas e por Lanches e Doces."), faixa boa ("ficou baixa, e o pouco que houve veio de Bebidas" ou "Nenhum alimento desta nota é ultraprocessado."), nota sem alimentos, alimentos não identificados, nota de um item só; com itens "Não identificado", uma segunda frase curta diz quantos ficaram fora da conta. A frase da nota é sempre do código: a IA externa não a reescreve. Com a IA externa configurada, ela reescreve o texto do período no mesmo tamanho e com o mesmo foco, sem trocar a direção da mudança (prompt em `prompts.py`, versão `VERSAO_PROMPT_REESCRITA` na chave do cache, trocada junto com o texto novo; saída JSON validada por `TextoReescritoIA`); a reescrita é descartada se trouxer algum número que não está no texto do código. Sem configuração ou com falha, fica o texto do código.

**IA externa (cliente único, padrão compatível com a OpenAI):** `feedback.py` chama `POST {IA_BASE_URL}/chat/completions` com `httpx` (sem biblioteca do fornecedor), `Authorization: Bearer {IA_API_KEY}` e `model = IA_MODELO`. Qualquer serviço desse padrão funciona só pelo `.env`; o Gemini, pelo endpoint compatível do Google (`https://generativelanguage.googleapis.com/v1beta/openai`), é um exemplo do `.env.example`. Não há serviço padrão: sem uma das três variáveis (ou com a chave de exemplo `sua_chave_aqui`), nada é chamado. O pedido usa `response_format` do tipo `json_schema` com o schema de `TextoReescritoIA` (`strict: false`, porque nem todo serviço aceita os limites de tamanho do schema no modo estrito); a resposta é validada pelo Pydantic em duas etapas: o envelope (`RespostaChatIA`, `choices[0].message.content`) e o conteúdo (`TextoReescritoIA.model_validate_json`). Tempo limite de 20 s (`TEMPO_LIMITE_IA`). Qualquer falha (rede, status de erro, JSON fora do schema, número inventado) devolve `None` e fica o texto do código.

**Quando a IA externa é chamada:** no período, só no `GET /api/indicadores` do banco real. A simulação (`POST /api/indicadores/simular`) e os dados de exemplo usam sempre o texto do código. O texto reescrito fica na tabela `cache_texto_ia` (`modules/storage/textos_ia.py`), com chave = SHA-256 do que vai no prompt (texto do código e indicadores, em JSON com chaves ordenadas), da versão do prompt (`VERSAO_PROMPT_REESCRITA`), da URL base (`IA_BASE_URL`) e do modelo (`IA_MODELO`): trocar de serviço gera um texto novo. Os mesmos números não chamam a IA externa de novo; nota nova ou perfil alterado mudam o hash e a reescrita é refeita. Falha ou resposta recusada não é guardada. A tabela guarda no máximo 200 textos (os mais antigos saem). A frase da nota não passa pela IA externa. Ela é gravada em `diagnostico_ia` ao ler a nota, mas o painel não usa esse campo: o detalhe da nota (`modules/servicos/detalhe_nota.py`) recalcula a faixa de destaques e a frase dos itens guardados a cada leitura, então as notas antigas, com o texto longo de antes, também mostram a frase nova, sem migração e sem inventar nada.

**Privacidade:** os schemas dos indicadores não guardam a renda em reais, só o percentual; por isso a renda nunca chega ao prompt (teste `test_renda_em_reais_nunca_vai_no_prompt`).

### Rotas

| Rota | Faz |
|---|---|
| `GET /api/perfil` | Perfil salvo (`salvo: false` e campos vazios se nunca foi salvo) |
| `PUT /api/perfil` | Salva o perfil (substitui o anterior) |
| `GET /api/indicadores?mes=AAAA-MM` | Indicadores e feedback do mês (sem `mes`, o mês atual), com o perfil salvo |
| `POST /api/indicadores/simular?mes=AAAA-MM` | O mesmo, com o perfil enviado no corpo, sem salvar |
| `POST /api/exemplos` | Recria o banco de exemplo com as notas sintéticas (até o mês atual e os 3 anteriores) |
| `POST /api/exemplos/ler-nota` | Só com `X-Dados-Exemplo: 1` (sem ele, 404): lê a página da SEFAZ simulada (`modules/servicos/exemplos/nota_sefaz_exemplo.html`, por `servicos.ler_nota_de_exemplo`) pelo parser do `qr_sefaz`, classifica e grava só no banco de exemplo, com a data de hoje; a segunda leitura devolve `duplicada: true` |

As respostas com uma nota (`/api/scan`, `/api/scan-html`, `/api/exemplos/ler-nota` e `GET /api/receipts/{chave}`) trazem o detalhe da nota: os itens do maior para o menor valor, `destaques` (`DestaquesNota`, calculado em `modules/indicadores`: quantidade de itens, soma dos itens, maior categoria com o percentual do valor, percentual e faixa dos ultraprocessados, item de maior valor, ultraprocessados por categoria, itens não identificados), `frase` (a frase da nota, recalculada) e `procedencia` (`ContagemProcedencia`: quantos itens cada origem classificou e quantos vieram do cache). Os itens, só para leitura, a procedência da classificação: `origem_classificacao` (`modelo_proprio`, `regras`, `ia_externa` ou `agente`), `classificacao_do_cache` (se veio do cache), `certeza_categoria` e `certeza_nova` (do modelo próprio; `null` nas regras e em itens gravados antes desta versão). A procedência fica em colunas de `itens_nota`, e a certeza também em `cache_classificacao`, para o item reaproveitado do cache manter a certeza; bancos antigos ganham as colunas na abertura (`_migrar`). A regra de classificação não muda.

A resposta dos indicadores traz também `serie_mensal` (total dos itens e parte de ultraprocessados de cada mês com notas, até o mês escolhido, no máximo 12), usada no gráfico de tendência.

### Painel

O painel (`modules/api_ui/static/`) é uma página só, sem framework, sem etapa de build e sem CDN; todo texto vindo da API entra por `textContent`.

**Telas.** Três áreas, trocadas pelo hash do endereço (`#resumo`, `#notas`, `#perfil`) sem recarregar a página; o voltar do navegador funciona (`navegacao.js`). O botão "Ler nota" do cabeçalho leva a Notas e some dentro dela (`body[data-area]`). Sem notas, a tela vazia diz o que o app faz (lê a nota, classifica com o modelo próprio, sem internet e sem chave) e oferece ler a primeira nota ou ver com dados de exemplo.
- **Resumo** (principal), em camadas: no topo, o título do mês, o seletor de mês, o texto do resumo como parágrafo de abertura e quatro números (gasto no mês com a média do mesmo período, essenciais, ultraprocessados com a faixa, frutas e verduras). Os quatro cartões da faixa (a mesma da nota lida) têm o mesmo desenho e o mesmo espaço interno, inclusive o primeiro: rótulo, número e detalhe. Cada cartão é um subgrid de quatro linhas da grade da faixa, então os números de uma mesma linha ficam sempre na mesma altura. O selo da faixa dos ultraprocessados vai na linha do rótulo, à direita, quando a faixa tem duas colunas e 640px ou mais (tablet); com quatro colunas ou no celular, o cartão é estreito e o selo vai embaixo do detalhe, nunca entre o rótulo e o número. A faixa "Com o perfil da casa" usa o mesmo componente (cartões `.numero` em `.numeros`, três colunas e uma no celular; a barra da meta ocupa a linha entre o número e o detalhe); na área Perfil, os mesmos itens aparecem em lista. O texto de ajuda "?" aberto é posicionado por `ajuda.js`: alinhado à direita do "?" quando ele está na metade direita da tela, deslocado para dentro se ainda passar da borda, com largura máxima da janela menos as margens. O seletor de mês é compacto, ao lado do título (o rótulo "Mês" fica só para leitores de tela). As legendas dos cartões são curtas, de uma linha ("Média: R$ 159,73", "Dispensáveis: R$ 9,50"); sem média (sem meses anteriores ou média zero), o cartão do gasto diz "Primeiro mês com notas", "Sem notas nos 3 meses anteriores" ou "Nada até o dia N nos meses anteriores", sem marcador; as legendas dizem de quê é a média ("Média dos meses anteriores: 15,5%") e o essencial mostra a outra parte em percentual ("Dispensáveis: 30,7% do gasto"). Abaixo do texto de abertura, uma linha diz quem o redigiu, pelo `feedback.origem` ("Texto montado pelo app a partir dos números." ou "Texto reescrito pela IA externa a partir dos números do app."). Abaixo, quatro seções, abertas por padrão no computador e recolhidas no celular (o mesmo ponto de corte do CSS, 720px): para onde vai o dinheiro (uma barra por categoria), processamento dos alimentos (barra NOVA, legenda e os ultraprocessados que mais pesaram), gasto por mês (Chart.js) e maiores gastos. O cabeçalho de cada seção tem o `<h2>` com o botão (`aria-expanded`, `aria-controls`, só o título), a linha do escopo ("Quanto foi para cada categoria neste mês", "Divisão do valor gasto em alimentos pela classificação NOVA", "Total das notas de cada mês", "Os 5 itens de maior valor no mês"), uma prévia calculada dos dados (`previas.js`, por exemplo "Carnes e Proteínas lidera, com 33% (R$ 58,78)", ligada ao botão por `aria-describedby`), e a seta. No computador, o cabeçalho tem fundo de apoio (`--cor-fundo-apoio`), que mostra que é clicável. O botão cobre o cabeçalho inteiro por um `::after`, e o "?" da NOVA, na linha do escopo, fica por cima dele, fora do botão. No celular, a prévia ocupa até duas linhas, com o número que importa no começo, cortada com reticências (o texto completo fica no `title` e na descrição do botão), e substitui o escopo enquanto a seção está fechada. O conteúdo aberto tem recuo e espaço no fim; os subtítulos internos são menores, em cor secundária e separados da lista de cima. Clique, toque, Enter ou espaço abrem e fecham; o `localStorage` (`nfce-camadas-abertas`) guarda quais ficam abertas depois que a pessoa abre ou fecha alguma (antes disso vale o padrão da tela), e um botão "Abrir tudo"/"Recolher tudo" vale para as seções visíveis (`camadas.js`). Ao abrir "Gasto por mês", o gráfico é redesenhado, porque o canvas oculto tem tamanho zero; ele ocupa a largura do conteúdo e acompanha o tamanho da janela; as barras têm largura máxima (`--largura-maxima-barra-grafico`), para poucos meses não virarem blocos. O contorno de foco aparece só pelo teclado (`:focus-visible`). A seta gira com transição, desligada com `prefers-reduced-motion`. O topo mostra só o mês; o total de todas as notas fica em Notas. Com perfil salvo, uma faixa com gasto por pessoa, meta usada e parte da renda; com o perfil vazio, só o convite para preenchê-lo. As listas das seções (categorias, ultraprocessados que mais pesaram, maiores gastos e maiores altas) ficam na mesma caixa com contorno das Notas, com o título, o escopo e o "?" fora dela; ultraprocessados, maiores gastos e altas usam o item em bloco das Notas (nome e valor na linha 1; categoria ou média anterior na linha 2). O gráfico do gasto por mês fica sem caixa.
- **Notas**: ler a nota em abas ("Colar link", "Enviar foto" com o botão "Escolher foto" em português, "Usar a câmera"), a nota lida e o histórico, em que cada nota é uma linha e o texto dela só abre ao clicar (`<details>`); no rodapé, só "Descontos: R$ X" (ou "Acréscimos"). O detalhe da nota (`nota_lida.js`) é o mesmo na nota lida e no histórico (ao abrir uma nota, ele é buscado uma vez em `GET /api/receipts/{chave}`): uma faixa de destaques no visual dos quatro números do Resumo (total e número de itens; maior categoria com o percentual do valor; ultraprocessados com o selo da faixa; item de maior valor, com o nome em tamanho de detalhe), a frase da nota no tamanho e na fonte do texto de abertura do Resumo, uma linha de procedência ("15 itens classificados pelo modelo próprio, todos já vistos antes (cache)", no modo de exemplo "já vistos nas outras notas de exemplo (cache)", ou "12 pelo modelo próprio, 3 pelo plano B por regras") e a tabela dos itens, do maior para o menor valor, com a quantidade com vírgula decimal e unidade minúscula ("3,652 kg"), a categoria ("Não identificado" com "O modelo não teve certeza"), um selo da NOVA com a cor do grupo e o nome curto ("In natura", "Ingrediente", "Processado", "Ultraprocessado") e a coluna "Certeza" (só o percentual; abaixo de 60%, um selo "52% · baixa"; a origem aparece só no item que foge da maioria). A nota lida é um bloco só (título, destaques, frase, procedência e itens), com mais espaço antes do histórico. As duas listas (itens da nota e histórico) ficam numa caixa com borda fina, cantos levemente arredondados e fundo `--cor-superficie`. A caixa é um container CSS (`@container lista`): abaixo de 760px de largura da caixa (celular, tablet, notebook pequeno ou janela estreita), a tabela de 6 colunas vira um bloco por item, com desenho fixo por grid: nome e valor; quantidade e categoria; selo da NOVA e certeza. Cada linha da tabela já é um `.item-bloco` (o mesmo componente das listas do Resumo); com a caixa de 761px ou mais, `notas.css` a devolve ao desenho de linha de tabela. No celular (até 720px), a lista mostra os 5 itens de maior valor e um botão "Ver os N itens"/"Mostrar menos"; no computador, todos. A faixa de quatro números (do Resumo e da nota) vira 2x2 abaixo de 980px. Nos dados de exemplo, as abas dão lugar ao botão "Ler uma nota de exemplo", e a única faixa de aviso é a dos dados de exemplo.
- **Perfil da casa**: formulário à esquerda ("Adultos e crianças" ou "Só o total"), resultado à direita; "Simular sem salvar" mostra o resultado só nessa área, com aviso de que nada foi salvo, e "Salvar perfil" grava e atualiza o Resumo.

Ao abrir, o Resumo mostra o mês atual ou, se ele não tem notas, o último mês com notas. Indicadores que vêm `null` não aparecem. Os termos que geram dúvida (classificação NOVA, essenciais, faixa dos ultraprocessados) têm um "?" (`ajuda.js`): botão real com `aria-expanded`, só um aberto por vez, fecha ao clicar fora e com Esc.

**CSS.** Organizado por função, cada arquivo com no máximo 300 linhas: `tokens.css` é a única fonte de cores, fontes, escala de tamanhos, espaçamentos, bordas, raios e sombras (variáveis CSS); `fontes.css` declara as fontes locais; `base.css` tem o reset, o cabeçalho, a navegação e as áreas; `componentes.css`, o que se repete (botões, campos, abas, avisos, ajuda, selos, barras, tabela, a caixa das listas `.caixa-lista` e o item em bloco `.item-bloco`, com as células `.item-nome`, `.item-valor`, `.item-detalhe`, `.item-detalhe-extra`, `.item-selo` e `.item-selo-extra`, usados pelas listas das Notas e do Resumo); `resumo.css`, `notas.css` e `perfil.css`, o que é de cada área; `camadas.css`, as seções recolhíveis do Resumo. Nomes de classe em português. Textos de apoio com no mínimo 14px no computador (`--texto-pequeno`). O gráfico (`graficos.js`) lê as cores, a fonte e os tamanhos das variáveis com `getComputedStyle`. `tests/test_interface_estilo.py` falha se aparecer cor fora de `tokens.css` ou medida fixa em fonte, margem, espaçamento, borda ou raio.

**Visual ("papel e tinta").** Fundo de papel, texto em tinta escura, destaque azul-tinta; sem cartões com borda: as seções se separam por espaço, linhas finas e títulos com serifa. Serifa (Source Serif 4) só em títulos, no parágrafo de abertura e nos números grandes; o resto em sem serifa (Source Sans 3), mais legível no celular. Números com `tabular-nums`. As fontes ficam em `static/vendor/fontes/` (SIL OFL 1.1); sem elas, o navegador usa Georgia e a fonte do sistema. No celular, coluna única e o menu logo abaixo do cabeçalho.

**Um tema só.** O painel tem só o tema "papel e tinta"; o tema de contraste foi retirado (com o botão, os scripts e a fonte Archivo) para a interface ter uma identidade só. Dele ficaram o fundo de apoio nos cabeçalhos das seções e as cores NOVA mais separadas: verde médio para in natura, âmbar claro para processado e vinho escuro para ultraprocessado, com diferença clara de luminosidade entre os três (teste confere). O selo de "atenção" usa laranja, diferente do âmbar da faixa de dados de exemplo.

**Cores de status.** Só onde há critério: a faixa dos ultraprocessados tem um marcador com cor por faixa (`--cor-status-bom`, `--cor-status-atencao`, `--cor-status-alto`) e o nome da faixa ao lado; a comparação do gasto com a média tem um marcador neutro ("▲ acima da média" ou "▼ abaixo da média"), sem vermelho nem verde, porque gastar mais não é erro. No mês em andamento, o marcador compara o gasto do dia 1 até hoje com a média do mesmo período, que já vêm do servidor; no mês fechado, usa a variação calculada pelo servidor. Essenciais e frutas e verduras ficam sem cor, porque não há faixa de referência. Os números grandes ficam na cor do texto; a cor vai só no marcador.

### Dados de exemplo

Banco separado (`DATABASE_EXEMPLO_PATH`, ou `exemplo.db` ao lado do banco real), nunca o mesmo arquivo do banco real (`BancoExemploInvalido`). O `storage` escolhe o banco por uma `ContextVar` (`usar_banco_exemplo()`); o `api_ui` liga essa variável num middleware ASGI quando a requisição traz o cabeçalho `X-Dados-Exemplo: 1`. O painel guarda o modo de exemplo no `sessionStorage` (só aquela aba) e manda o cabeçalho em todas as chamadas. As notas de exemplo (`modules/api_ui/exemplos/notas_exemplo.json`) usam itens das fixtures com mercados fictícios e datas relativas a hoje; são classificadas pelo classificador local e o texto de cada nota é o do código, sem IA externa. No modo de exemplo, a leitura real (`/api/scan`) não aparece no painel; no lugar dela, `POST /api/exemplos/ler-nota` lê uma página da SEFAZ simulada (cópia anonimizada da fixture `nfce_rs_15_itens.html`, com mercado, CNPJ e endereço fictícios) pelo mesmo parser e classificador e grava só no `exemplo.db`. A rota só orquestra (`servicos.ler_nota_de_exemplo`, a mesma função do `ler-nota --exemplo` do agente de terminal); o parser fica no `qr_sefaz`. As notas sintéticas usam as mesmas descrições da nota de exemplo e são classificadas ao preparar o banco, então na primeira leitura da nota de exemplo os itens já vêm do cache; no modo de exemplo, a linha de procedência diz "já vistos nas outras notas de exemplo (cache)". O banco de exemplo é recriado a cada entrada em "Ver com dados de exemplo" e a cada abertura da página no modo de exemplo (as datas acompanham o dia de hoje), então a nota de exemplo lida não fica de uma vez para outra.

## Qualidade e gates

| Nível | Quando roda | O que roda |
|---|---|---|
| Gate 1 | pre-commit (`.githooks/pre-commit`) | Verificações de arquivo, `ruff` e testes rápidos dos módulos alterados; avisos que não bloqueiam: rodar `scripts/dev/capturar_readme.py` quando `static/` muda e a captura do README não, links quebrados nos `.md` alterados e arquivo alterado fora do `MAPA_TESTES` |
| Gate 2 | CI a cada push, em `windows-latest` e `ubuntu-latest` | O mesmo no repositório inteiro, com todos os testes rápidos, e as verificações da documentação: `INDEX.md` completo, links relativos dos `.md`, testes citados no contrato, variáveis no `.env.example`, `MAPA_TESTES` completo e planos coerentes com o roadmap |
| Gate 3 | CI em PR para `main`, ou manual | Testes marcados como `lento` (auditoria da interface, captura do README, comparação de detectores, medição do modelo próprio real) |

O mapa módulo → testes fica em `scripts/gates.py`. O servidor de demonstração, a auditoria da interface e a captura do README (`capturar_readme.py`, sob demanda, nunca no pre-commit) ficam em `scripts/dev/` e simulam a SEFAZ com as fixtures, sem internet.

## Decisões

| Decisão | Motivo |
|---|---|
| Python + FastAPI + SQLite em um único processo | O avaliador roda o projeto a partir do `.zip` com um comando, sem contas nem serviços externos. |
| `gasto_total` do `/api/analytics` é o valor pago; a diferença para a soma dos itens aparece em `descontos_acrescimos` | O valor pago (total da nota) inclui descontos e acréscimos que os itens não mostram; assim total pago = soma das categorias + `descontos_acrescimos` e os números fecham. |
| Cada salto de redirecionamento da SEFAZ é validado (`httpx` com gancho de requisição) | Validar só o destino final deixaria uma requisição sair para um domínio fora de `.gov.br` no meio do caminho. |
| `/api/scan-html` só com `MODO_DEMONSTRACAO=1` | A rota grava qualquer HTML no banco; fica restrita à demonstração e aos testes. |
| Dados de exemplo escolhidos por cabeçalho e `ContextVar`, não por rotas próprias | As mesmas rotas e telas servem aos dois bancos; sem o cabeçalho, nada muda, e o banco de exemplo nunca é o real. O modo fica só na aba (`sessionStorage`), sem estado no servidor. |
| `Chart.js` e `html5-qrcode` dentro do projeto (`static/vendor/`) | O painel funciona sem internet e sem depender de CDN; as licenças (MIT e Apache 2.0) vão junto. |
| Fontes Source Serif 4 e Source Sans 3 dentro do projeto (`static/vendor/fontes/`), só o recorte latino em woff2 | Mesmo motivo: nada vem da internet; a licença (SIL OFL 1.1) vai junto. |
| Cores e tamanhos só pelas variáveis de `static/tokens.css` | Uma fonte única para o visual; trocar a paleta é mudar um arquivo. Um teste confere. |
| Um tema só | Uma identidade visual só, sem CSS duplicado nem variáveis por tema. |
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
| DESCMERC testada e fora do treino (2026-12-08) | Diminuiu os erros de categoria, mas o ganho de acertos no conjunto de avaliação ficou abaixo de 1 ponto e o grupo NOVA piorou um pouco. O script, o mapa NCM e o experimento ficam em `scripts/treino/` para repetir com mais notas reais. |
| Itens reais de notas, anonimizados, como conjunto de avaliação | Mede o modelo no texto real da NFC-e, não no texto gerado para o treino. |
| Limite de certeza: o de maior saldo (acertos menos erros), com piso de 80% de acerto da categoria | Só o maior saldo podia derrubar o acerto abaixo de 80%; só o piso deixava 19% dos itens sem classificação (decisão do usuário, 2026-12-08). |
| Abaixo do limite de certeza, "Não identificado" sem cair nas regras | Melhor admitir a dúvida do que um palpite das regras. |
| A IA externa não classifica itens | O modelo próprio é a IA principal; a IA externa fica opcional, só para o texto (Fase 4). |
| Cache com origem e versão | Classificações antigas ou de um classificador mais fraco não escondem um modelo novo. |
| Agente de terminal revisa só os itens incertos, por um módulo próprio (`agente_cli`), sem `MODO_IA` | O painel nunca fica com itens pendentes e o app funciona igual sem agente (decisão do usuário, 2026-12-08). |
| Orquestração comum do painel e do agente em `modules/servicos/`; as interfaces não importam uma à outra | Cada interface muda sem quebrar a outra; o serviço não fala HTTP e cada interface traduz os erros de domínio (Fase 5b; `test_interfaces_nao_importam_uma_a_outra`). |
| O limite da certeza baixa fica no Python e a API manda `certeza_baixa` ao painel | Um número só para o selo do painel e para a lista do agente. |
| A classificação do agente é recusada inteira se um item estiver errado | O agente corrige e reenvia; nunca fica uma revisão gravada pela metade. |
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

As próximas fases e o que cada uma muda estão no [`ROADMAP.md`](ROADMAP.md). Este documento é atualizado quando cada fase é concluída.

## Arquitetura anterior (descontinuada)

O primeiro desenho era serverless: frontend no GitLab Pages, backend em Google Apps Script (`UrlFetchApp` para contornar CORS) e Google Sheets como banco. Foi abandonado porque a SEFAZ bloqueava as requisições vindas da nuvem do Google e porque o projeto dependeria de infraestrutura fora do `.zip`.
