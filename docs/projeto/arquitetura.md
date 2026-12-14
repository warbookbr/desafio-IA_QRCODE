# Arquitetura da Solução

Como o app está montado hoje e por quê. O que ainda é plano fica no [roadmap](roadmap.md); os detalhes de implementação ficam no código e nos testes ([`contrato.md`](contrato.md)).

## Visão geral

Monólito modular em Python 3.11+ com FastAPI, Pydantic e SQLite. A API e o painel saem da mesma porta, e o app roda com um comando (`python main.py`), sem Docker e sem serviço externo obrigatório.

| Módulo | Responsabilidade |
|---|---|
| `modules/qr_sefaz/` | Decodifica o QR Code (OpenCV), valida o link (só `.gov.br`) e extrai a nota da página da SEFAZ (`httpx`, BeautifulSoup). |
| `modules/ai_categorizer/` | Classifica os itens (categoria de gasto e grupo NOVA) com o modelo próprio, com plano B por regras; redige o texto do feedback. |
| `modules/indicadores/` | Calcula os indicadores financeiros e nutricionais em Python puro, sem banco, rede nem IA. |
| `modules/storage/` | SQLite local: notas, itens, cache de classificações, agregados, perfil da casa e cache dos textos da IA externa. |
| `modules/servicos/` | Orquestração comum ao painel e ao agente de terminal (ler a nota, detalhar, indicadores do mês). Não fala HTTP. |
| `modules/api_ui/` | Rotas REST (listadas em `/docs`) e painel web (`static/`). Só orquestra. |
| `modules/agente_cli/` | Linha de comando para um agente de IA de terminal, com saída em JSON. Só orquestra. |
| `tests/` | Testes dos requisitos, sem internet (SEFAZ e IA simuladas). |
| `scripts/` | Gates, pacote de entrega, ferramentas de desenvolvimento e treino do modelo. Não rodam para o usuário. |

## Fluxo de uma nota

1. **QR Code.** Pela câmera, o navegador lê o código (`html5-qrcode`) e manda o link. Pela foto, o servidor lê no máximo 20 MB (acima disso responde 413; com `Content-Length` maior, antes de ler o corpo), confere a largura e a altura no cabeçalho antes de abrir a imagem (recusa acima de 12000 px de lado ou 60 megapixels, e a mensagem diz qual limite estourou) e decodifica fora do laço de eventos. Ele tenta primeiro o `WeChatQRCode` do OpenCV, com dois modelos pequenos de rede neural (cerca de 1 MB), e depois o `QRCodeDetector`. Sempre dá para colar o link. Texto colado que não é link e link malformado (caractere de controle, endereço que não se lê) viram erro claro.
2. **SEFAZ.** O link é validado e a página é buscada no próprio servidor, com teto de 5 MB na resposta. Item sem valor ou com quantidade zero recusa a nota, em vez de inventar o número. O leitor entende o leiaute nacional do DANFE em HTML, verificado no RS e em GO. Em GO a página do QR Code é uma casca, e a nota vem de uma segunda rota na mesma sessão. Leiaute desconhecido, nota cancelada ou denegada e SEFAZ fora do ar viram erro claro, sem inventar dados ([pesquisa 003](../pesquisa/003_2026-12-09_leiautes_nfce_estados.md)).
3. **Repetida.** Se a chave de 44 dígitos já está no banco, a SEFAZ não é consultada de novo. Duas leituras simultâneas da mesma nota gravam uma só: a segunda recebe a já gravada, como repetida.
4. **Classificação.** Cada item passa pelo cache; só os novos vão para o modelo próprio. Abaixo do limite de certeza, o item vira "Não identificado" e não vai para o cache.
5. **Indicadores e texto.** O `indicadores` calcula somas e percentuais; o texto só descreve esses números.
6. **Gravação.** Nota, itens e classificações vão para o SQLite.

O diagnóstico pode chamar a IA externa e demorar, por isso roda em outra thread e o servidor continua atendendo. O painel monta tudo com `textContent`, para nenhum texto da nota virar HTML.

## Modelo próprio de classificação

Um modelo pequeno, treinado no projeto, classifica os itens sem chave e sem internet. A ordem é cache → modelo próprio → plano B por regras, e as regras só entram se o modelo não carregar. A IA externa não classifica itens. Dados de treino, limite de certeza, medição e como retreinar estão em [`modelo_ia.md`](../guias/modelo_ia.md).

