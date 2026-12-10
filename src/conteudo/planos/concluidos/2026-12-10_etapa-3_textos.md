# Plano: Conteúdo, etapa 3: textos educativos

**Status:** Concluído (PR #16)
**Frente:** Conteúdo · **Etapa:** 3

## Objetivo

Dar ao jogo dicas curtas, de uma ou duas frases, que explicam o que acontece no mês: o grupo NOVA do que foi comprado, a promoção, a lista de compras, o balanço, o cartão, a reserva e os planos da casa. Cada dica é uma paráfrase fiel de uma fonte oficial (o Guia Alimentar para a População Brasileira, do Ministério da Saúde, e materiais de educação financeira do Banco Central), com a fonte completa e o lugar exato (capítulo ou módulo e página, ou artigo). Junto vêm as regras puras para escolher uma dica por assunto, sempre a mesma para a mesma semente, e o gate que confere fonte, tamanho, marca, dado pessoal e tom.

## Critérios de aceite

1. **Fonte completa e oficial.** Dado o arquivo de textos, quando a validação roda, então todo texto aponta para uma fonte cadastrada no próprio arquivo, com `titulo`, `orgao`, `ano`, `consulta` (mês e ano em que a fonte foi lida, `AAAA-MM`) e `url` em `https://` num domínio do governo (`gov.br` ou um subdomínio dele), e traz o `local` na fonte (página, como `p. 47`, ou artigo, como `Art. 1º`); texto sem fonte, com fonte desconhecida, sem local ou com URL de outro domínio (o endereço precisa terminar de fato em `gov.br` antes do caminho) é recusado dizendo o texto e o campo.
2. **Schema validado.** Dado o arquivo de textos, quando a validação roda, então ele tem exatamente `versao`, `fontes` e `textos`, e cada texto tem exatamente `id`, `tema`, `assunto`, `texto` e `fonte` (com `id` e `local`); campo faltando, campo desconhecido, tipo errado, `id` fora do formato `minusculas_com_sublinhado` ou repetido, `tema` fora de `alimentacao` e `financas` e `assunto` fora da lista (ou de outro tema) são recusados com uma mensagem em português que diz o texto e o campo.
3. **Cobertura dos assuntos do jogo.** Dado o arquivo real, quando o teste de cobertura roda, então ele tem de 30 a 60 textos, cada assunto de `ASSUNTOS` tem pelo menos 2 textos (para a semente ter escolha), e os assuntos cobrem o que o jogo já usa: cada grupo NOVA de alimento de `regras/produtos.js`, cada taxa das consequências do núcleo (`VALORES_DAS_CONSEQUENCIAS`: rotativo, parcelamento, teto de encargos e rendimento da reserva), cada situação do balanço do mês (positivo, zerado, coberto pela reserva e negativo) e a promoção, a lista de compras e a comparação de preço do minijogo de compras, com o assunto esperado de cada entrada gravado no teste; as situações são lidas do próprio núcleo (`situacaoDoSaldo` em `src/nucleo/regras/balanco.js`), e uma consequência ou situação nova sem assunto derruba o teste.
4. **Tamanho máximo.** Dado um texto, quando a validação roda, então ele tem no máximo 160 caracteres (o mesmo limite das explicações do minijogo de compras) e no máximo duas frases, começa com maiúscula, termina com ponto, interrogação ou reticências, fica numa linha e não tem frases coladas; e não tem algarismo, salvo o ano da própria fonte para datar um dado: taxas e valores ficam no núcleo, com a fonte e a data deles, e não são copiados para cá.
5. **Sem marca nem dado pessoal.** Dado o arquivo de textos, quando o gate de conteúdo (`verificarTextos` em `regras/gate_conteudo.js`) roda, então cada texto, título e local passa pela busca geral de marcas (a mesma das frases educativas, sem as palavras comuns, para não barrar "veja" ou um nome de personagem) e pela busca de dado pessoal; um texto com marca, CPF, e-mail ou telefone faz o gate falhar dizendo o texto e o campo, e o arquivo real passa sem nenhum problema.
6. **Sem tom de sermão.** Dado um texto, quando o gate de conteúdo roda, então ele não casa com nenhum dos padrões de cobrança e julgamento dirigidos ao jogador de `PADROES_DE_SERMAO` ("você deve/deveria/precisa/tem que/não pode", "é preciso", "devemos", "não gaste", "fuja", "evite", "porcaria", "vilão", com plural e flexão, entre outros) nem tem ponto de exclamação, sem diferença de maiúscula ou acento e por palavra inteira; frases legítimas como "Quem deve no rotativo", "Consumir não é errado", "nem mocinho nem vilão", "sem culpa", "menos comida no lixo" e "tem de ser mais vantajoso" passam, e cada padrão tem uma frase de teste que só ele barra; um texto com sermão faz o gate falhar dizendo o texto e o padrão.
7. **Escolha determinística por semente.** Dados os textos validados, um assunto e uma semente inteira, quando `escolherTexto` roda, então ele devolve sempre o mesmo texto para a mesma semente, só textos do assunto pedido, com a fonte completa já resolvida e congelado; sementes diferentes alcançam todos os textos do assunto; com `evitar` (ids já mostrados), escolhe entre os outros e, se não sobrar nenhum, volta a escolher entre todos; assunto desconhecido lança `RangeError` e semente que não é inteira lança `TypeError`.

## Como fazer

1. Teste primeiro: `testes/textos.test.js` (critérios 1 a 4 e 7) e os casos do gate dos textos (critérios 5 e 6), com casos inválidos feitos à mão e a conferência do arquivo real; falham porque nem as regras nem o arquivo existem.
2. `regras/textos.js`: `ASSUNTOS` (id → tema e rótulo), os mapas do que o jogo usa para o assunto (`ASSUNTO_DO_GRUPO_NOVA`, `ASSUNTO_DA_SITUACAO`, `ASSUNTO_DA_CONSEQUENCIA`), `validarTextos(dados)` no estilo de `regras/precos.js` (com os validadores de `src/nucleo/contrato/validacao.js`) e `escolherTexto(textos, assunto, semente, { evitar })`, com o sorteio de `src/compartilhado/regras/aleatorio.js`.
3. `regras/tom.js`: `PADROES_DE_SERMAO` e `procurarSermao(texto)`, por palavra inteira, sem acento.
4. `regras/gate_conteudo.js`: `verificarTextos(dados)`, com a validação, a busca de marca e de dado pessoal no texto, no título e no local, a busca de algarismo e a de sermão. A lista de marcas continua fora do jogo publicado (teste de separação estendido a `textos.js` e `tom.js`).
5. `dados/textos.json`, a partir das fontes abaixo, lidas uma a uma para conferir cada paráfrase.
6. Atualizar o `README.md` do módulo (seção de textos e "Arquivos") e o `ROADMAP.md`.

### Formato do JSON

```json
{
  "versao": 1,
  "fontes": {
    "guia_alimentar": {
      "titulo": "Guia Alimentar para a População Brasileira, 2ª edição",
      "orgao": "Ministério da Saúde",
      "ano": 2014,
      "consulta": "2026-12",
      "url": "https://www.gov.br/secretariageral/pt-br/consea/acervo/publicacoes/alimentacao-adequada-e-saudavel/guia-alimentar-para-a-populacao-brasileira-2014.pdf"
    }
  },
  "textos": [
    {
      "id": "ultraprocessado_regra_de_ouro",
      "tema": "alimentacao",
      "assunto": "ultraprocessado",
      "texto": "A regra de ouro do Guia Alimentar é preferir alimentos in natura e preparações culinárias aos ultraprocessados.",
      "fonte": { "id": "guia_alimentar", "local": "Capítulo 2, p. 47" }
    }
  ]
}
```

| Campo | Regra |
|---|---|
| `fontes.<id>` | `titulo` (até 120 caracteres), `orgao` (até 80), `ano` (inteiro de 1988 a 2026), `consulta` (`AAAA-MM`, quando foi lida) e `url` (`https://` em `gov.br` ou subdomínio) |
| `id` | `minusculas_com_sublinhado`, único: o jogo pode guardar os ids já mostrados |
| `tema` | `alimentacao` ou `financas`, e o mesmo tema do assunto |
| `assunto` | Um dos ids de `ASSUNTOS` |
| `texto` | De 30 a 160 caracteres, no máximo duas frases, maiúscula no começo e ponto no fim, sem algarismo (salvo o ano da fonte), sem marca, sem dado pessoal e sem sermão |
| `fonte.id` | Uma das chaves de `fontes` |
| `fonte.local` | Onde está na fonte, até 60 caracteres, com página (`p. 47`, `p. 110-111`) ou artigo (`Art. 28`) |

### Assuntos

| Tema | Assunto | Onde o jogo usa |
|---|---|---|
| Alimentação | `in_natura`, `ingrediente_culinario`, `processado`, `ultraprocessado` | Grupo NOVA do cartão escolhido (explicações do minijogo de compras), corredor da feira, jogo da memória |
| Alimentação | `agua` | Bebidas (refrigerante contra água) |
| Alimentação | `comer_em_companhia`, `cozinhar` | Saúde do mês e melhorias da casa (cozinha, mesa) |
| Alimentação | `feira_e_safra`, `custo_da_comida` | Preço por quilo, corredor da feira, balanço das compras |
| Alimentação | `publicidade` | Vilões da corrida do carrinho (táticas de venda) |
| Finanças | `orcamento` | Balanço do mês (zerado) e orçamento do minijogo de compras |
| Finanças | `lista_de_compras`, `promocao`, `comparar_preco` | Lista, promoções ("leve 3 pague 2" e desconto) e cartão mais barato do mesmo nível |
| Finanças | `reserva_de_emergencia`, `poupanca`, `imprevistos` | Balanço (coberto pela reserva, positivo), rendimento da reserva, imprevistos da etapa 4 |
| Finanças | `juros_compostos`, `juros_do_rotativo`, `parcelamento`, `teto_dos_juros`, `sair_das_dividas` | Balanço negativo e consequências do cartão (os textos do rotativo explicam o que ele é, sem cobrança) |
| Finanças | `cartao_de_credito` | Uso do cartão em geral (fatura inteira, crédito como antecipação), fora do balanço negativo |
| Finanças | `projetos_da_casa` | Melhorias da casa (sobrou dinheiro) |

### Fontes lidas

Todas lidas em dezembro de 2026, no PDF ou na página oficial, para conferir cada paráfrase.

| Fonte | Endereço | Como foi lida |
|---|---|---|
| Ministério da Saúde. Guia Alimentar para a População Brasileira, 2ª edição, 2014 (licença CC BY-NC-SA 4.0) | `https://www.gov.br/secretariageral/pt-br/consea/acervo/publicacoes/alimentacao-adequada-e-saudavel/guia-alimentar-para-a-populacao-brasileira-2014.pdf` (acervo do Consea, gov.br) | Aberta e lida: capítulos 2 a 5 e os dez passos. O endereço da Biblioteca Virtual em Saúde (`bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed.pdf`) respondeu 403 daqui e a página do Ministério da Saúde no gov.br pede login; a cópia do acervo da FAO (FAOLEX, 1ª reimpressão) tem a mesma paginação e foi usada só para conferir as páginas. Página = número impresso no rodapé |
| Banco Central do Brasil. Caderno de Educação Financeira: conteúdo básico, 2ª edição revisada, 2026 | `https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf` | Aberto e lido: módulos 1 a 6 e os exercícios do módulo 3 |
| Conselho Monetário Nacional. Resolução nº 4.549, de 26 de janeiro de 2017, texto compilado com a Resolução CMN nº 5.112/2023 (publicada pelo Banco Central) | `https://normativos.bcb.gov.br/Lists/Normativos/Attachments/50330/Res_4549_v2_L.pdf` | Aberta e lida: arts. 1º e 2º (rotativo só até a fatura seguinte; antes dela, troca por crédito mais vantajoso; depois, parcelamento em condições melhores) e 2º-A a 2º-D (valor original, encargos e renegociação com o mesmo limite) |
| Presidência da República. Lei nº 14.690, de 3 de outubro de 2023 (Desenrola Brasil) | `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14690.htm` | Lida pela ferramenta de leitura de páginas (o download direto falhou daqui): art. 28, § 1º (juros e encargos do rotativo e do parcelamento da fatura não passam do valor original da dívida) |

O Caderno do Banco Central não detalha o rotativo nem o parcelamento da fatura; por isso esses dois assuntos usam a Resolução CMN 4.549/2017, que o núcleo já cita, e o teto usa a Lei 14.690/2023. Não achei uma página de perguntas frequentes do Banco Central sobre o rotativo que abrisse sem JavaScript.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Fonte completa e oficial | `testes/textos.test.js`, "fonte de cada texto" |
| 2. Schema validado | `testes/textos.test.js`, "validarTextos: formato" |
| 3. Cobertura dos assuntos do jogo | `testes/textos.test.js`, "cobertura dos assuntos do jogo" |
| 4. Tamanho máximo | `testes/textos.test.js`, "tamanho e números" |
| 5. Sem marca nem dado pessoal | `testes/textos.test.js`, "gate de conteúdo dos textos"; `testes/separacao_gate.test.js`; `tests/unidade/verificar_arquitetura.test.js`, "gate de conteúdo só nos testes" |
| 6. Sem tom de sermão | `testes/textos.test.js`, "tom sem sermão" |
| 7. Escolha determinística por semente | `testes/textos.test.js`, "escolherTexto" |

## Decisões

- **Revisão do PR #16.** Correções aprovadas:
  - o teto diz só o que a lei diz (`teto_valor_financiado`, no lugar do texto do "dobro");
  - os três textos do rotativo explicam o rotativo, e os dois sobre o cartão em geral foram para o assunto novo `cartao_de_credito`;
  - a lista de palavras soltas virou padrões de cobrança e julgamento;
  - o gate só pode ser importado pelos testes, conferido por `tools/verificar_arquitetura.mjs`;
  - páginas, acréscimos e português ajustados;
  - `reserva_separada` e `poupanca_pagar_primeiro` reescritos para não contradizer o jogo, em que a reserva cobre o mês negativo e só se guarda depois das contas fixas.
- **Ligação com os minijogos (confirmada na revisão do PR #16, achado 16).** Um minijogo (e o núcleo) pode importar `src/conteudo/regras/textos.js` e `src/conteudo/dados/textos.json` (com `with { type: "json" }` nas pastas puras). O caminho é:
  - validar uma vez com `validarTextos`;
  - escolher com `escolherTexto` e a semente do estado do mês, passando em `evitar` os ids já mostrados;
  - achar o assunto com `ASSUNTO_DO_GRUPO_NOVA` (explicações das compras), `ASSUNTO_DA_SITUACAO` (balanço) ou `ASSUNTO_DA_CONSEQUENCIA` (cartão e reserva).

  O gate (`regras/gate_conteudo.js`), a lista de marcas e a busca de dado pessoal não podem ser importados: só os testes. Quando a ligação for feita, `ASSUNTOS_DO_MINIJOGO_DE_COMPRAS` fica melhor no próprio minijogo.
- **O ano da fonte é o único número aceito.** Um dado com data, como a conta de custo do Guia de 2014, diz o ano; a validação confere que é o ano da fonte do texto.

- **Fontes num cadastro, não copiadas em cada texto.** As fontes ficam uma vez em `fontes` e cada texto aponta para uma delas com o `local`; `escolherTexto` devolve a fonte completa. Assim, as quatro fontes não se repetem em 50 e tantos textos e não ficam diferentes entre si.
- **Sem algarismo no texto, salvo o ano da fonte.** O briefing pede números só com fonte e data, e as taxas já estão no núcleo (`valores_das_consequencias.js`). Proibir algarismo deixa os textos válidos por mais tempo e evita copiar uma taxa que mudaria em dois lugares; quem quiser mostrar o número junta o texto com o valor do núcleo na tela.
- **Busca geral de marcas, sem as palavras comuns.** Como nas frases educativas da etapa 1: as marcas que são palavra comum ou nome de pessoa só são barradas no nome do produto e nos preços.
- **Tom pelo gate, não pela validação.** A validação (que o jogo pode rodar) confere formato, tamanho e fonte; o tom e as marcas ficam no gate, que só os testes importam.
- **Mínimo de 2 textos por assunto.** Com um só, a semente não muda nada e o jogador vê sempre a mesma dica.
- **`evitar` em vez de sortear sem repetição.** O jogo guarda os ids já mostrados no mês (ou na partida) e passa para `escolherTexto`; a regra continua pura e sem estado.
