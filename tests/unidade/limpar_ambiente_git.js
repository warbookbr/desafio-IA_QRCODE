// Carregado antes de cada arquivo de teste (setupFiles do Vitest).
// O git exporta GIT_DIR, GIT_INDEX_FILE e outras variáveis para o hook de
// pre-commit; num worktree vinculado, um `git init` feito por um teste em pasta
// temporária herdaria GIT_DIR e mexeria no repositório real (chegou a gravar
// core.bare = true). Os testes nunca devem herdar a localização do repositório.
const VARIAVEIS_DE_LOCALIZACAO = [
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_COMMON_DIR",
  "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_PREFIX",
];

for (const nome of VARIAVEIS_DE_LOCALIZACAO) delete process.env[nome];
