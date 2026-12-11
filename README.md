# Casa em Dia

Jogo calmo e educativo sobre saúde financeira e alimentar, visto de cima, numa casa simples que melhora aos poucos. Cada semana tem uma escolha; cada mês, a renda, as contas, as compras do mês (no Mercadão ou no Mercadinho da esquina) e o balanço, com consequências no mês seguinte. Minijogos curtos movimentam o dinheiro, a saúde e o bem-estar: cortar a grama, as férias da família, a corrida do carrinho no mercado, uma corrida pela feira, um jogo da memória e um tabuleiro de finanças.

É um extra do projeto [Monitor de NFC-e](https://github.com/warbookbr/desafio-IA_QRCODE) e fica só nesta branch (`jogo`), fora do pacote de entrega. Roda no GitHub Pages, sem servidor.

> Em construção. O andamento de cada frente está em [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Por onde começar

- O que o jogo é e as regras: [`docs/JOGO.md`](docs/JOGO.md).
- O que falta e o que anda em paralelo: [`docs/ROADMAP.md`](docs/ROADMAP.md), com um roadmap em cada frente.
- Como o jogo é construído e mantido por agentes de IA: [`docs/FLUXO.md`](docs/FLUXO.md).
- Regras para quem trabalha no código: [`AGENTS.md`](AGENTS.md).
- Mapa dos arquivos: [`INDEX.md`](INDEX.md), com um subíndice no README de cada módulo.

## Como rodar

Precisa do Node 22.12 ou mais novo.

```bash
npm ci                                  # instala as dependências
git config core.hooksPath .githooks     # ativa o gate rápido no commit (uma vez por clone)
npm run dev                             # abre o jogo em modo de desenvolvimento
npm run gates                           # roda todos os gates (lint, testes, build, peso, licenças e inspeção)
```

Os demais comandos estão no [`AGENTS.md`](AGENTS.md#comandos).

## Gates e CI

- O pre-commit roda o gate rápido roteado: olha os arquivos em stage e roda só o que a mudança afeta (lint nos JS alterados, os testes ligados a eles e os verificadores das pastas tocadas). Arquivo de configuração ou sem rota faz rodar o lint e todos os testes de unidade.
- O `npm run gates` roda tudo: os 13 passos, do lint à inspeção no navegador, e imprime no fim o tempo de cada passo.
- O CI roda os 13 passos em todo PR para a `jogo` (só no `pull_request`, um disparo por commit), divididos em jobs paralelos: um com os passos rápidos (`node tools/gates.mjs completo --sem-navegador`) e o teste de navegador em 3 partes (`--so-navegador --parte i/3`, com o `--shard` do Vitest); o job `gates` só fica verde se todos passarem. Antes de publicar no Pages, o push na `jogo` roda o `npm run gates` inteiro, num job só.
- `node tools/gates.mjs rapido --explicar` mostra o que rodaria e por quê, sem rodar nada.

Detalhes em [Gates roteados](docs/frentes/evals.md#gates-roteados).

## Privacidade

O jogo não usa analytics, cookies nem qualquer rastreamento, e não guarda nada fora do próprio navegador.

## Créditos

O jogo reaproveita ferramentas dos meus outros repositórios:

- [nos-modelar](https://github.com/warbookbr/nos-modelar): os modelos 3D.
- [nos-sonorizar](https://github.com/warbookbr/nos-sonorizar): os sons.
- [Monitor de NFC-e](https://github.com/warbookbr/desafio-IA_QRCODE) (branch `main`): os produtos e os seus grupos NOVA, do conjunto de avaliação, só com descrições de produtos, sem dados pessoais.

## Licença

Código e documentos sob a licença [MIT](LICENSE). As bibliotecas de terceiros mantêm as suas licenças, listadas em [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) (gerado por `npm run licencas:gerar`).
