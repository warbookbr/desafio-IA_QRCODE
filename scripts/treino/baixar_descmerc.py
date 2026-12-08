"""Baixa a DESCMERC (descrições de mercadorias de NF-e com NCM) para o treino do modelo próprio.

Uso (a partir da raiz do repositório):

    python scripts/treino/baixar_descmerc.py

Baixa o `BaseDESC_NCM.zip` (cerca de 9 MB) e descompacta só o arquivo de dados em
`PASTA_DADOS_TREINO/descmerc/` (padrão `dados_treino/descmerc/`, ignorada pelo git).
O conteúdo é tratado como dado: nada do zip é executado, e arquivos com caminho
fora da pasta de destino são recusados.

O app nunca roda este script: ele só serve para reproduzir o experimento do plano 006.

Dados: DESCMERC (https://github.com/vinidiol/descmerc), licença CC0 1.0 (domínio público).
"""

from __future__ import annotations

import os
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from scripts.treino.baixar_open_food_facts import pasta_dados_treino  # noqa: E402

URL_PADRAO = "https://raw.githubusercontent.com/vinidiol/descmerc/main/BaseDESC_NCM.zip"
USER_AGENT = "desafio-ia-treino/0.1"
SUBPASTA = "descmerc"
NOME_ZIP = "BaseDESC_NCM.zip"
# Extensões de dados aceitas dentro do zip; o resto é ignorado.
EXTENSOES_DE_DADOS = {".csv", ".txt"}
# Proteção contra zip malicioso: tamanho máximo de cada arquivo descompactado.
LIMITE_DESCOMPACTADO = 500 * 1024 * 1024


def pasta_descmerc() -> Path:
    return pasta_dados_treino() / SUBPASTA


def arquivo_descmerc(pasta: Path | None = None) -> Path | None:
    """O arquivo de dados já descompactado (o maior da pasta), ou None se não houver."""
    pasta = pasta or pasta_descmerc()
    if not pasta.is_dir():
        return None
    candidatos = [a for a in pasta.iterdir() if a.suffix.lower() in EXTENSOES_DE_DADOS]
    return max(candidatos, key=lambda a: a.stat().st_size) if candidatos else None


def descompactar(arquivo_zip: Path, destino: Path) -> list[Path]:
    """Extrai só os arquivos de dados, sem subpastas, para `destino`."""
    extraidos: list[Path] = []
    with zipfile.ZipFile(arquivo_zip) as pacote:
        for membro in pacote.infolist():
            nome = Path(membro.filename.replace("\\", "/")).name
            if membro.is_dir() or Path(nome).suffix.lower() not in EXTENSOES_DE_DADOS:
                continue
            if membro.file_size > LIMITE_DESCOMPACTADO:
                raise ValueError(f"{membro.filename}: maior que o limite de descompactação")
            saida = destino / nome
            with pacote.open(membro) as origem, saida.open("wb") as gravacao:
                shutil.copyfileobj(origem, gravacao)
            extraidos.append(saida)
    return extraidos


def main() -> int:
    url = os.getenv("DESCMERC_URL", URL_PADRAO)
    destino = pasta_descmerc()
    destino.mkdir(parents=True, exist_ok=True)
    arquivo_zip = destino / NOME_ZIP

    print(f"Baixando {url}", flush=True)
    pedido = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    temporario = arquivo_zip.with_suffix(".parcial")
    with urllib.request.urlopen(pedido, timeout=120) as resposta:  # noqa: S310
        with temporario.open("wb") as saida:
            shutil.copyfileobj(resposta, saida)
    temporario.replace(arquivo_zip)
    print(f"{arquivo_zip.stat().st_size / 1024 / 1024:.1f} MB em {arquivo_zip}")

    extraidos = descompactar(arquivo_zip, destino)
    if not extraidos:
        print("Nenhum arquivo de dados (.csv ou .txt) dentro do zip.")
        return 1
    for arquivo in extraidos:
        print(f"  {arquivo.name}: {arquivo.stat().st_size / 1024 / 1024:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
