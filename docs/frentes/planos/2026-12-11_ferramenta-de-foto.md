# Plano: Evals, ferramenta: foto do jogo

**Status:** Em revisão
**Frente:** Evals · **Etapa:** ferramenta de apoio (sem número no roadmap)

## Objetivo

Um comando documentado, `npm run foto -- <vista> <tamanho> [estado]`, para o orquestrador e os agentes fotografarem o jogo sem escrever scripts avulsos: sobe o Vite sozinho, leva o jogo ao estado e à vista pedidos, salva um PNG fora do git e diz o que está errado na tela (erros de console e de página e elementos da interface cortados pela borda).

## Critérios de aceite

1. **Argumentos lidos.** Dados uma vista (`rua`, `casa` ou `movel:<id>` de um móvel do jogo atual), um tamanho (`celular`, 390x844, ou `computador`, 1280x800), um estado opcional e `--terreno n1|n2|n3` opcional, quando a ferramenta lê os argumentos, então devolve o pedido com a vista, o tamanho em pixels, o estado (`abertura` se faltar) e o terreno (o atual se faltar); e com vista, tamanho, móvel, estado, terreno ou opção desconhecidos, ou argumento sobrando, então sai com código 2 e uma mensagem que diz o que vale.
2. **Sem inventar o que não existe.** Dado um estado ou terreno que o jogo atual ainda não tem (hoje o `rancho` e os terrenos `n2` e `n3`), quando o comando roda, então sai com código 2 antes de abrir o navegador, com uma mensagem dizendo que aquilo ainda não existe no jogo, e não salva foto.
3. **Elementos cortados.** Dados os retângulos dos elementos da interface e o tamanho da janela, quando a ferramenta confere, então lista cada elemento com parte dentro e parte fora da tela, com as bordas que ele passa; e ignora o que cabe (com meio pixel de folga), o que não tem tamanho e o que está todo fora.
4. **Foto da casa no celular.** Dado o repositório com as dependências instaladas, quando `npm run foto -- casa celular` roda, então o Vite sobe sozinho, o PNG de 390x844 sai na pasta de fotos (`fotos/`, fora do git, ou `--saida`), o caminho, os erros de console, os de página e os elementos cortados são impressos, o servidor é encerrado e o código de saída é 0 sem erro de página (1 com erro de página).

## Decisões

- **Vite em modo de desenvolvimento**, com o gancho de leitura `window.__mundo` que já existe (fora do build de produção); nenhum gancho novo no jogo.
- **Estados jogados pela interface**, como o jogador: avançar a semana, escolher a primeira saída do evento urgente e fechar o balanço. O jogo abre na semana 2 do mês 1 (dados de exemplo do mundo), por isso há o estado `abertura` (padrão, nada jogado); `inicio-do-mes` é a semana 1 do mês 2, depois do balanço; `semana-3` é um avanço depois da abertura.
- **Vistas:** `rua` é o enquadramento inicial; `casa` aproxima a câmera no mesmo alvo até o telhado sumir; `movel:<id>` abre o balão do móvel pelo botão acessível dele. Os ids dos móveis vêm de `src/mundo/regras/objetos.js`.
- **Código de saída:** 2 para argumento inválido ou o que o jogo ainda não tem; 1 para erro de página ou falha ao abrir; console com erro só é listado.
- Regras puras em `tools/foto_regras.mjs` (testadas sem navegador); o executor em `tools/foto.mjs`.

## Como fazer

1. Teste que falha primeiro em `tests/unidade/foto.test.js` (argumentos e retângulos falsos).
2. `tools/foto_regras.mjs` e `tools/foto.mjs`; `npm run foto` no `package.json`; `fotos/` no `.gitignore`.
3. Teste lento em `tests/navegador/foto.test.js`.
4. Seção "Fotografar o jogo" em `docs/frentes/evals.md`, linhas no `INDEX.md` e a skill `.claude/skills/fotografar-jogo/SKILL.md`.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Argumentos lidos | `tests/unidade/foto.test.js` |
| 2. Sem inventar o que não existe | `tests/unidade/foto.test.js` e `tests/navegador/foto.test.js` (código 2, sem foto) |
| 3. Elementos cortados | `tests/unidade/foto.test.js` |
| 4. Foto da casa no celular | `tests/navegador/foto.test.js` |
