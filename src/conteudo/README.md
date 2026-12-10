# Conteúdo

Os dados que todos os minijogos usam: produtos, preços, textos educativos e imprevistos, em JSON validado. Andamento em [`ROADMAP.md`](ROADMAP.md).

## Responsabilidade

| Faz | Não faz |
|---|---|
| Produtos com nome genérico, categoria e grupo NOVA | Nada de marca real nem dado pessoal |
| Preços de referência com data e textos com fonte | Não decide regra de jogo |

## Fontes

- Produtos e grupos NOVA: conjunto de avaliação do Monitor de NFC-e (`tests/fixtures/avaliacao_itens_reais.csv` na branch `main`), com o nome tornado genérico.
- Preços: notas reais anonimizadas da branch `main` (`tests/fixtures/`).
- Textos: Guia Alimentar para a População Brasileira e materiais de educação financeira do Banco Central.

## Produtos

`dados/produtos.json` tem 79 produtos com nome genérico, tirados do conjunto de avaliação do Monitor de NFC-e: a categoria de gasto e o grupo NOVA são os de lá; o nome foi reescrito à mão, sem marca, tamanho nem código. O preço vem na etapa 2.

| Campo | Regra |
|---|---|
| `id` | `minusculas_com_sublinhado`, único e estável: os minijogos se referem ao produto por ele (os ids da versão 1 estão gravados no teste) |
| `nome` | Nome para a tela, de 2 a 40 caracteres, só letras, espaço e hífen; único sem diferença de maiúscula ou acento |
| `categoria` | `alimentacao_basica`, `carnes_proteinas`, `hortifruti`, `laticinios_padaria`, `bebidas`, `lanches_doces`, `limpeza_higiene` ou `utilidades_outros` (as do Monitor; rótulos em `CATEGORIAS`) |
| `grupoNova` | `in_natura`, `ingrediente_culinario`, `processado`, `ultraprocessado` ou `nao_alimento` (só em limpeza e utilidades, que só aceitam ele) |
| `unidade` | `kg`, `unidade`, `duzia`, `pacote`, `bandeja`, `caixa`, `lata`, `pote`, `garrafa` ou `litro` |

A validação reaproveita os validadores de `src/nucleo/contrato/validacao.js` (objeto com campos exatos, texto, cópia congelada); os testes daqui conferem só o caminho do campo nas mensagens que vêm de lá. Mudança na assinatura desses validadores precisa rodar também os testes do conteúdo.

**Gate de conteúdo** (`verificarConteudo` em `regras/gate_conteudo.js`, rodado por `testes/produtos.test.js` dentro do `npm run gates:rapido`; só os testes importam o gate, para a lista de marcas reais não ir para o jogo publicado): formato, marca e dado pessoal. As marcas barradas ficam em `regras/marcas_barradas.js`, em duas listas: `MARCAS_BARRADAS` vale para qualquer texto; `MARCAS_PALAVRA_COMUM` (palavras comuns, nomes de pessoa e lugares: "Veja", "Sadia", "Beatriz", "Santa Clara"...) só para o id e o nome do produto, para não barrar "veja o preço" ou uma personagem num texto educativo; as frases de `testes/frases_educativas.js` precisam passar no gate geral. A busca é por palavra inteira, sem acento e sem diferença de maiúscula, dentro da mesma frase; letra e número colados viram palavras separadas ("omo5kg") e a marca também é achada escrita junta ("cocacola", "McDonalds"). Marca nova encontrada numa fonte entra na lista antes do produto.

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `ROADMAP.md` | Etapas do conteúdo |
| `dados/produtos.json` | Os produtos do jogo: id, nome genérico, categoria, grupo NOVA e unidade |
| `regras/produtos.js` | Formato dos produtos (categorias, grupos NOVA, unidades) e `validarProdutos`; é o que o jogo importa, sem a lista de marcas |
| `regras/normalizar.js` | Normalização de texto (sem acento, minúsculo) para comparar nomes e procurar marcas |
| `regras/gate_conteudo.js` | Gate de conteúdo `verificarConteudo`: formato, marca e dado pessoal; importado só pelos testes |
| `regras/marcas_barradas.js` | Marcas barradas (as do conjunto de avaliação, os emitentes das notas de exemplo e as comuns de mercado) e a busca por palavra inteira |
| `regras/dados_pessoais.js` | Busca de CPF, CNPJ, e-mail, telefone e número longo |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste`: formato e arquivo real (`produtos.test.js`), marca e dado pessoal (`gate_conteudo.test.js`), frases educativas que precisam passar (`frases_educativas.test.js`, com as frases em `frases_educativas.js`), gate fora do jogo (`separacao_gate.test.js`) |
| `planos/` | Planos das etapas; os concluídos vão para `planos/concluidos/` |