## Agente de terminal

Um agente de IA de terminal (Claude Code, Antigravity) opera o app por `python -m modules.agente_cli`, seguindo a skill `.agents/skills/operar-app-terminal/SKILL.md`. O modelo próprio continua classificando tudo; o agente só revisa o que ficou incerto.

- `ler-nota` faz o mesmo que a leitura do painel; com `--exemplo`, lê a nota de exemplo sem internet.
- `revisar` lista os itens "Não identificado" e os de certeza abaixo de 60%, o mesmo critério do selo "baixa" do painel.
- `classificar` grava a revisão com origem `agente`, a de maior prioridade no cache, e recusa a entrada inteira se um item estiver errado.
- `resumo` devolve os indicadores do painel com o texto do código, sem IA externa.

Toda saída, inclusive de erro, é um schema Pydantic em JSON.

## Indicadores e feedback

Decisões aprovadas em 2026-12-08 ([plano 005](../planos/concluidos/005_2026-12-08_feedback_monitoramento.md)); fontes na [pesquisa 002](../pesquisa/002_2026-12-08_referencias_feedback.md). As constantes ficam em `modules/indicadores/constantes.py`.

A base dos valores é a soma dos itens, não o valor pago: descontos e acréscimos ficam fora dos indicadores.

| Decisão | Valor e motivo |
|---|---|
| Essenciais | Alimentação Básica, Hortifruti, Carnes e Proteínas, Laticínios e Padaria, Limpeza e Higiene e as bebidas in natura (água, café, erva-mate). |
| Dispensáveis e à parte | Lanches e Doces e as demais Bebidas são dispensáveis; Utilidades e Outros e "Não identificado" ficam à parte. |
| Base nutricional | Só os alimentos com grupo NOVA identificado; o valor sem classificação é informado separado. |
| Faixas de ultraprocessados | Até 20% bom, até 40% atenção, acima disso alto. Escolha do projeto: o Guia Alimentar não fixa percentuais. |
| Peso por pessoa | Adulto 1, criança 0,5. |
| Tendência | Média dos até 3 meses anteriores que têm notas. |
| Mês em andamento | Compara o mesmo período (dia 1 até hoje), sem veredito e sem projeção. Compras de mercado vêm em blocos, e a projeção linear exagerava: R$ 61,90 no dia 5 virava "369% acima" no dia 8. Veredito só em mês fechado. |
| Meta | Único lugar com projeção, marcada como estimativa. |
| Parte da renda | Comparada com a POF 2017-2018 pela classe de renda em salários mínimos. É contexto, não régua: a POF divide pela despesa total, não pela renda. |

**Texto.** O código monta o texto só com os números, e curto, porque os cartões já mostram os valores. O do período tem até duas frases: o que mudou e o que puxou a diferença, e depois a meta e a renda (com perfil) ou os ultraprocessados (sem perfil). A frase da nota interpreta a compra sem repetir os destaques e é sempre do código.

**IA externa.** Opcional, por qualquer serviço compatível com a OpenAI (`IA_BASE_URL`, `IA_API_KEY`, `IA_MODELO`), chamado com `httpx`, sem biblioteca do fornecedor. Ela só reescreve o texto do período salvo. A resposta é validada por Pydantic e descartada se trouxer um número que não está no texto do código, deixar de fora um número dele, passar de 1,5 vez o tamanho dele (mais 40 caracteres), escrever número por extenso ou usar termo de julgamento que ele não usa ("ótimo", "excelente", "preocupante", "altíssimo", "passou"..., com as flexões). Palavras neutras de comparação ("acima", "alta", "muito próximo") são aceitas. Sem configuração ou com qualquer falha, fica o texto do código.

**Cache da reescrita.** A chave é o hash do texto, do contexto enviado, da versão do prompt, da URL e do modelo. Os mesmos números não chamam a IA de novo. A reescrita recusada na conferência também fica guardada (como recusa), para não chamar a IA a cada abertura do Resumo; falha de rede não é guardada. Simulação e dados de exemplo nunca chamam a IA.

