# Corrida do Carrinho

Jogo 3D curto, divertido e educativo sobre saúde financeira e alimentar. O jogador pilota um carrinho por um mercado, com tempo e orçamento limitados, para comprar a lista da semana. No caixa, a partida vira uma nota fiscal com o resumo do que foi gasto e de quanto da compra foi ultraprocessado.

É um extra do projeto [Monitor de NFC-e](https://github.com/warbookbr/desafio-IA_QRCODE) e fica só nesta branch (`jogo`), fora do pacote de entrega. Roda no GitHub Pages, sem servidor.

> Em construção. O estado de cada fase está em [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Por onde começar

- O que o jogo é e as regras: [`docs/JOGO.md`](docs/JOGO.md).
- Como o jogo é construído e mantido por agentes de IA: [`docs/FLUXO.md`](docs/FLUXO.md).
- Regras para quem trabalha no código: [`AGENTS.md`](AGENTS.md).

## Como rodar

Precisa do Node 22.12 ou mais novo.

```bash
npm ci                                  # instala as dependências
git config core.hooksPath .githooks     # ativa o gate rápido no commit (uma vez por clone)
npm run dev                             # abre o jogo em modo de desenvolvimento
npm run gates                           # roda todos os gates (lint, testes, build, peso, licenças e inspeção)
```

Os demais comandos estão no [`AGENTS.md`](AGENTS.md#comandos).

## Privacidade

O jogo não usa analytics, cookies nem qualquer rastreamento, e não guarda nada fora do próprio navegador.

## Créditos

Os modelos 3D foram gerados com o [nos-modelar](https://github.com/warbookbr/nos-modelar) e os sons com o [nos-sonorizar](https://github.com/warbookbr/nos-sonorizar). Os produtos e seus grupos NOVA vêm do conjunto de avaliação do Monitor de NFC-e, só com descrições de produtos, sem dados pessoais.

## Licença

Código e documentos sob a licença [MIT](LICENSE). As bibliotecas de terceiros mantêm as suas licenças, listadas em [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) (gerado por `npm run licencas:gerar`).
