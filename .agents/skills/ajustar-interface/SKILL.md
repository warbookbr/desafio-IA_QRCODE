---
name: ajustar-interface
description: Receita para mudar o painel web (`modules/api_ui/static/`) com o servidor de demonstração e a auditoria da interface, sem internet e sem tocar no `data/app.db`. Use antes de mexer em HTML, CSS ou JS do painel.
---

# Ajustar a interface do painel

Os comandos abaixo já existem e são cobertos pelos testes `lento` (`tests/test_ferramentas_dev.py`). Em Windows, troque `.venv/bin/python` por `.\.venv\Scripts\python.exe`.

## Antes de mudar

1. Regras que os gates conferem: no máximo 300 linhas por arquivo de `static/` (`AGENTS.md`); cores só em `static/tokens.css` e fontes, espaços e raios só pelas variáveis dele (`tests/test_interface_estilo.py`); dados da nota entram como texto, nunca como HTML (`test_painel_nao_monta_html_com_dados_da_nota`).
2. Rode a auditoria e guarde o resultado para comparar:
   `.venv/bin/python scripts/dev/auditar_interface.py --sem-internet`
   Ela sobe o servidor de demonstração sozinha, abre o painel em desktop, 1024 px, 820 px e celular, e salva screenshots em `auditoria_interface/` (fora do git).

## Durante a mudança

- Para ver o painel no navegador: `.venv/bin/python scripts/dev/servidor_demo.py` e abra `http://127.0.0.1:8001`. Banco temporário, notas de exemplo e SEFAZ simulada. Com `DEMO_SEM_NOTAS=1`, sobe com o banco vazio.
- Regra de negócio não vai para o JS. Se a tela precisa de um número ou de um critério (por exemplo, o selo "baixa" da certeza), ele vem pronto da API.
- Rode o Gate 1 a cada passo: `.venv/bin/python scripts/gates.py rapido`.

## Depois da mudança

1. Rode a auditoria de novo e compare os screenshots com os de antes. Ela termina com código 1 se achar erro no console, requisição com falha, sobreposição, conteúdo que transborda ou rolagem horizontal no celular.
2. Se o Resumo mudou de aparência, regrave a captura do README: `.venv/bin/python scripts/dev/capturar_readme.py`. O Gate 1 lembra disso quando `static/` muda e a imagem não.
3. Rode o Gate 2 (`scripts/gates.py completo`) e o Gate 3 (`scripts/gates.py lento`), que inclui a auditoria.
4. Não commite `auditoria_interface/`.

Se o Chromium do Playwright não estiver instalado, rode uma vez `.venv/bin/python -m playwright install chromium` ou aponte `CHROMIUM_EXECUTAVEL` para um Chromium já instalado.
