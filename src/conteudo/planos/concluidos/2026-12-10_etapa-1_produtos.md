# Plano: Conteúdo, etapa 1: produtos

**Status:** Concluído (PR #6)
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

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Formato validado | `testes/produtos.test.js`, "validarProdutos: formato" (arquivo correto aceito e congelado; campo faltando, campo desconhecido, tipo errado, valor fora da lista e nome com número ou sinal recusados com o produto e o campo) |
| 2. Id estável e único | `testes/produtos.test.js`, "id estável e único" (id fora do formato, id repetido, nome repetido sem diferença de maiúscula ou acento; os 79 ids da versão 1 gravados no teste) |
| 3. Sem marca | `testes/gate_conteudo.test.js`, "procurarMarcas" (com e sem acento, maiúscula, hífen e espaço; "óleo" não vira "Olé"; ponto de abreviação; marca colada a número e escrita junta; marca que é palavra comum no id e no nome; o gate aponta produto, campo e marca); `testes/frases_educativas.test.js` (frases realistas, inclusive com pontuação entre as palavras de uma marca composta, passam no gate geral); `testes/separacao_gate.test.js` (a lista de marcas não é importada pelo código do jogo) |
| 4. Sem dado pessoal | `testes/gate_conteudo.test.js`, "procurarDadosPessoais" (CPF e CNPJ com espaço, ponto, barra, hífen ou só dígitos; e-mail; telefone com DDD entre parênteses ou o 9 do celular; número longo; intervalo de anos e de valores não é telefone; o gate aponta o campo e o tipo); `testes/frases_educativas.test.js` (frases com fonte, data e valor passam) |
| 5. Coerência da categoria | `testes/produtos.test.js`, "coerência da categoria" |
| 6. Cobertura para os minijogos | `testes/produtos.test.js`, "cobre os grupos NOVA e as categorias dos minijogos" |
| 7. Conteúdo real passa no gate | `testes/produtos.test.js`, "passa no gate de conteúdo" (`verificarConteudo(dados)` sem nenhum problema), dentro do `npm run gates:rapido` |

## Decisões

- **79 produtos:** 33 in natura, 7 ingredientes culinários, 9 processados, 20 ultraprocessados e 10 não alimentos (8 de limpeza e higiene, 2 de utilidades). Ficam de fora os itens com "rótulo incerto" no CSV (creme de leite, leite condensado, torresmo, salgados de padaria), bebida alcoólica e os que pedem a marca para fazer sentido.
- **Pão de padaria por quilo, não pão de forma** (revisão do PR #6, achado 7): o Guia Alimentar cita os pães de forma industriais entre os ultraprocessados, e a linha de pão de forma embalado do CSV tinha rótulo duvidoso. O pão caseiro de milho vendido por quilo fica como processado, a classificação da origem.
- **Categoria e grupo NOVA são os do CSV, sem reclassificar.** Os casos que o autor já decidiu no Monitor seguem a decisão de lá: massa com ovos e café torrado ficam em in natura.
- **Reaproveita os validadores do contrato** (`src/nucleo/contrato/validacao.js`): mesma forma de mensagem e de cópia congelada, sem duplicar código. O gate de arquitetura aceita, porque o contrato é pasta pura. Os testes daqui conferem só o caminho do campo nas mensagens que vêm de lá (revisão do PR #6, achado 11).
- **Duas listas de marcas:** `MARCAS_BARRADAS` vale para todo texto; `MARCAS_PALAVRA_COMUM` (palavras de dicionário, nomes de pessoa e lugares, como "Veja", "Sadia", "Beatriz", "Santa Clara") só para o id e o nome do produto, para os textos educativos da etapa 3 poderem dizer "veja o preço" ou ter uma personagem Beatriz. Marca composta só casa dentro da mesma frase, e a marca também é achada colada a número ou escrita junta.
- **Lista de marcas fora do jogo publicado:** o gate (`regras/gate_conteudo.js`) é importado só pelos testes; `regras/produtos.js` e `regras/normalizar.js` não carregam a lista (revisão do PR #6, achado 6).
- **Nome de consumidor não tem formato:** o nome do produto só aceita letras, espaço e hífen, e a revisão dos nomes é feita à mão; o gate procura CPF, CNPJ, e-mail, telefone e número longo em todo texto.
- **Nome de empresa contratante:** não consta nos arquivos lidos; se houver um, entra em `MARCAS_BARRADAS`.

## Revisão dos nomes

Todos os 79 produtos foram revisados item a item. Para cada um, um script de conferência (fora do repositório) procurou no CSV de origem as linhas do mesmo produto e confirmou que todas têm a mesma categoria e o mesmo grupo NOVA do JSON; nenhuma divergência sobrou (a busca de biscoito recheado pegava um recheio congelado e foi corrigida). O nome foi escrito à mão a partir da descrição, tirando marca, linha comercial, tamanho, código e abreviação. A mesma lista de marcas (as duas listas), passada nas 421 descrições do CSV, acha marca em todas, menos em 35: 32 frutas, legumes e cortes de carne vendidos por quilo ou a granel (com a variedade, como Fuji, Palmer ou Tommy, ou o corte), uma coxinha da asa temperada sem marca legível, uma frigideira sem marca e uma cerveja do estilo malzbier (estilo, não marca). Na revisão do PR #6 entraram na lista o nome comercial do fermento biológico (`S-Instant`, achado também como "SInstant") e a variedade registrada de maçã "Pink Lady". Dois nomes que podem ou não ser marca ("G. Caseiro" e "Pitanga Black") entraram por precaução.

Na tabela, um exemplo de descrição de origem para cada produto, com a marca trocada por `[marca]` e sem linha comercial nem código:

| Id | Nome no jogo | Exemplo de descrição de origem | Linhas no CSV |
|---|---|---|---|
| `banana` | Banana | BANANA CATURRA KG | 2 |
| `laranja` | Laranja | LARANJA VALENCIA KG | 1 |
| `manga` | Manga | MANGA KG | 3 |
| `maca` | Maçã | MACA FUJI KG | 1 |
| `morango` | Morango | MORANGUINHO BANDEJA | 1 |
| `batata` | Batata | BATATA INGLESA BCA KG | 1 |
| `batata_doce` | Batata-doce | BATATA DOCE ROSA KG | 1 |
| `beterraba` | Beterraba | BETERRABA KG | 1 |
| `cebola` | Cebola | CEBOLA KG NACIONAL | 1 |
| `cenoura` | Cenoura | CENOURA KG | 1 |
| `tomate` | Tomate | TOMATE LONGA VIDA KG | 1 |
| `repolho` | Repolho | REPOLHO VERDE KG | 1 |
| `abobora` | Abóbora cabotiá | MORANGA KG CABOTIA | 1 |
| `pepino` | Pepino | PEPINO SALADA KG | 1 |
| `alho` | Alho | ALHO 200G [marca] | 1 |
| `ovos` | Ovos de galinha | OVOS GALINHA [marca] 12UND VERMELHO | 2 |
| `peito_de_frango` | Filé de peito de frango | FILE DE PEITO DE FRANGO BDJ 700G [marca] | 1 |
| `coxa_de_frango` | Coxa e sobrecoxa de frango | COXA S COXA FRANGO CONG KG | 1 |
| `carne_moida` | Carne moída | CARNE DE GADO MOIDA KG | 1 |
| `patinho` | Patinho bovino | CARNE PATINHO GADO KG | 1 |
| `costela_suina` | Costela suína | COSTELA SUINA KG | 1 |
| `figado_de_frango` | Fígado de frango | FIGADO FRANGO BDJ 700G [marca] | 1 |
| `arroz_branco` | Arroz branco | ARROZ [marca] 5KG BRANCO T1 | 3 |
| `lentilha` | Lentilha | LENTILHA [marca] 400G TP2 | 1 |
| `farinha_de_trigo` | Farinha de trigo | FARINHA TRIGO [marca] 1KG ESPECIAL | 3 |
| `farinha_de_mandioca` | Farinha de mandioca | FARINHA MANDIOCA [marca] 500G CRUA | 1 |
| `macarrao` | Macarrão com ovos | MASSA OVOS [marca] 500G CONCHA | 11 |
| `leite` | Leite integral | LEITE UHT [marca] TP 1L INTEGRAL | 1 |
| `agua_mineral` | Água mineral | AGUA MINERAL [marca] 500ML S GAS | 2 |
| `agua_de_coco` | Água de coco | AGUA DE COCO [marca] TP 1L C POLP | 3 |
| `cafe` | Café torrado e moído | CAFE [marca] CX 500G TRADICIONAL | 1 |
| `erva_mate` | Erva-mate | ERVA MATE [marca] GROSSA 500 G | 4 |
| `cha_de_camomila` | Chá de camomila | CHA [marca] CX 10SCH CAMOMILA | 1 |
| `acucar` | Açúcar cristal | ACUCAR CRISTAL [marca] 2KG | 2 |
| `sal` | Sal refinado | SAL [marca] 1K REFINADO | 1 |
| `oleo_de_soja` | Óleo de soja | OLEO [marca] FS 900ML SOJA | 2 |
| `azeite` | Azeite de oliva | AZEITE OLIVA [marca] VD 250ML EX VIRGEM AC | 2 |
| `vinagre` | Vinagre de maçã | VINAGRE [marca] 500ML MACA | 2 |
| `manteiga` | Manteiga | MANTEIGA [marca] PT 200G C SAL | 2 |
| `fermento_biologico` | Fermento biológico seco | FERMENTO [marca] 125G SECO | 1 |
| `extrato_de_tomate` | Extrato de tomate | EXTRATO DE TOMATE [marca] PT 300G | 3 |
| `milho_em_conserva` | Milho verde em conserva | MILHO VERDE [marca] SCH 170G | 1 |
| `pepino_em_conserva` | Pepino em conserva | PEPINO CONSERVA [marca] VD 300 | 1 |
| `azeitona` | Azeitona verde | AZEITONA [marca] SACHE 110G VERDE C CARO | 1 |
| `sardinha` | Sardinha em óleo | SARDINHA [marca] 125G EM OLEO | 2 |
| `queijo_mucarela` | Queijo muçarela | QUEIJO [marca] KG MUSSARELA PECA INTEIRA | 1 |
| `doce_de_leite` | Doce de leite | DOCE DE LEITE [marca] POTE 400G | 1 |
| `castanha_de_caju` | Castanha de caju com sal | CASTANHA CAJU [marca] 80G C SAL | 1 |
| `pao_caseiro_de_milho` | Pão caseiro de milho | PAO [marca] CASEIRINHO MILHO KG | 1 |
| `refrigerante` | Refrigerante | REFRI [marca] LIMAO 2 L | 5 |
| `refresco_em_po` | Refresco em pó | REFRESCO [marca] 18G LIMAO | 15 |
| `achocolatado` | Achocolatado em pó | ACHOC PO [marca] LT 350G | 1 |
| `biscoito_recheado` | Biscoito recheado | BISCOITO [marca] 280G RECH CHO | 4 |
| `biscoito_salgado` | Biscoito salgado | BISCOITO [marca] 106G REQUEIJAO | 4 |
| `salgadinho` | Salgadinho de pacote | SALGADINHO [marca] 160G | 1 |
| `bala_de_goma` | Bala de goma | BALA DE GOMA [marca] 150G | 1 |
| `chocolate` | Chocolate em barra | CHOC [marca] 130G P B | 5 |
| `macarrao_instantaneo` | Macarrão instantâneo | MASSA INST [marca] CP 70G YAKISSOBA | 3 |
| `caldo_em_tablete` | Caldo em tablete | CALDO [marca] TBL 114G GALINHA MENOS SODIO | 3 |
| `tempero_pronto` | Tempero pronto em pó | TEMPERO [marca] PCT 60G VERMELHO | 2 |
| `maionese` | Maionese | MAIONESE [marca] FS 390G | 5 |
| `ketchup` | Ketchup | CATCHUP [marca] PICANTE 397G | 1 |
| `margarina` | Margarina | MARGARINA [marca] 500G C SAL | 1 |
| `salsicha` | Salsicha | SALSICHA [marca] 500G VIENA C COR | 1 |
| `mortadela` | Mortadela | MORTADELA MINI S TOUCINHO [marca] 400G | 3 |
| `nuggets` | Empanado de frango | NUGGETS [marca] 300G FRANGO TRADICIONAL | 1 |
| `pizza_congelada` | Pizza congelada | PIZZA [marca] CALABRESA 460 G | 4 |
| `iogurte` | Iogurte de morango | IOGURTE [marca] 110G MORANGO | 1 |
| `mistura_para_bolo` | Mistura para bolo | MISTURA P BOLO [marca] 400G CHOCOLATE | 1 |
| `agua_sanitaria` | Água sanitária | AGUA SANITARIA [marca] 1 L | 3 |
| `detergente` | Detergente | DETERGENTE [marca] 500ML | 2 |
| `sabao_liquido` | Sabão líquido para roupa | LAVA ROUPA LIQ [marca] FS 5L | 2 |
| `amaciante` | Amaciante | AMACIANTE [marca] 1 5L CONC FLOR DE BAUNIL | 4 |
| `sabonete` | Sabonete | SABONETE [marca] 85G | 8 |
| `creme_dental` | Creme dental | CREME DENTAL [marca] 90G M MINT | 5 |
| `papel_higienico` | Papel higiênico | PAPEL HIG [marca] COMP L16P15 FOLHA DUPLA | 2 |
| `esponja` | Esponja de louça | ESPONJA [marca] MULTI USO L4P3 | 1 |
| `saco_para_congelar` | Saco para congelar | EMBAL [marca] RL 100UN CONG 5K | 1 |
| `papel_aluminio` | Papel-alumínio | FOLHA ALUM [marca] 45CM X7 5M | 1 |
