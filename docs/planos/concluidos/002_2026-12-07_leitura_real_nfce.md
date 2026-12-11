# Plano 002: Leitura Real da NFC-e

**Status:** Concluído
**Data:** 2026-12-07
**Fase do roadmap:** 1 — [ROADMAP](../../projeto/roadmap.md)
**Requisitos:** `REQ-01`, `REQ-02`

---

## Objetivo

Garantir que o caminho principal do desafio funciona com notas de verdade: QR Code → link da SEFAZ → itens, quantidades e valores corretos.

Hoje o leitor só foi testado com um HTML de exemplo. Nunca leu uma nota real.

## Depende de

- Duas notas reais de mercado fornecidas pelo autor (foto do QR Code ou link).

---

## Etapas

### Etapa 1 — Capturar as notas reais
- Ler o QR Code das duas notas e consultar a SEFAZ.
- Salvar o HTML retornado em `tests/fixtures/`, **anonimizado** (sem CPF nem nome do consumidor).

### Etapa 2 — Ajustar o leitor
- Comparar o que o leitor extrai com o que está impresso na nota (itens, quantidades, valores, total, data, estabelecimento).
- Corrigir `modules/qr_sefaz/scraper.py` onde houver diferença.

- Defeitos já confirmados na revisão de 2026-12-07, a corrigir aqui:
  - `validar_url_sefaz` aceita qualquer site; deve aceitar apenas endereços de SEFAZ.
  - Página sem itens é salva como nota vazia; deve ser recusada com erro.
  - Data de emissão não encontrada vira "agora"; não pode inventar dado.

- Resultado do primeiro teste com as duas notas reais (SEFAZ-RS, 6 e 15 itens):
  - QR Code lido, SEFAZ respondeu, itens/quantidades/valores extraídos corretamente.
  - **Total da nota errado:** o leitor pega a "quantidade de itens" (6 e 15) no lugar do valor pago.
  - A página traz o CPF do consumidor: anonimizar antes de virar fixture. As imagens reais do QR Code não entram no repositório (a chave dá acesso à nota); o teste usa um QR gerado com chave fictícia.

### Etapa 3 — Erros claros
- QR Code ilegível, link que não é da SEFAZ, nota não encontrada, SEFAZ fora do ar ou bloqueando: cada caso com mensagem própria, em português simples.

### Etapa 4 — Entrada alternativa
- Se a foto não for lida, permitir colar o link do QR Code na tela.
- Testado na SEFAZ-RS: **só a chave de 44 dígitos não funciona** (a consulta exige o código de segurança que vem no link). Se a pessoa colar só a chave, o sistema explica isso em vez de falhar sem motivo.

### Etapa 5 — Testes e contrato
- Um teste por nota real (a partir das fixtures) e um teste por tipo de erro.
- Teste que decodifica uma imagem de QR Code de verdade (hoje só existe o teste de imagem vazia).
- Teste da rota principal `/api/scan` com a consulta à SEFAZ simulada (hoje só `/api/scan-html` é testada).
- Atualizar `docs/projeto/contrato.md`: `REQ-01` e `REQ-02` como implementados, com os testes vinculados.

---

## Pronto quando

- [x] As duas notas reais são lidas com itens e total iguais aos da nota impressa (6 itens / R$ 51,10 e 15 itens / R$ 385,80).
- [x] Cada tipo de erro mostra uma mensagem clara.
- [x] É possível importar uma nota sem foto (colando o link).
- [x] Todos os testes passam sem usar internet (38 testes).
- [x] `BASE_CONTRACT.md` e `ROADMAP.md` atualizados.
