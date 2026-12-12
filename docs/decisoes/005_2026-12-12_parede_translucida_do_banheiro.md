# Decisão 005: parede translúcida do banheiro

**Data:** 2026-12-12 · **Decidido por:** pessoa usuária (aprovou o interior da casa no Modelar e a exceção)

**Contexto.** A [decisão 003](003_2026-12-11_loop_da_semana_bens_e_casa.md) (parte F) permite transparência só na tela de sombreamento e no plástico da estufa. O interior da casa aprovado no Modelar (rascunho/jogo, commits `03c08aa7` a `dff48fe5`) tem as divisórias do banheiro finas, até o teto e quase transparentes, para o vaso, a pia e o box aparecerem de cima. Sem a exceção, as casas novas e o micro-ondas não entravam no jogo.

**Decisão.**
- Entra uma terceira exceção de transparência: o material `parede-translucida` (`#E9E0CE`, a cor do creme, opacidade 0,3), em `BLEND`, dos dois lados.
- Ela vale só nas divisórias do banheiro (malhas `divisoriaLeste`, `divisoriaSulA` e `divisoriaSulB`) das casas `jogo-casa-jogador-n1`, `-n2` e `-n3`. Nenhuma outra peça, malha ou parede pode ser translúcida.
- Tocar numa divisória abre "Paredes de dentro", como as muretas de antes. A cor delas não muda com o nível da parede interna: continuam translúcidas em todos os níveis.

**Consequências.** O gate dos modelos (`tools/verificar_modelos.mjs`, `transparentes` de `src/compartilhado/visual/orcamento.json`) confere a peça e a malha. O guia de estilo dos modelos e o guia do mundo registram a exceção. O que a decisão 003 diz sobre transparência vale com esta exceção.
