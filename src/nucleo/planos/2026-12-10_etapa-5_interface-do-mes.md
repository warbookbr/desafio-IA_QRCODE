# Plano: Núcleo, etapa 5: interface do mês

**Status:** Em andamento
**Frente:** Núcleo · **Etapa:** 5

## Objetivo

O mês ganha tela. A entrada do jogo (e o Pages) passa a abrir na casa: o jogador vê a casa, o calendário do mês com as partidas que a energia permite, escolhe o minijogo, fecha o mês, lê o balanço e decide o que fazer com a sobra (reserva ou melhoria da casa, à vista ou parcelada). O progresso fica salvo só no navegador (`localStorage`), gravado no começo de cada mês, como decidido na etapa 2.

A etapa também fecha a pendência da etapa 4, o equilíbrio da saúde, com a decisão do orquestrador:
- as partidas de recuperação só devolvem o que o mês tirou;
- a cesta comprada abaixo de 70% da cesta de referência tira saúde, proporcional ao que faltou.

## Critérios de aceite

1. **Recuperação só devolve o que o mês tirou.** Dado um mês que começou com saúde S e bônus de saúde da casa B, quando uma partida de recuperação (a que gasta energia) pede mais saúde, então a saúde depois dela não passa de S + B, o que passou aparece em `saudeCortadaPelaRecuperacao` e não conta no teto de ±20; e quando a partida tira saúde, ou o resultado não gasta energia (as compras), então ele entra como antes, só com o teto de ±20.
2. **Cesta abaixo de 70% tira saúde.** Dado um mês fechado, quando a comida comprada (a soma de quantidade vezes preço dos itens dos resultados) fica abaixo de 70% da cesta de referência (as compras planejadas, R$ 1.275,00, que dão R$ 892,50), então a saúde cai `ceil(10 × falta / 892,50)`, de 1 a 10, dentro do teto de ±20 do mês (o que o teto corta aparece em `saudeCortadaPeloTeto`), e o balanço traz `cestaDoMes` (comprada, referência, mínima, pedida e aplicada); e quando a comida chega a 70%, então nada muda.
3. **Saúde que não satura.** Dados os robôs da casa nos cenários da etapa 4 (50 sementes, 24 meses, sem imprevisto e com o imprevisto de R$ 600,00 nos meses 2, 6 ou 10), quando os meses fecham, então a saúde do paciente fica à frente da do apressado no mês 12 em todas as sementes de todos os cenários, o bônus de saúde da casa aplicado ao paciente em 24 meses passa de 10 pontos na média, e o eval do núcleo traz essas duas métricas com limite na metade do valor de hoje; e os robôs do mês continuam com a saúde do gastador abaixo da dos outros dois.
4. **O que as etapas 2 a 4 garantiram continua.** Dados os testes das etapas 2 a 4, quando rodam com as regras novas, então passam, com as mudanças de número que as duas regras explicam (o mês sem comida perde 10 de saúde e a recuperação não leva ninguém acima do começo do mês), registradas neste plano.
5. **Tipo do minijogo.** Dado um minijogo registrado com `tipo` `"compras"` ou `"recuperacao"` (sem `tipo`, recuperação), quando a lista é lida, então cada um vem com o tipo; e dado um tipo desconhecido, quando é registrado, então é recusado com mensagem em português.
6. **Calendário do mês.** Dado um mês com energia E, quando a tela monta o calendário, então ele tem um dia de compras (sem custo de energia, uma vez por mês) e `floor(E / 20)` dias de partida de recuperação, cada partida jogada gasta 20 e marca o dia com o nome do minijogo e o resumo, e sem energia ou com as compras feitas o minijogo correspondente aparece indisponível, com o motivo.
7. **Estado vazio.** Dado o registro do jogo sem minijogos, quando a tela da casa abre, então ela diz com clareza que ainda não há minijogos, sem botão quebrado, e o mês ainda pode ser fechado.
8. **Mês completo jogável.** Dado um minijogo de compras e um de recuperação falsos, registrados só no teste, quando o jogador escolhe as compras, joga as partidas que a energia permite e fecha o mês, então o balanço mostra a situação, o cartão, a reserva, a saúde, a cesta e a energia do mês seguinte, e o mês seguinte começa com as consequências (saldo, saúde, energia).
9. **Decisões do fim do mês.** Dado o balanço e o mês seguinte já começado, quando o jogador guarda na reserva, retira dela ou compra uma melhoria à vista ou parcelada, então o mês muda pelas regras da etapa 4, a tela mostra antes da compra quanto sobra para a comida e o custo do parcelamento (parcela e juros), e uma ação recusada mostra a mensagem das regras sem mudar nada.
10. **Progresso salvo.** Dado um jogo em andamento, quando um mês começa, então o início dele é gravado na chave versionada `corrida-do-carrinho.progresso.v1`, e quando a página recarrega, então o jogo volta ao começo desse mês, com o mesmo saldo, saúde, energia, reserva, cartão e casa.
11. **Dado corrompido ou de versão antiga.** Dado um progresso com JSON inválido, campo fora do formato, número de versão diferente ou uma chave de versão antiga, quando a página abre, então o jogo recomeça do mês 1 com um aviso claro, apaga o que não serve e não quebra.
12. **Recomeçar.** Dado um jogo em andamento, quando o jogador aperta "Recomeçar", então uma confirmação pergunta antes; cancelar não muda nada e confirmar apaga o progresso e começa o mês 1.
13. **Tela da casa.** Dada a tela da casa com WebGL, quando ela abre, então a cena mostra o chão, a casa e um marcador por âncora (porta, geladeira, fogão, mesa, cama, horta), com as melhorias compradas em destaque; e dado um GLB com as âncoras, quando ele substitui a casa provisória, então os marcadores vão para as posições das âncoras do modelo (testado com um GLB falso).
14. **Sem WebGL.** Dado um navegador sem WebGL, quando a página abre, então aparece um aviso em português que cita o WebGL, a casa é desenhada em 2D, nenhum canvas é criado e o mês inteiro funciona.
15. **Teclado e foco.** Dada a tela, quando o jogador usa só o teclado, então todos os controles são alcançáveis com Tab, na ordem da tela, com foco visível, o botão de som continua o primeiro, e os alvos têm pelo menos 44 px.
16. **O que muda é anunciado.** Dada uma partida, uma ação na casa ou o fechamento do mês, quando o estado muda, então uma região `aria-live` anuncia o que mudou (saldo, saúde, energia ou a mensagem de erro).
17. **360 px e movimento reduzido.** Dada uma tela de 360 px de largura, quando a casa e o balanço abrem, então não há rolagem horizontal; e dado `prefers-reduced-motion`, quando a página abre, então não há animação nem movimento de câmera.
18. **A entrada continua inspecionável.** Dado o build, quando `npm run inspecionar` roda, então a tela de carregamento aparece antes, a cena da casa desenha chão e céu no computador e no celular, sem WebGL aparece o aviso, e o botão de som continua funcionando.
19. **Espaço da dica.** Dada a tela da casa e a do balanço, quando abrem, então há um espaço para uma dica curta com a fonte escrita, preenchido por enquanto com uma dica provisória do próprio núcleo (o conteúdo novo entra depois do PR #16).

## Equilíbrio da saúde

**Regra 1, recuperação:** a partida que gasta energia (`custoEnergia > 0`) é de recuperação. O ganho de saúde dela não passa de `saudeMaximaDaRecuperacao`: a saúde do começo do mês com o bônus da casa já aplicado. A perda passa inteira. As compras não gastam energia e continuam subindo a saúde (até o teto de ±20). Ficar a energia como marca da recuperação segue o `docs/JOGO.md` ("minijogos de recuperação gastam energia"), sem campo novo no contrato.

**Regra 2, cesta:** a cesta de referência é a das compras planejadas (`COMPRAS_PLANEJADAS_CENTAVOS`, R$ 1.275,00, 1,5 cesta do DIEESE, a mesma do conteúdo). A comida comprada no mês é a soma dos itens dos resultados (quantidade vezes preço). No fechamento, abaixo de 70% (R$ 892,50), a saúde cai `ceil(10 × (892,50 − comprada) / 892,50)`: sem comida nenhuma, 10, o mesmo que a pior partida. Entra no teto de ±20 do mês.

**Números (50 sementes, médias, com as partidas de recuperação; `jogarMeses`):**

| Robô | Saúde no mês 12, antes | Depois | Mínimo no mês 12, depois | Bônus de saúde da casa aplicado em 24 meses, antes / depois (possível) |
|---|---|---|---|---|
| Apressado | 100 | 65,7 | 62 | 9,9 / 38,2 (46) |
| Paciente | 100 | **92,5** | 88 | 0,3 / **14,5** (34) |
| Cartão sem a geladeira | 100 | 99,9 | 98 | — |
| Uma por mês | 100 | 78,7 | 75 | — |
| À vista sem reserva | 100 | 94,6 | 92 | — |
| Não guarda e não compra | 100 | 95,3 | 92 | — |

- O paciente passa o apressado no mês 12 em 50 de 50 sementes, sem imprevisto e com o imprevisto nos meses 2, 6 e 10 (com imprevisto: 88,3, 90,5 e 92,5 contra 57,5).
- Antes, todos chegavam a 100 entre os meses 6 e 7; agora o paciente chega no mês 14 e o apressado no 20, em média. A casa deixa de ser anulada: o bônus aplicado ao paciente sai de 0,3 para 14,5 pontos em 24 meses.
- A saúde que a cesta tira do apressado soma 23,5 pontos em 24 meses (31,5 com o imprevisto); o paciente nunca perde por ela.
- O patrimônio não muda: a decisão mexe só na saúde.
- Robôs do mês, saúde média no mês 6: gastador 49,2 → 47,3, equilibrado 100 → 77,3, poupador 99,4 → 71,0. A diferença poupador menos gastador cai de 50,2 para 23,7: antes ela vinha da saturação. O limite dessa métrica no eval (25, a metade do valor antigo) passa a 12, a metade do valor de hoje, como as métricas novas.

**Métricas novas no eval do núcleo**, com limite na metade do valor de hoje:
- `casa_paciente_menos_apressado_saude_mes12`: hoje 26,8; mínimo 13;
- `casa_paciente_bonus_de_saude_da_casa_24m`: hoje 14,5; mínimo 7;
- `casa_apressado_saude_perdida_pela_cesta_24m`: hoje 23,5; mínimo 11.

## Desenho

- **Regras puras (`regras/`), testadas em unidade.**
  - `equilibrio_da_saude.js`: as duas regras acima.
  - `progresso.js`: a chave versionada, gravar e ler o progresso (texto do `localStorage` entra e sai como texto; quem toca o `localStorage` é a interface).
  - `tela_do_mes.js`: o estado da tela sem DOM: calendário, opções de minijogo com o motivo da indisponibilidade, opções da casa com a sobra para a comida e o custo do parcelamento, linhas do balanço e a dica provisória.
  - `ancoras_da_casa.js`: as seis âncoras (as cinco melhorias e a porta), com nome e posição provisória.
- **DOM (`interface/`)**, até 300 linhas por arquivo: o controle do jogo (estado, `localStorage`, aviso), a tela da casa, a do balanço, o painel do dinheiro, a confirmação (`<dialog>` nativo) e o CSS.
- **Cena 3D (`cena/casa.js`):** céu, chão, uma casa de blocos e um marcador por âncora, desenhada sob demanda (sem laço de animação, o que já respeita o movimento reduzido). O GLB da casa, quando a frente de Modelos 3D entregar, entra por `carregarModeloCartoon` e `ancorasDoModelo` move os marcadores para as âncoras dele; o teste usa o GLB mínimo de `src/compartilhado/visual/testes/glb_minimo.js`.
- **Sem WebGL:** a casa em 2D (planta em HTML com as seis âncoras) no lugar da cena, o aviso como faixa no topo e o jogo igual.
- **Minijogos:** a lista vem de `criarRegistroDoJogo()`. O minijogo pode declarar `tipo` (`"compras"` ou `"recuperacao"`); a tela usa o tipo para o custo de energia (0 ou 20). Quando o orquestrador registrar o Compras em cartões, ele declara `tipo: "compras"`.
- **Entrada (`src/main.js`, `index.html`):** a tela do mês. O botão de som vai para o cabeçalho, como primeiro controle; a tela de carregamento e o estado da página (`pronta`, `sem-webgl`, `erro`) continuam como a inspeção espera.

## Formato do progresso

Chave `corrida-do-carrinho.progresso.v1`, um JSON `{ "versao": 1, "inicio": { ... } }`, em que `inicio` é o início do mês das regras (`inicioDoProximoMes`), validado por `iniciarMes` ao ler. Qualquer outra chave `corrida-do-carrinho.progresso.v<n>` é de versão antiga: é apagada, com aviso. O que acontece dentro do mês (partidas, compras) não é gravado: recarregar volta ao começo do mês, com os mesmos sorteios.

## Como fazer

1. Teste que falha e as duas regras de saúde em `regras/mes.js` e `regras/balanco.js`; ajustar os testes das etapas 2 a 4 onde a regra muda o número; métricas novas no eval.
2. `tipo` no registro.
3. `progresso.js`, `tela_do_mes.js` e `ancoras_da_casa.js`, com teste em unidade.
4. `cena/casa.js` e o teste do GLB falso.
5. `interface/` e a entrada; testes de navegador em `tests/navegador/tela_do_mes.test.js` (vão para `src/nucleo/testes/navegador/` quando o projeto `navegador` descobrir essa pasta, depois do PR #15), num servidor do Vite com uma página de teste que registra os minijogos falsos.
6. Atualizar o `README.md` do núcleo e o `ROADMAP.md`.

## Pronto quando

- [ ] Cada critério de aceite tem teste.
- [ ] Gates passando localmente e no CI.

## Como cada critério é verificado

| Critério | Teste |
|---|---|
| 1. Recuperação só devolve o que o mês tirou | `src/nucleo/testes/equilibrio_da_saude.test.js` |
| 2. Cesta abaixo de 70% tira saúde | `src/nucleo/testes/equilibrio_da_saude.test.js` |
| 3. Saúde que não satura | `src/nucleo/testes/robos_da_casa.test.js`; métricas no eval do núcleo (`src/nucleo/robos/eval.js`) |
| 4. O que as etapas 2 a 4 garantiram continua | `src/nucleo/testes/` (todos) |
| 5. Tipo do minijogo | `src/nucleo/testes/registro.test.js` |
| 6. Calendário do mês | `src/nucleo/testes/tela_do_mes.test.js` |
| 7. Estado vazio | `src/nucleo/testes/tela_do_mes.test.js` e `tests/navegador/tela_do_mes.test.js` |
| 8. Mês completo jogável | `tests/navegador/tela_do_mes.test.js` |
| 9. Decisões do fim do mês | `src/nucleo/testes/tela_do_mes.test.js` e `tests/navegador/tela_do_mes.test.js` |
| 10. Progresso salvo | `src/nucleo/testes/progresso.test.js` e `tests/navegador/tela_do_mes.test.js` |
| 11. Dado corrompido ou de versão antiga | `src/nucleo/testes/progresso.test.js` e `tests/navegador/tela_do_mes.test.js` |
| 12. Recomeçar | `tests/navegador/tela_do_mes.test.js` |
| 13. Tela da casa | `src/nucleo/testes/casa_3d.test.js` e `tests/navegador/tela_do_mes.test.js` |
| 14. Sem WebGL | `tests/navegador/tela_do_mes.test.js` e `npm run inspecionar` |
| 15. Teclado e foco | `tests/navegador/tela_do_mes.test.js` e `tests/navegador/botao_som.test.js` |
| 16. O que muda é anunciado | `tests/navegador/tela_do_mes.test.js` |
| 17. 360 px e movimento reduzido | `tests/navegador/tela_do_mes.test.js` |
| 18. A entrada continua inspecionável | `npm run inspecionar`, `tests/navegador/inspecionar.test.js` e `tests/navegador/botao_som.test.js` |
| 19. Espaço da dica | `src/nucleo/testes/tela_do_mes.test.js` e `tests/navegador/tela_do_mes.test.js` |
