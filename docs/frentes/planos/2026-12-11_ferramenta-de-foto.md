# Plano: Evals, ferramenta: foto do jogo

**Status:** Em revisão
**Frente:** Evals · **Etapa:** ferramenta de apoio (sem número no roadmap)

## Objetivo

Um comando documentado, `npm run foto -- <vista> <tamanho> [estado]`, para o orquestrador e os agentes fotografarem o jogo sem escrever scripts avulsos: sobe o Vite sozinho, leva o jogo ao estado e à vista pedidos, salva um PNG fora do git e diz o que está errado na tela (erros de console e de página e elementos da interface cortados pela borda).

## Critérios de aceite

1. **Argumentos lidos.** Dados uma vista (`rua`, `casa` ou `movel:<id>` de um móvel do jogo atual), um tamanho (`celular`, 390x844, ou `computador`, 1280x800), um estado opcional e `--terreno n1|n2|n3` opcional, quando a ferramenta lê os argumentos, então devolve o pedido com a vista, o tamanho em pixels, o estado (`abertura` se faltar) e o terreno (o atual se faltar); e com vista, tamanho, móvel, estado, terreno ou opção desconhecidos, ou argumento sobrando, então sai com código 2 e uma mensagem que diz o que vale.
2. **Sem inventar o que não existe.** Dado um estado ou terreno que o jogo atual ainda não tem (hoje o `rancho` e os terrenos `n2` e `n3`), quando o comando roda, então sai com código 2 antes de abrir o navegador, com uma mensagem dizendo que aquilo ainda não existe no jogo, e não salva foto.
3. **Elementos fora da tela.** Dados os retângulos dos elementos da interface e o tamanho da janela, quando a ferramenta confere, então lista, com o mesmo critério do `foraDaJanela` dos testes do mundo (passa meio pixel de qualquer borda), cada elemento cortado ou todo fora, como `nome x,y larguraxaltura`, com o nome vindo do `aria-label` ou do primeiro texto, com os espaços juntados; e ignora o que cabe.
4. **Fotos de verdade.** Dado o repositório com as dependências instaladas, quando `npm run foto -- casa celular` roda, então o Vite sobe sozinho, o PNG sai na pasta de fotos (`fotos/`, fora do git, ou `--saida`) com 390x844 no perfil de celular do `inspecionar` (densidade 3 e toque), com a casa inteira, o caminho, os erros de console, os de página e os elementos fora da tela são impressos, o servidor é encerrado e o código de saída é 0; e `movel:geladeira computador semana-3` sai com o balão da geladeira na semana 3, em 1280x800.
5. **Erro de página.** Dado um erro de página durante a foto, quando o comando termina, então o erro é listado e o código de saída é 1.
6. **Falha e limite de tempo.** Dada uma etapa que lança erro ou um limite total de tempo estourado, quando o comando termina, então diz qual etapa falhou ou travou, lista os erros de console e de página já coletados, salva a foto do estado em que parou (`<nome>_falha.png`), se der, encerra o servidor e sai com código 1.

## Decisões

- **Vite em modo de desenvolvimento**, com o gancho de leitura `window.__mundo` que já existe (fora do build de produção); nenhum gancho novo no jogo.
- **Estados jogados pela interface**, como o jogador: avançar a semana, escolher a primeira saída do evento urgente e fechar o balanço. O jogo abre na semana 2 do mês 1 (dados de exemplo do mundo), por isso há o estado `abertura` (padrão, nada jogado); `inicio-do-mes` é a semana 1 do mês 2, depois do balanço; `semana-3` é um avanço depois da abertura.
- **Aviso temporário:** antes da foto, a ferramenta espera o aviso rápido ("Escolhido: ...") sumir, além das animações e da câmera. `inicio-do-mes` e `semana-3` exigem também que não haja urgente nem balanço aberto.
- **Limite total** de 150 s (`FOTO_LIMITE_MS` nos testes) e de 60 s por espera; `FOTO_INJETAR` roda um script antes da página, só para os testes de erro.
- **Vistas:** `rua` é o enquadramento inicial; `casa` centra a câmera na casa e procura a menor distância em que ela cabe inteira entre a barra e o botão de avançar, com o telhado sumido; `movel:<id>` abre o balão do móvel pelo botão acessível dele. Os ids dos móveis vêm de `src/mundo/regras/objetos.js`.
- **Código de saída:** 2 para argumento inválido ou o que o jogo ainda não tem; 1 para erro de página, falha numa etapa ou limite estourado; console com erro só é listado.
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
| 3. Elementos fora da tela | `tests/unidade/foto.test.js` |
| 4. Fotos de verdade | `tests/navegador/foto.test.js` |
| 5. Erro de página | `tests/navegador/foto.test.js` (erro injetado) |
| 6. Falha e limite de tempo | `tests/navegador/foto.test.js` (gancho quebrado e limite curto) |
