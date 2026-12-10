# Plano: Sons, etapa 1: runtime de som

**Status:** Concluído (PR #7)
**Frente:** Sons · **Etapa:** 1

## Objetivo

Trazer para o jogo o runtime do [nos-sonorizar](https://github.com/warbookbr/nos-sonorizar) (MIT, mesmo autor), que toca uma receita de som na hora com Web Audio, mais um botão de som na página. O som começa desligado e, desligado, não cria nem toca nada. Nenhum som de jogo ainda: só uma receita de exemplo, tocada quando o jogador liga o som.

## Critérios de aceite

1. **Som desligado não toca nada.** Dado o som desligado (por padrão ou pelo botão), quando o jogo pede para tocar uma receita, então nenhum `AudioContext` é criado e nenhum nó de áudio é criado nem iniciado; se o contexto já existia, ele é suspenso ao desligar e não recebe nó novo.
2. **Começa desligado, contexto só depois de um gesto.** Dada a primeira visita (sem preferência salva), quando a página abre, então o som está desligado e não existe `AudioContext`; o contexto só é criado quando há o que tocar com o som ligado, e o primeiro caso é o clique (ou tecla) que liga o som.
3. **Preferência salva só no navegador.** Dado que o jogador liga ou desliga o som, quando a página é aberta de novo, então o estado volta do `localStorage` do navegador (nada vai para a rede); um valor estranho ou um `localStorage` indisponível (modo privado, bloqueio) resultam em som desligado sem erro.
4. **Botão acessível.** Dado o botão de som na página, quando o jogador o usa com mouse, toque ou teclado (Tab e depois Enter ou Espaço), então ele alterna o som, é um `<button>` nativo com nome acessível "Som" e anuncia o estado por `aria-pressed` (`false` desligado, `true` ligado), com o estado também escrito na tela.
5. **Uma receita de exemplo toca.** Dado o som ligado, quando a receita de exemplo (a bolha do nos-sonorizar) é tocada, então o runtime monta o grafo dela no contexto, inicia as fontes no instante atual do contexto e liga a saída num barramento do jogo (ganho mestre), que vai para a saída do contexto; a saída da receita nunca vai direto para `ctx.destination`, como pede o contrato do nos-sonorizar.
6. **Cópia fiel e com licença.** Dado o código copiado do nos-sonorizar, quando os gates rodam, então cada arquivo copiado bate com o sha256 do manifesto da cópia, o runtime volta byte a byte à assinatura do nos-sonorizar (`docs/runtime.json` de lá) quando se desfaz a única adaptação documentada e o `THIRD-PARTY-NOTICES.md` gerado por `tools/licencas.mjs` inclui o nos-sonorizar com a licença MIT completa; uma pasta copiada com manifesto mas sem arquivo de licença derruba a geração.

## Como fazer

1. **Pacote ou cópia.** O nos-sonorizar é `private`, não está no npm e não exporta módulos; usá-lo como dependência de git mudaria `package.json` e o lock (pontos quentes) e traria o repositório inteiro (bancadas, Playwright como dependência de desenvolvimento). O próprio contrato dele (`docs/CONTRATO.md`) diz que o engine copia o runtime. Então: copiar `motor/somnucleo.js` e `motor/somweb.js` para `src/compartilhado/som/nos-sonorizar/`, junto com a `LICENSE` e a receita `receitas/_bolha.json`, e um manifesto `terceiros.json` (origem, commit, licença, o sha256 de cada arquivo e o da assinatura de lá).
2. **Teste que falha primeiro** em `src/compartilhado/som/testes/`, com um `AudioContext` falso que conta os nós criados e iniciados, um armazenamento falso e um DOM falso mínimo para o botão.
3. **Regras puras** em `src/compartilhado/som/regras/`: ler e gravar a preferência (chave, valores, padrão desligado) e o estado do botão (`aria-pressed` e texto).
4. **Motor** em `src/compartilhado/som/motor.js`: guarda o estado, cria o `AudioContext` só ao tocar com o som ligado, mantém o barramento mestre, suspende o contexto ao desligar e toca receitas com `somNucleo` e `construirGrafo` do runtime copiado.
5. **Botão** em `src/compartilhado/som/interface/` (DOM e CSS): `<button type="button" aria-pressed>`, fixo no canto, com foco visível; ao ligar, toca a bolha como confirmação.
6. **Página:** `src/main.js` monta o botão quando a cena sobe (mudança mínima; `index.html` não muda).
7. **Licenças:** `tools/licencas.mjs` passa a incluir, além dos pacotes do npm, as pastas copiadas que entram no bundle: um módulo do bundle fora de `node_modules` cuja pasta (ou uma acima, até a raiz) tem `terceiros.json` traz a entrada com a licença do arquivo `LICENSE` ao lado. Teste em `tests/unidade/licencas.test.js`.
8. Atualizar `src/compartilhado/som/README.md` (seção "Arquivos") e `docs/frentes/sons.md`.

## Decisões

- **Começa desligado.** Os navegadores só deixam o áudio tocar depois de um gesto do usuário (o `AudioContext` criado antes nasce suspenso e o Chrome avisa no console). Começar desligado resolve isso sem truque e combina com o público: o jogo pode ser aberto em sala de aula ou no transporte, e som inesperado assusta. Quem liga o som com o botão faz o gesto que destrava o contexto; a preferência "ligado" fica salva e, na visita seguinte, o contexto só nasce quando algo for tocar (na etapa 2, sons de botões, isto é, também depois de um gesto).
- **Nome acessível fixo, estado no `aria-pressed`.** Trocar o rótulo junto com o `aria-pressed` faz o leitor de tela anunciar o estado em dobro ou ao contrário; o texto do estado na tela fica `aria-hidden`.
- **Uma adaptação no runtime copiado.** `somnucleo.js` usa `x == null`, que o ESLint do jogo (`eqeqeq`) recusa, e a configuração do ESLint é ponto quente. A troca por `(x ?? null) === null` tem o mesmo sentido e se desfaz por uma expressão regular; com a linha de aviso no topo, o teste `copia.test.js` desfaz as duas e confere a assinatura do nos-sonorizar. Se o orquestrador preferir a cópia exata, basta um bloco no `eslint.config.js` com `eqeqeq: ["error", "smart"]` para `src/compartilhado/som/nos-sonorizar/`.
- **Revisão do PR #7 (achados 2 a 7, corrigidos com teste):**
  - o motor guarda a intenção e não decide por `contexto.state`: desligar sempre suspende, ligar e tocar sempre retomam, e um resume que termina com o som já desligado suspende de novo;
  - criar o `AudioContext` que lança vale como sem Web Audio, com estado e ouvintes coerentes;
  - a pasta copiada tem exatamente os arquivos do manifesto; `tools/licencas.mjs` valida o manifesto (nome, versao, licenca, origem, arquivos) e recusa módulo do bundle fora dele, citando a pasta;
  - convenção: código de terceiros fica só em pastas com `terceiros.json` (README do módulo);
  - teste de navegador do botão na página e teste do `localStorage` que lança.
- **Sem `receita.js`.** A validação de receita do nos-sonorizar é opcional pelo contrato; as receitas copiadas já passaram por ela lá. Se o jogo passar a carregar receitas de fora, ela entra numa etapa seguinte.

## Pronto quando

- [x] Cada critério de aceite tem teste.
- [x] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste ou verificação |
|---|---|
| 1. Som desligado não toca nada | `src/compartilhado/som/testes/motor.test.js` (o `AudioContext` falso troca de estado só quando a promessa resolve; liga e desliga sem esperar termina suspenso e sem fonte nova; criar o contexto que lança vale como sem Web Audio) |
| 2. Começa desligado | `src/compartilhado/som/testes/motor.test.js` e `src/compartilhado/som/testes/preferencia.test.js` |
| 3. Preferência salva só no navegador | `src/compartilhado/som/testes/motor.test.js` e `src/compartilhado/som/testes/preferencia.test.js` |
| 4. Botão acessível | `src/compartilhado/som/testes/botao_som.test.js` (DOM falso) e `tests/navegador/botao_som.test.js` (build no Chromium sem tela: botão de nome "Som" com `aria-pressed`, nenhum `AudioContext` antes do gesto, Tab dá foco, Espaço liga e toca, Enter desliga) |
| 5. Uma receita de exemplo toca | `src/compartilhado/som/testes/motor.test.js` |
| 6. Cópia fiel e com licença | `src/compartilhado/som/testes/copia.test.js` (pasta com exatamente os arquivos do manifesto; licença sem manifesto) e `tests/unidade/licencas.test.js` (módulo fora do manifesto e manifesto incompleto falham citando a pasta) |
