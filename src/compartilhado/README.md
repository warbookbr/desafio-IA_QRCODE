# Compartilhado

O que mais de um módulo usa: o sorteio com semente, a detecção de WebGL, a cena mínima e as peças da página (carregamento, aviso e estado). A paleta e o carregamento cartoon dos modelos têm módulo próprio em [`visual/`](visual/README.md); o som, em `som/`.

## Responsabilidade

| Faz | Não faz |
|---|---|
| Código usado por mais de um módulo | Não contém regra de um minijogo nem do mês |
| Sorteio com semente em `regras/`, JavaScript puro | Não importa nenhum outro módulo de `src/` |

## Estrutura

| Pasta | O que guarda |
|---|---|
| `regras/` | JavaScript puro, testado sem navegador (gate de arquitetura) |
| `cena/` | Three.js e WebGL |
| `interface/` | Peças da página (DOM e CSS) |
| `testes/` | Testes do módulo, descobertos sozinhos pelo `npm run teste` |
| `som/` | Módulo próprio, com subíndice em [`som/README.md`](som/README.md) (frente de sons) |

## Arquivos

| Arquivo | O que é |
|---|---|
| `README.md` | Este subíndice |
| `regras/aleatorio.js` | Sorteio com semente (mulberry32): a mesma semente gera a mesma partida |
| `cena/suporte_webgl.js` | Detecta se o navegador tem WebGL 2 (o que o Three.js pede), sem carregar o Three.js |
| `interface/aviso.js` | Mensagem de erro no lugar da cena |
| `interface/carregando.js` | Esconde a tela de carregamento |
| `interface/estado.js` | Marca `data-estado` na página (`pronta`, `sem-webgl`, `erro`), lido pela inspeção |
| `interface/estilos.css` | Estilos da página |
| `testes/` | Testes do módulo (`aleatorio.test.js`: semente fixa e valores conhecidos; `suporte_webgl.test.js`: só WebGL 2 conta) |
