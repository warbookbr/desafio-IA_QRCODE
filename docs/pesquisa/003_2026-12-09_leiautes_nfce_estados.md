# 003 — Leiautes da página da NFC-e nos estados

**Fase do roadmap:** 5d (plano 014); nota cancelada ou denegada na 5f (plano 016)
**Status:** Concluída (vários estados não verificados; ver Pendências)

## Pergunta

A página que o QR Code da NFC-e abre tem o mesmo leiaute em todos os estados, e o leitor do app (`modules/qr_sefaz/scraper.py`) consegue extrair itens, total e data das notas de fora do RS?

## Fontes

| Fonte | O que é | Licença | Consultado em |
|---|---|---|---|
| Manual de Padrões Técnicos do DANFE NFC-e e QR Code, versão 5.1 (ENCAT), baixado de `dfe-portal.svrs.rs.gov.br/Nfce/Documentos` | Documento oficial: o que a consulta pública deve mostrar e a tabela de códigos de erro | Documento público oficial (só citado, não copiado) | 2026-12-09 |
| `dfe-portal.svrs.rs.gov.br/Nfce/Servicos` | Página oficial da SVRS com os autorizadores da NFC-e | Página pública oficial (só citada) | 2026-12-09 |
| `nfephp-org/sped-nfe`, `storage/wsnfe_4.00_mod65.xml` | Lista de endereços de consulta por QR Code de cada UF (`NfeConsultaQR`, produção) | MIT / LGPL-3.0 / GPL-3.0 (à escolha) | 2026-12-09 |
| `Danxoliv/smartmercado`, `smartmercado/nfce.py` e `tests/fixtures/nfce_go_real_*` | Leitor da NFC-e de Goiás com a página real da SEFAZ-GO, já anonimizada pelo autor | MIT (Copyright (c) 2026 Danxoliv) | 2026-12-09 |
| `GODEXTREME/securo`, pull request 41 | Relato do leiaute da página do ES | AGPL-3.0 (só lido; nada copiado) | 2026-12-09 |
| `Nicolaskn95/cupomhub-backend` (PR 15), `ApenasGabs/meuestoque` (issue 42), `Projetos-Pessoais-gbrito/supermarket-ultimate-agent` (PR 9) | Relatos do leiaute da página de SP | Sem licença informada (só lidos) | 2026-12-09 |
| `leonichel/nfce-scraper`, `app/main.py` | Leitor de NFC-e com exemplo de link do PR | Sem licença informada (só lido) | 2026-12-09 |
| `matheuscas/pynfce`, `pynfce/states/ba.py`; `IgorGBarros/Sistema-Financeiro` | Leitores de NFC-e da BA | Sem licença informada (só lidos) | 2026-12-09 |
| `LTaka/web-scraping-NFCE` (README) | Automação de consulta em MG, ES, RJ, SP e BA | Sem licença informada (só lido) | 2026-12-09 |
| Portal da SVRS (`dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce`), acessado com um parâmetro inválido (`p=1`) | Resposta de erro do portal do RS, sem nota de ninguém | Página pública oficial | 2026-12-09 |

Nenhuma página de nota real de pessoa foi aberta. Os portais dos outros estados não puderam ser acessados deste ambiente (o proxy de rede recusou a conexão), então nada foi conferido ao vivo fora do RS.

## Achados

### Verificado

1. **O HTML não é padronizado nacionalmente.** O manual da ENCAT (seção 5) diz que a consulta pública "será efetuada por cada Unidade Federada" e deve mostrar "o DANFE NFC-e completo (com itens de mercadoria)". Padroniza só os códigos e as mensagens de erro (tabela 6: 100 a 247, por exemplo "236 A NFC-e da chave de acesso não existe" e "240 NFC-e CANCELADA"), não o HTML.
2. **Autorizar pela SVRS não significa usar a página da SVRS.** A página de serviços da SVRS lista como autorizadores próprios da NFC-e AM, GO, MS, MT, PR, RS e SP; os demais estados autorizam pela SVRS. Mesmo assim, a lista do `sped-nfe` mostra um endereço de QR Code próprio para cada UF (por exemplo `consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode` no RJ e `sat.sef.sc.gov.br/nfce/consulta` em SC). Só o RS redireciona para o portal da SVRS (`www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx` → `dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce`, conferido com um parâmetro inválido, que devolve "902 - Parâmetros informados inválidos.").
3. **Existe um leiaute nacional de DANFE em HTML (XSLT), usado por mais de um estado.** As páginas do RS (fixtures do projeto) e de GO (fixture do `smartmercado`) têm a mesma estrutura: `div#u20.txtTopo` (loja), `table#tabResult` com `tr id="Item + N"`, `span.txtTit` (descrição), `span.RCod`, `span.Rqtd`, `span.RUN`, `span.RvlUnit`, `span.valor`, bloco `#totalNota` com `span.totalNumb` e "Emissão: dd/mm/aaaa hh:mm:ss". As duas trazem no rodapé "Versão XSLT" (2.07 no RS, 2.05 em GO).
4. **GO usa o leiaute nacional, mas a página do QR Code é só uma casca.** O link `nfeweb.sefaz.go.gov.br/nfeweb/sites/nfce/danfeNFCe?p=...` devolve uma página sem itens, com um iframe e um script que buscam `/nfeweb/sites/nfce/render/html/danfeNFCe?chNFe=<chave>`. Essa segunda rota devolve um XML `<Map><STATUS>SUCCESS</STATUS><PARAMS><DANFE_NFCE_HTML>` com o HTML do DANFE escapado, e exige o cookie de sessão da primeira página (fixtures e testes do `smartmercado`). O leitor do app, aplicado ao HTML de dentro do XML, extraiu os 29 itens, o total de R$ 210,63 (igual à soma dos itens) e a data, sem nenhuma mudança nos seletores.

