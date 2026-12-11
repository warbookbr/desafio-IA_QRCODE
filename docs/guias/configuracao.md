# Configuração e critérios do resumo

## O que o resumo leva em conta

- **Ultraprocessados:** bom até 20% do valor gasto em alimentos, atenção até 40% e alto acima disso. A faixa é uma escolha do projeto, baseada no Guia Alimentar para a População Brasileira.
- **Parte da renda:** a comparação usa a Pesquisa de Orçamentos Familiares (POF 2017-2018) do IBGE.
- O resumo avalia a qualidade das compras da casa pelo valor gasto, não o que cada pessoa come. É uma orientação geral e não substitui um nutricionista.

Fontes e números de referência: [`pesquisa/002_2026-12-08_referencias_feedback.md`](../pesquisa/002_2026-12-08_referencias_feedback.md).

## Configuração opcional

Copie `.env.example` para `.env` se quiser mudar algo.

| Variável | Para que serve |
|---|---|
| `IA_BASE_URL` | Endereço de um serviço de IA compatível com a OpenAI (ex.: Gemini ou OpenAI; exemplos no `.env.example`) |
| `IA_API_KEY` | Chave desse serviço |
| `IA_MODELO` | Modelo que reescreve o texto do resumo (ex.: `gemini-2.5-flash`) |
| `DATABASE_PATH` | Onde fica o banco |
| `APP_PORT` | Porta do app |
| `APP_HOST` | Endereço em que o app escuta. Padrão `127.0.0.1`: só o seu computador abre o painel. O app não tem login; com `0.0.0.0`, quem estiver na mesma rede vê suas notas e sua renda |
| `LOG_NIVEL` | Quanto o app registra no terminal: `DEBUG`, `INFO` (padrão), `WARNING`, `ERROR` ou `CRITICAL`. Os logs nunca trazem CPF, chave de acesso, link do QR Code, renda nem chave de API |

A IA externa só é usada com as três `IA_*` preenchidas; se a chamada falhar, o resumo usa o texto do próprio app. Deixe as três vazias para não usar a IA externa: com só uma ou duas preenchidas, o app não sobe e diz qual falta. O app também não sobe com porta fora da faixa de 1 a 65535 ou com nível de log desconhecido; a mensagem diz qual variável corrigir. As demais estão descritas no próprio `.env.example`.
