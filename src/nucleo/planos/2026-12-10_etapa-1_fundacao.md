# Plano: Núcleo, etapa 1: fundação

**Status:** Em andamento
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

- [ ] Cada critério de aceite tem teste ou verificação automática.
- [ ] Gates passando localmente e no CI.
