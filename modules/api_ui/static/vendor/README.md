# Bibliotecas de terceiros (cópia local)

O painel não carrega nada de CDN: estas bibliotecas e fontes vêm do registro do npm e ficam no projeto.

| Arquivo | Biblioteca | Versão | Licença | Texto da licença |
|---|---|---|---|---|
| `chart.umd.js` | Chart.js | 4.4.3 | MIT | `chart.js.LICENSE.md` |
| `html5-qrcode.min.js` | html5-qrcode | 2.3.8 | Apache 2.0 | `html5-qrcode.LICENSE` |
| `fontes/source-serif-4-latin-{400,600}-normal.woff2` | Source Serif 4 (Adobe) | 5.3.2 (Fontsource) | SIL OFL 1.1 | `fontes/OFL-Source.txt` |
| `fontes/source-sans-3-latin-{400,500,600}-normal.woff2` | Source Sans 3 (Adobe) | 5.3.2 (Fontsource) | SIL OFL 1.1 | `fontes/OFL-Source.txt` |
| `fontes/archivo-latin-{400,500,600,700,800}-normal.woff2` | Archivo (The Archivo Project Authors) | 5.3.1 (Fontsource) | SIL OFL 1.1 | `fontes/OFL-Archivo.txt` |

Origem: `npm pack chart.js@4.4.3` (`dist/chart.umd.js`, sem a linha de source map) e `npm pack html5-qrcode@2.3.8` (`html5-qrcode.min.js`). As fontes vêm de `npm pack @fontsource/source-serif-4@5.3.2` e `npm pack @fontsource/source-sans-3@5.3.2` (tema papel e tinta) e `npm pack @fontsource/archivo@5.3.1` (tema contraste) (só o recorte `latin`, que cobre o português, em woff2), declaradas por `@font-face` em `static/fontes.css`.