**Privacidade.** O prompt leva só o texto do código e o `ContextoReescritaIA` (`ai_categorizer/schemas.py`): o mês, se está em andamento, se há comparação e com quantos meses, a direção do gasto e dos ultraprocessados, o percentual de ultraprocessados e se o perfil tem meta e renda (só sim ou não). Não vão os nomes dos itens, o gasto total, a meta, as pessoas da casa nem o percentual da renda, que junto com o gasto daria a renda. Há teste que procura esses dados no prompt.

**Detalhe da nota.** Destaques, frase e procedência são recalculados dos itens guardados a cada leitura. Assim as notas antigas mostram o texto atual sem migração.

## Painel

Uma página só em HTML, CSS e JavaScript, sem framework, sem build e sem CDN. Três áreas: Resumo (texto do mês, quatro números e seções recolhíveis), Notas (leitura, nota lida e histórico) e Perfil da casa (com simulação sem salvar).

- **Acessibilidade e celular.** As seções do Resumo são botões com `aria-expanded`, abertas no computador e recolhidas no celular. As listas viram blocos quando a caixa fica estreita. A auditoria (`scripts/dev/auditar_interface.py`) confere desktop, tablet e celular.
- **Visual.** Um tema só ("papel e tinta"), com serifa nos títulos e sem serifa no texto. Cores, fontes e espaços vêm só das variáveis de `static/tokens.css`, e um teste confere.
- **Cores de status só onde há critério.** A faixa dos ultraprocessados tem cor; a comparação do gasto com a média usa um marcador neutro, porque gastar mais não é erro.

## Dados de exemplo

"Ver com dados de exemplo" usa um banco separado (`exemplo.db`), que nunca pode ser o banco real. O painel manda o cabeçalho `X-Dados-Exemplo: 1`, e o `storage` escolhe o banco por uma `ContextVar`. O modo vale só na aba (`sessionStorage`).

As notas sintéticas usam itens de notas reais, com mercados fictícios e datas relativas a hoje. "Ler uma nota de exemplo" lê uma página da SEFAZ simulada (nota real do RS anonimizada) pelo mesmo parser e classificador. O banco é recriado a cada entrada no modo.

## Qualidade e gates

| Nível | Quando | O que roda |
|---|---|---|
| Gate 1 | pre-commit | Verificações de arquivo, `ruff` e testes rápidos dos módulos alterados. |
| Gate 2 | CI a cada push (Windows e Linux) | Todos os testes rápidos, `ruff`, `mypy`, verificações da documentação (`INDEX.md`, links, contrato, `.env.example`, planos) e relatório de cobertura. |
| Gate 3 | CI em PR e push para `main` | Testes `lento`: auditoria da interface, captura do README, modelo real e instalação limpa. |
| Instalação limpa | CI em push para `main` | Instala o zip do HEAD num ambiente novo só com o `requirements.txt` e confere o app por HTTP. |

## Decisões