5. **Nota cancelada ou denegada (manual da ENCAT, seção 5.1, figuras 13 e 14, e tabela 6).** A consulta mostra os dados da nota "com mensagem ao consumidor indicativa de que se trata de documento inválido – sem valor fiscal". Nas figuras (leiaute nacional, XSLT 2.02, RJ), a linha acima do DANFE diz "Documento fiscal eletrônico cancelado em dd/mm/aaaa hh:mm:ss. Protocolo: ..." (cancelada) ou "Documento inválido - Sem valor fiscal - NFC-e DENEGADA - Emitente não autorizado pelo fisco." (denegada), e um carimbo "INVÁLIDO" traz "Nota cancelada pelo emitente" ou "Emitente não autorizado pelo Fisco". A tabela 6 traz "229 Nota Fiscal do Consumidor CANCELADA." (para o consumidor: "A NFC-e está CANCELADA"), "240 NFC-e CANCELADA - Documento cancelado pelo emitente." e "241 NFC-e DENEGADA - Emitente não autorizado pelo fisco." (para o consumidor: "Documento Inválido - Sem Valor Fiscal"). Isso é o que o manual mostra; **nenhuma página real de nota cancelada ou denegada foi vista**, então o texto exato e a marcação HTML em cada SEFAZ não foram verificados ao vivo.

### Relatado por terceiros, não verificado aqui

- **SP:** três projetos descrevem a página de `www.nfce.fazenda.sp.gov.br/qrcode` com os mesmos seletores do leiaute nacional (`#tabResult tr[id^="Item"]`, `.txtTit`, `.RCod`, `.Rqtd`, `.RUN`, `.RvlUnit`, `.valor`, `.totalNumb.txtMax`, "Emissão:") e XSLT 2.05. Um deles relata que o firewall da SEFAZ-SP responde "Request Rejected" quando o `|` do parâmetro `p` vai sem codificar (precisa ir como `%7C`).
- **PR:** um leitor de terceiros para `www.fazenda.pr.gov.br/nfce/qrcode` usa `div.txtTopo`, `span.txtTit2`, `span.RCod`, `span.Rqtd`, `span.RUN`, `span.RvlUnit`, `span.valor` e `span.totalNumb.txtMax`: o leiaute nacional (o leitor do app já aceita `txtTit2`).
- **ES:** um projeto relata que `app.sefaz.es.gov.br` usa "o modelo compartilhado do tabResult", mas que o portal exige um desafio de navegador (Cloudflare Turnstile) antes de mostrar a nota. Um cliente HTTP sem navegador, como o do app, provavelmente não passa dele.
- **BA:** relatos conflitantes. Um projeto diz que a BA usa o leiaute nacional (o autor avisa que não testou na SEFAZ real); outro, mais antigo, lê a visão "em abas" por postbacks ASP.NET (`NFCEC_consulta_abas.aspx`).
- **MG:** portal próprio (`portalsped.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml`, JSF). Uma ferramenta de terceiros tem rotina própria só para MG. Nenhum seletor encontrado.

### Resumo por estado

