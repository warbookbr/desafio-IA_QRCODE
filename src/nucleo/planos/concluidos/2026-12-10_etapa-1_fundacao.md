# Plano: Núcleo, etapa 1: fundação

**Status:** Concluído (PR #4)
**Frente:** Núcleo · **Etapa:** 1

## Objetivo

Preparar o repositório para várias frentes em paralelo: pastas por módulo, contrato e registro dos minijogos, gates por módulo e gate do índice. Nenhuma regra de jogo nova; o que o jogador vê não muda.

## Critérios de aceite

1. **Pastas por módulo.** Dado o repositório depois da etapa, quando se lista `src/`, então o código da base técnica está em `src/compartilhado/` (ou no módulo a que pertence), as pastas antigas `src/regras/`, `src/cena/`, `src/interface/`, `src/dados/` e `src/som/` não existem mais e a inspeção do jogo continua sem erros nos três cenários.
2. **Regras puras em qualquer módulo.** Dado um arquivo em qualquer pasta `regras/` dentro de `src/` que importa `three`, usa `document`, `window`, `localStorage` ou outra API do navegador, ou importa uma pasta `cena/` ou `interface/`, quando os gates rodam, então eles falham apontando o arquivo.
3. **Minijogos independentes.** Dado um arquivo de um minijogo que importa outro minijogo, ou importa do núcleo algo além do contrato, quando os gates rodam, então eles falham apontando o arquivo.
4. **Contrato validado.** Dado o resultado de um minijogo, quando o núcleo o valida, então um resultado correto é aceito e um resultado com campo faltando, tipo errado, dinheiro que não seja inteiro em centavos ou variação de saúde fora do limite é recusado com uma mensagem clara em português.
5. **Registro de minijogos.** Dado um minijogo de exemplo registrado no núcleo, quando o núcleo o executa com o estado do mês, então recebe e valida o resultado; um minijogo que devolve resultado inválido é recusado sem alterar o estado do mês.
6. **Testes por módulo.** Dado um arquivo de teste novo em `src/<módulo>/testes/`, quando `npm run gates:rapido` roda, então ele é executado sem mudar nenhuma configuração.
7. **Índice completo.** Dado um arquivo versionado que não aparece no `README.md` do seu módulo nem no `INDEX.md` da raiz, quando os gates rodam, então eles falham dizendo o arquivo e em qual índice ele deveria estar.
8. **Plano com critérios.** Dado um plano ativo em qualquer pasta `planos/` sem a seção "Critérios de aceite" no formato "dado, quando, então", quando os gates rodam, então eles falham apontando o plano.
9. **Semente preservada.** Dada a mesma semente, quando o sorteio é chamado depois da mudança de pasta, então gera os mesmos números de antes.

## Como fazer

1. Mover o código da base técnica para `src/compartilhado/` (sorteio, detecção de WebGL, tela de carregamento, aviso, estado da página, cena mínima), atualizando imports, testes e `index.html`.
2. Generalizar `tools/verificar_arquitetura.mjs` para todo `regras/` em `src/` e acrescentar a regra dos minijogos. ESLint sem globais de navegador em `src/**/regras/**`.
3. Contrato em `src/nucleo/contrato/` (formato do estado do mês e do resultado, validação). Valores em dinheiro como inteiros em centavos. Preferir validação própria a uma biblioteca, salvo motivo forte (peso); se usar biblioteca, registrar o motivo e o peso.
4. Registro dos minijogos em `src/nucleo/`, com um minijogo de exemplo só nos testes.
5. Vitest descobrindo `src/**/testes/**/*.test.js` junto com `tests/unidade/`.
6. `tools/verificar_indice.mjs` e `tools/verificar_planos.mjs`, nos gates.
7. Atualizar o `README.md` de cada módulo tocado (subíndice), o `INDEX.md`, o `AGENTS.md` (estado atual das pastas) e a tabela de comandos.

## Pronto quando

- [x] Cada critério de aceite tem teste ou verificação automática.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste ou verificação |
|---|---|
| 1. Pastas por módulo | `tests/unidade/estrutura.test.js` (pastas antigas não existem, base técnica em `src/compartilhado/`, em `src/` só `main.js` e os módulos) e `npm run inspecionar` (computador, celular e sem WebGL sem erros) |
| 2. Regras puras em qualquer módulo | `tests/unidade/verificar_arquitetura.test.js` (16 tipos de impureza em cinco pastas puras de módulos diferentes, inclusive `src/nucleo/contrato/`), `npm run verificar:arquitetura` e o ESLint sem globais de navegador em `src/**/regras/**` e no contrato (`no-undef`) |
| 3. Minijogos independentes | `tests/unidade/verificar_arquitetura.test.js` (import de outro minijogo, relativo, absoluto do Vite e nos testes; import do núcleo fora do contrato, inclusive dinâmico e do registro; import de caminho calculado) e `npm run verificar:arquitetura` |
| 4. Contrato validado | `src/nucleo/testes/contrato.test.js` (resultado correto aceito; cada campo faltando, tipo errado, dinheiro fracionado/`NaN`/infinito/inexato, preço negativo, saúde fora do limite, campo desconhecido e texto vazio recusados com mensagem em português) |
| 5. Registro de minijogos | `src/nucleo/testes/registro.test.js` (minijogo de exemplo de `src/nucleo/testes/minijogo_exemplo.js` executado com o estado do mês; resultado inválido, minijogo que lança erro ou tenta mudar o estado e estado inválido recusados sem alterar o estado do mês) |
| 6. Testes por módulo | `tests/unidade/testes_por_modulo.test.js` (numa cópia temporária do projeto, um teste novo em `src/<módulo>/testes/` roda no `npm run teste` e, se falha, derruba o comando; `teste:navegador` não o roda) |
| 7. Índice completo | `tests/unidade/verificar_indice.test.js` (arquivo fora do subíndice do módulo, fora do `INDEX.md`, listado só no índice errado, módulo sem linha, entrada que não existe) e `npm run verificar:indice` |
| 8. Plano com critérios | `tests/unidade/verificar_planos.test.js` (sem a seção, seção vazia, critério sem "então", fora de ordem, palavras dentro de outras; planos de `docs/frentes/planos/`; concluídos ignorados) e `npm run verificar:planos` |
| 9. Semente preservada | `src/compartilhado/testes/aleatorio.test.js` (sequências das sementes 42, -7 e 2026 gravadas antes da mudança de pasta, mais os valores da semente 1 da base técnica) |

## Decisões

- **Validação própria, sem biblioteca** (`src/nucleo/contrato/validacao.js`, cerca de 120 linhas): os formatos são pequenos e as mensagens precisam ser em português; uma biblioteca de schema somaria peso ao build sem ganho.
- **O contrato também é puro:** `src/nucleo/contrato/` segue as regras de `regras/`, porque as regras dos minijogos o importam.
- **Limite de variação de saúde provisório (20):** o valor final sai do plano da etapa 2, com os valores do mês.
- **Índice:** só a primeira coluna das tabelas conta (no README do módulo, só a seção "Arquivos"); uma linha de pasta cobre tudo dentro dela. Regras completas no `INDEX.md`.
- **Lista dos minijogos do jogo** em `src/nucleo/minijogos.js`, vazia; o orquestrador acrescenta cada minijogo no merge.
- **Revisão do PR #4 (11 achados, todos corrigidos com teste):**
  - pasta pura só importa outra pasta pura (qualquer `regras/` ou o contrato), JSON ou pacote de uma lista permitida, hoje vazia;
  - `import.meta.glob` e `new URL(..., import.meta.url)` são proibidos em minijogos e pastas puras;
  - import da pasta de outro minijogo é apontado, e nome declarado no arquivo não conta como global;
  - o contrato copia (leitura única, lista por índice) e valida a cópia, e o registro nunca rejeita;
  - `README.md` dentro de pasta de apoio (`planos/`, `testes/`, `dados/`...) não cria módulo;
  - `src/compartilhado/som/` já tem subíndice e linha no `INDEX.md`;
  - o gate dos planos procura dado, quando e então em ordem, depois do título.