| Decisão | Motivo |
|---|---|
| Python + FastAPI + SQLite num processo só | O avaliador roda o `.zip` com um comando, sem contas nem serviços externos. |
| Sem desenho serverless (Apps Script e Google Sheets, o primeiro rascunho) | A SEFAZ bloqueava as requisições da nuvem do Google, e o projeto dependeria de infraestrutura fora do `.zip`. |
| Sem Docker | Mais uma dependência de instalação, sem ganho para a avaliação. |
| Busca na SEFAZ pelo próprio servidor, com `httpx` | Os portais bloqueiam IPs de nuvem e usam redirecionamentos com sessão e cabeçalhos. |
| Cada redirecionamento da SEFAZ é validado | Validar só o destino final deixaria uma requisição sair de `.gov.br` no meio do caminho. |
| Só RS e GO verificados; outro leiaute vira erro claro | Sem nota real de outro estado não há como conferir; inventar dados seria pior que avisar. |
| Nota cancelada ou denegada recusada só pelas frases do manual da ENCAT | A consulta mostra a nota completa com o aviso; palavras soltas poderiam recusar nota válida. |
| Só OpenCV para o QR Code, sem `pyzbar` | O `pyzbar` exige a `libzbar` instalada fora do pip no Linux e no macOS. |
| `WeChatQRCode` com modelos primeiro, `QRCodeDetector` depois | Lê 23 de 25 imagens sintéticas degradadas, contra 15 (medição abaixo). |
| `opencv-contrib-python-headless` 4.x | O `WeChatQRCode` só existe no pacote contrib; no 4.x usa os modelos Caffe oficiais, e o 5.x deu o mesmo resultado com modelos de fora da organização do OpenCV. |
| Servidor em `127.0.0.1` por padrão; `APP_HOST` abre na rede | Não há login: em `0.0.0.0`, quem estivesse na rede veria as notas e a renda. |
| Host conferido (`APP_HOSTS_PERMITIDOS`, padrão `localhost,127.0.0.1`) e origem conferida nos POST, PUT, PATCH e DELETE | Sem login, um site aberto no mesmo navegador poderia gravar notas ou o perfil, ou ler o app por DNS rebinding. Pedido sem `Origin` (agente de terminal, `curl`) passa. Com `APP_HOST=0.0.0.0`, inclua o IP ou o nome do computador. |
| Respostas de `/api/scan`, `/api/analytics` e `/api/receipts/{chave}` por `response_model` | Só sai o que o schema tem: o id interno, a data de gravação e o link completo do QR Code (`url_origem`) ficam no banco. |
| SQLite em WAL, com espera pela trava (`busy_timeout`) em toda conexão | Leituras não esperam a gravação de outra requisição, e duas gravações esperam uma pela outra em vez de falhar. O WAL é ligado depois das migrações, com novas tentativas curtas: a troca do modo dá "database is locked" na hora, sem respeitar o `busy_timeout`, se outra conexão está numa transação. |
| Chave do cache com acentos transliterados e separador decimal (migração 3) | Antes, `AÇÚCAR` perdia as letras acentuadas e `1,5L` virava `15L`, igual a `15L`. A migração copia as entradas para a chave nova, sem perder as classificações do agente. |
| `/api/scan-html` só com `MODO_DEMONSTRACAO=1` | A rota grava qualquer HTML; fica restrita à demonstração e aos testes. |
| Total pago = soma das categorias + descontos e acréscimos | Os números do `/api/analytics` fecham com o valor da nota. |
| Bibliotecas e fontes dentro do projeto (`static/vendor/`) | O painel funciona sem internet; as licenças vão junto. |
| Cores e tamanhos só por variáveis CSS; um tema só | Uma fonte única para o visual e uma identidade só. |
| Dados de exemplo por cabeçalho e `ContextVar`, não por rotas próprias | As mesmas rotas e telas servem aos dois bancos, e o banco de exemplo nunca é o real. |
| Saída de modelo ou IA validada por Pydantic | Nunca se interpreta texto livre. |
| O código calcula, a IA explica; reescrita com número novo é descartada | Evita números inventados no feedback. |
| Indicadores em módulo próprio, em Python puro | Fáceis de testar com números conhecidos. |
| Modelo próprio com n-gramas de caracteres e regressão logística (`scikit-learn`) | Pequeno e rápido no CPU, bom para textos curtos e abreviados da nota. |
| Modelo salvo em JSON + NPZ, sem `pickle` | Não depende da versão do scikit-learn e não executa código ao ser lido. |
| Open Food Facts mais listas próprias de granel e não alimentos | Única base aberta com grupo NOVA de produtos brasileiros; granel e não alimentos quase não existem nela. |
| DESCMERC fora do treino (plano 006) | Diminuiu os erros de categoria, mas o ganho ficou abaixo de 1 ponto e o grupo NOVA piorou. O código saiu na Fase 5g; os números ficam no `modelo_ia.md`. |
| Itens reais e anonimizados como conjunto de avaliação | Mede o modelo no texto real da NFC-e. |
| Limite de certeza de maior saldo, com piso de 80% de acerto | Só o saldo podia cair abaixo de 80%; só o piso deixava 19% sem classificação. |
| Abaixo do limite, "Não identificado", sem cair nas regras | Melhor admitir a dúvida do que um palpite. |
| A IA externa não classifica itens | O modelo próprio é a IA principal; a externa é opcional e só redige. |
| Cache com origem e versão | Classificação antiga ou de classificador mais fraco não esconde um modelo novo. |
| Agente revisa só os incertos, num módulo próprio | O painel nunca fica com itens pendentes e o app funciona igual sem agente. |
| Orquestração comum em `modules/servicos/`; painel e agente não importam um ao outro | Cada interface muda sem quebrar a outra. |
| Limite da certeza baixa no Python; a API manda `certeza_baixa` | Um número só para o selo do painel e para a lista do agente. |
| Testes rápidos com um modelo pequeno treinado na hora | Não dependem do modelo versionado; o real é testado no Gate 3. |
| Mapa manual módulo → testes e hook próprio em `.githooks/` | Sem dependência nova; o hook funciona igual no Windows. |
| `ruff` (E, F, W, I, B, UP) e `mypy` só no Gate 2 | Pegam erros sem deixar o pre-commit lento. O `mypy` usa a versão do Python que roda o gate, porque fixar 3.11 quebrava com os stubs novos do numpy. |
| Critérios de aceite "dado, quando, então" nos planos ativos | Cada fase diz antes do código o que vai ser testado. |
| Logs com o `logging` da biblioteca padrão, configurados uma vez no `main.py`, nível por `LOG_NIVEL` | Sem dependência nova. Cada arquivo usa `logging.getLogger(__name__)`, abaixo do logger `modules`. |
| Logs só com UF, contagens, tempos, status HTTP e tipo do erro | O link do QR Code tem a chave de acesso e a renda é dado sensível. Os logs do `httpx` e do `httpcore` ficam em `WARNING`, porque as linhas de requisição trazem o link. O log de acesso do uvicorn passa por um filtro que troca o caminho pela rota no formato do código (`/api/receipts/{chave_acesso}`), sem a query. O erro não tratado vai para o log do app com o tipo, a rota e as linhas do código, sem a mensagem da exceção, e outro filtro impede o uvicorn de repetir a exceção. Há teste com o uvicorn de verdade que procura esses dados nos logs. |
| Configuração num `BaseModel` do Pydantic (`modules/configuracao.py`), sem `pydantic-settings` | O Pydantic já é dependência e o objeto só precisa ler `os.environ`. Cada variável é lida pelo nome, para o gate do `.env.example` continuar conferindo. O objeto fica em cache enquanto as variáveis não mudam, então uma mudança no ambiente vale sem reiniciar. Valor vazio vale o padrão. |
| Cada processo valida na partida só o que usa (app, agente de terminal e treino) | Um valor errado aparece logo, com a variável na mensagem, sem que uma variável do treino impeça o app de subir. Fora da partida, valor inválido vale o padrão e a IA pela metade continua só desligada, como antes. O `main.py` mostra o erro sem traceback. |
| Versão do banco no `PRAGMA user_version`, com migrações numeradas em `storage/migracoes.py` | Não precisa de tabela nem de biblioteca de migração. O schema da versão 1 fica congelado em `SCHEMA_V1`; o resto entra por migração. Banco sem versão conta como versão 1 e recebe as migrações seguintes, sem perder dados, e fica com o mesmo schema de um banco novo (há teste). Banco de versão maior que a do código dá erro claro e não é alterado. |
| Migrações numa transação `BEGIN IMMEDIATE`, com a versão gravada nela, e sempre idempotentes | Dois processos ou threads abrindo o mesmo banco antigo esperam a trava do SQLite, e o segundo já encontra a versão nova. Uma migração que falha no meio volta inteira. Bancos sem versão chegam em estados diferentes, por isso cada migração confere antes de criar. |

## Medição dos detectores de QR Code

Medido em 2026-12-08 em 25 imagens sintéticas (`scripts/dev/qr_sintetico.py`): borrão, movimento, rotação, perspectiva, baixa resolução, pouco contraste, sombra e foto de celular simulada, cada uma em três níveis. O script que comparou os detectores (`comparar_detectores_qr.py`) saiu na Fase 5g; o resultado fica aqui e nos testes de `tests/test_qr_robustez.py`.

| Detector | Lê (de 25) | Tempo médio |
|---|---|---|
| `QRCodeDetector` | 15 | 47 ms |
| `WeChatQRCode` sem modelos | 20 | 52 ms |
| `WeChatQRCode` com modelos | 23 | 20 ms |
| Projeto (`WeChatQRCode` com modelos e, se falhar, `QRCodeDetector`) | 23 | 23 ms |

Só os dois borrões fortes ficaram sem leitura; para eles, a tela pede uma foto mais nítida ou o link. Duas fotos reais de celular foram lidas por todos os detectores e não diferenciaram os caminhos. Os modelos vêm do repositório `WeChatCV/opencv_3rdparty` (Apache 2.0), conferidos pelo SHA-1 do `opencv_extra`.