| UF | Página do QR Code (`sped-nfe`) | Leiaute | Situação | O app lê? |
|---|---|---|---|---|
| RS | `www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx` → portal da SVRS | Nacional (XSLT 2.07) | Verificado (notas reais do projeto) | Sim, com teste |
| GO | `nfeweb.sefaz.go.gov.br/nfeweb/sites/nfce/danfeNFCe` | Nacional (XSLT 2.05) dentro de casca + XML | Verificado (fixture real, MIT) | Sim, com teste (a partir deste plano) |
| SP | `www.nfce.fazenda.sp.gov.br/qrcode` | Nacional, segundo terceiros | Não verificado | Provavelmente; em SP o `|` já vai como `%7C` |
| PR | `www.fazenda.pr.gov.br/nfce/qrcode` | Nacional, segundo terceiros | Não verificado | Provavelmente |
| ES | `app.sefaz.es.gov.br/ConsultaNFCe/qrcode.aspx` | Nacional, segundo terceiros, atrás de desafio de navegador | Não verificado | Provavelmente não (desafio) |
| BA | `nfe.sefaz.ba.gov.br/servicos/nfce/qrcode.aspx` | Relatos conflitantes | Não verificado | Desconhecido |
| MG | `portalsped.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml` | Próprio, segundo terceiros | Não verificado | Desconhecido |
| RJ | `consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode` | Sem informação | Não verificado | Desconhecido |
| SC | `sat.sef.sc.gov.br/nfce/consulta` | Sem informação | Não verificado | Desconhecido |
| PE | `nfce.sefaz.pe.gov.br/nfce/consulta` | Sem informação | Não verificado | Desconhecido |
| DF | `www.fazenda.df.gov.br/nfce/qrcode` | Sem informação | Não verificado | Desconhecido |
| CE | `nfce.sefaz.ce.gov.br/pages/ShowNFCe.html` | Sem informação (página `.html` fixa, provavelmente monta a nota por JavaScript) | Não verificado | Desconhecido |
| Demais que autorizam pela SVRS (AC, AL, AP, MA, PA, PB, PI, RN, RO, RR, SE, TO) | Endereço próprio de cada UF | Sem informação | Não verificado | Desconhecido |

## Decisão

- **GO passa a ser lido.** Quando a página não tem `tabResult` e traz a rota `/nfeweb/sites/nfce/render/html/danfeNFCe?chNFe=<chave>`, o leitor busca essa rota com o mesmo cliente (mesma sessão e a mesma validação de domínio `.gov.br` em cada salto), tira o HTML do XML `<Map>` e usa o parser de sempre. Um `STATUS` de erro vira mensagem clara com o texto da SEFAZ. Fixtures `tests/fixtures/nfce_go_qr.html` e `nfce_go_render.xml`, copiadas do `smartmercado` com a licença em `tests/fixtures/LICENCA_nfce_go.txt`.
- **Só em SP o `|` do link vai codificado (`%7C`).** Vale quando a chave é de SP (UF 35) ou o host é da SEFAZ-SP, para evitar a recusa relatada pelo firewall de lá. RS, GO e os demais recebem o link exatamente como veio no QR Code, porque o fluxo do RS foi verificado assim e a mudança não foi conferida ao vivo. O link guardado na nota continua o original.
- **Leiaute desconhecido vira erro claro.** Sem itens e sem código de erro da SEFAZ na página, a mensagem é "Não consegui ler os itens desta nota. O site da SEFAZ do seu estado (UF) pode ter um formato que o app ainda não lê.", com a UF tirada da chave. Com código de erro (por exemplo "902 - ..."), continua a mensagem da SEFAZ.
- **Nota cancelada ou denegada é recusada (plano 016).** O leitor procura, no texto da página (sem acento, em minúsculas, travessão como hífen), só as frases do manual: as mensagens 229, 240 e 241 da tabela 6, "documento fiscal eletrônico cancelado em", "nota cancelada pelo emitente", "emitente não autorizado pelo fisco" e "documento inválido - sem valor fiscal". Palavras soltas ("cancelada", "sem valor fiscal", que também aparece na nota de homologação) não bastam, para não recusar nota válida. A recusa vem antes da leitura dos itens, com a mensagem "Nota cancelada na SEFAZ: ..." (ou "denegada"), e nada é salvo. A fixture `tests/fixtures/nfce_rs_6_itens_cancelada.html` é a nota real de 6 itens do RS (já anonimizada) com a linha da figura 13 inserida à mão; o marcador veio do manual e **não foi verificado ao vivo**.
- **Nada de fixture inventada** para SP, PR, ES, BA, MG e os outros: os relatos de terceiros vêm de projetos sem licença compatível ou sem a página, e o portal não pôde ser aberto daqui.

## Pendências

- Conferir SP, PR, MG, RJ, SC, BA, PE, DF, CE e ES com uma nota real de cada, lida pelo próprio dono da nota; se der erro, salvar a página, anonimizá-la à mão (sem CPF, nome, chave e protocolo reais) e criar a fixture e o teste.
- ES: confirmar se o desafio de navegador bloqueia a consulta feita pelo servidor.
- Nota cancelada ou denegada: o leitor já recusa pelas frases do manual, mas falta conferir com uma página real (de qualquer estado) se o aviso vem em texto com essas palavras. Se vier diferente, salvar a página, anonimizá-la e ajustar os marcadores e a fixture.
