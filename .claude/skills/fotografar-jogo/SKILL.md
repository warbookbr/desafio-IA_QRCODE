---
name: fotografar-jogo
description: Fotografa o jogo Casa em Dia num tamanho, vista e estado dados (npm run foto) e lista erros de console, de página e elementos cortados pela borda. Use para conferir uma mudança visual, revisar a interface no celular ou no computador ou anexar uma imagem a um PR, em vez de escrever um script de Playwright avulso.
---

# Fotografar o jogo

## Quando usar

- Depois de mexer na cena, na interface ou num modelo, para ver o resultado.
- Na revisão de um PR, para conferir um critério visual no celular e no computador.
- Para checar se algum botão, medidor ou balão sai da tela.

Não use para testes automatizados: critério de aceite vira teste em `tests/navegador/` ou `src/**/testes/navegador/`. Para o build publicado, use `npm run inspecionar`.

## Como usar

Na raiz do repositório, com `npm ci` feito:

```
npm run foto -- <rua|casa|movel:<id>> <celular|computador> [tela-inicial|abertura|oferta|rancho|resumo|semana-3|balanco|inicio-do-mes] [--terreno n1] [--saida pasta]
```

Exemplos:

```
npm run foto -- casa celular
npm run foto -- movel:geladeira computador semana-3
npm run foto -- rua celular inicio-do-mes
```

1. Rode o comando; ele sobe e encerra o Vite sozinho (cerca de 10 s). Uma falha pode levar até 1 minuto (cada espera tem 60 s; o limite total é 150 s): não interrompa antes.
2. Leia a linha `Foto: <caminho>` e abra o PNG com a ferramenta de leitura de imagens.
3. Confira as listas impressas: erros de console, erros de página e elementos fora da tela (`nome x,y larguraxaltura`). Qualquer item é achado para corrigir ou relatar.
4. Código 1: erro de página, ou uma etapa falhou ou travou; a saída diz qual etapa e aponta `<nome>_falha.png`, a foto de onde parou. Código 2: argumento inválido ou algo que o jogo ainda não tem (os terrenos `n2` e `n3`); não contorne, relate que ainda não existe.

As fotos ficam em `fotos/`, fora do git: não as commite. Referência completa: seção "Fotografar o jogo" em `docs/frentes/evals.md`.
