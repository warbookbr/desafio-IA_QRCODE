# AGENTS.md - Diretrizes para Agentes de IA

## Regras de Arquitetura e Qualidade

1. **Limites de Tamanho:**
   - Arquivos Python/backend: máximo de 800 linhas.
   - Arquivos de interface/dashboard: máximo de 300 linhas.
2. **Separação de Responsabilidades:**
   - `modules/qr_sefaz/`: apenas decodificação de QR Code e extração de dados da SEFAZ.
   - `modules/ai_categorizer/`: categorização dos produtos e geração de feedback financeiro/nutricional via IA.
   - `modules/dashboard/`: apresentação textual e gráfica dos indicadores.
3. **Contrato e Testes:**
   - Toda funcionalidade implementada deve estar registrada em `docs/BASE_CONTRACT.md` e vinculada a um teste automatizado em `tests/`.
   - Nunca commitar arquivos temporários, caches ou credenciais no repositório Git.
