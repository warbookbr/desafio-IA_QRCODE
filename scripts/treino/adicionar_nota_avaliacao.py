"""Inclui os itens de uma nota real no conjunto de avaliação do modelo próprio, em duas etapas.

Uso (a partir da raiz do repositório):

    # 1. Lê a nota (link do QR Code ou foto) e grava os itens novos com rótulos sugeridos
    python scripts/treino/adicionar_nota_avaliacao.py --link "https://www.sefaz.rs.gov.br/..."
    python scripts/treino/adicionar_nota_avaliacao.py --foto caminho/da/foto.jpg

    # 2. Depois de revisar o arquivo pendente à mão, junta ao conjunto de avaliação
    python scripts/treino/adicionar_nota_avaliacao.py --incorporar

Na primeira etapa o script consulta a SEFAZ (precisa de internet) e guarda só as descrições
dos itens: nada de CPF, nome, chave da nota ou valores. Os rótulos vêm do modelo próprio como
sugestão e ficam em `dados_treino/avaliacao_pendente.csv` (fora do git) para revisão.
Na segunda etapa os rótulos são validados e as linhas vão para
`tests/fixtures/avaliacao_itens_reais.csv`. Itens já presentes no conjunto são ignorados.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import io
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from modules.ai_categorizer.modelo_proprio import ModeloItens, carregar_modelo  # noqa: E402
from modules.ai_categorizer.schemas import CategoriaFinanceira, ClassificacaoNOVA  # noqa: E402
from scripts.treino.avaliar_modelo import ARQUIVO_AVALIACAO, ler_conjunto_avaliacao  # noqa: E402

ARQUIVO_PENDENTE = RAIZ / "dados_treino" / "avaliacao_pendente.csv"
COLUNAS = ["descricao", "categoria", "nova", "fonte", "observacao"]
NAO_ALIMENTOS = {CategoriaFinanceira.LIMPEZA_HIGIENE, CategoriaFinanceira.UTILIDADES_OUTROS}
NAO_IDENTIFICADO = "Não identificado"


class RotuloInvalido(ValueError):
    """Linha do arquivo pendente com rótulo fora das categorias aceitas."""


def descricoes_novas(descricoes: list[str], existentes: set[str]) -> list[str]:
    """Descrições que ainda não estão no conjunto, sem repetir e na ordem da nota."""
    vistas = set(existentes)
    novas = []
    for descricao in descricoes:
        texto = " ".join(descricao.replace(";", ",").split())
        if texto and texto not in vistas:
            vistas.add(texto)
            novas.append(texto)
    return novas


def linhas_sugeridas(descricoes: list[str], modelo: ModeloItens, fonte: str) -> list[dict]:
    """Rótulos sugeridos pelo modelo (sem limite de certeza), marcados para revisão."""
    previsoes = modelo.prever(descricoes, limite=0.0)
    linhas = []
    for descricao, prev in zip(descricoes, previsoes, strict=True):
        linhas.append(
            {
                "descricao": descricao,
                "categoria": prev.categoria_financeira.value,
                "nova": prev.classificacao_nutricional.value,
                "fonte": fonte,
                "observacao": (
                    f"REVISAR: sugestão do modelo (certeza {prev.certeza_categoria:.2f} na "
                    f"categoria, {prev.certeza_nova:.2f} na NOVA)."
                ),
            }
        )
    return linhas


def validar_linha(linha: dict) -> dict:
    """Confere os rótulos de uma linha revisada e devolve a linha pronta para o conjunto."""
    descricao = (linha.get("descricao") or "").strip()
    if not descricao:
        raise RotuloInvalido("Linha sem descrição.")
    try:
        categoria = CategoriaFinanceira(linha["categoria"])
        nova = ClassificacaoNOVA(linha["nova"])
    except (KeyError, ValueError) as exc:
        raise RotuloInvalido(f"Rótulo inválido em '{descricao}': {exc}") from exc
    if NAO_IDENTIFICADO in (categoria.value, nova.value):
        raise RotuloInvalido(f"'{descricao}' ainda está como 'Não identificado': rotule o item.")
    if (categoria in NAO_ALIMENTOS) != (nova == ClassificacaoNOVA.NAO_APLICAVEL):
        raise RotuloInvalido(
            f"'{descricao}': Limpeza e Higiene e Utilidades e Outros usam "
            "'Não aplicável (Não alimento)', e só elas."
        )
    observacao = (linha.get("observacao") or "").replace(";", ",").strip()
    if observacao.startswith("REVISAR:"):
        raise RotuloInvalido(f"'{descricao}' ainda não foi revisado (observação 'REVISAR').")
    return {
        "descricao": descricao,
        "categoria": categoria.value,
        "nova": nova.value,
        "fonte": (linha.get("fonte") or "nota_real").strip(),
        "observacao": observacao,
    }


def ler_csv(arquivo: Path) -> list[dict]:
    if not arquivo.exists():
        return []
    with arquivo.open(encoding="utf-8", newline="") as entrada:
        linhas = (linha for linha in entrada if linha.strip() and not linha.startswith("#"))
        return list(csv.DictReader(linhas, delimiter=";"))


def gravar_pendente(linhas: list[dict], arquivo: Path) -> None:
    """Acrescenta as linhas sugeridas ao arquivo pendente, criando o cabeçalho se preciso."""
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    novo = not arquivo.exists()
    with arquivo.open("a", encoding="utf-8", newline="") as saida:
        escritor = csv.DictWriter(saida, fieldnames=COLUNAS, delimiter=";", lineterminator="\n")
        if novo:
            escritor.writeheader()
        escritor.writerows(linhas)


def incorporar(pendente: Path, avaliacao: Path) -> int:
    """Valida o arquivo pendente inteiro e só então acrescenta as linhas ao conjunto."""
    existentes = {item.descricao for item in ler_conjunto_avaliacao(avaliacao)}
    validas = []
    for linha in ler_csv(pendente):
        pronta = validar_linha(linha)
        if pronta["descricao"] not in existentes:
            existentes.add(pronta["descricao"])
            validas.append(pronta)
    if validas:
        buffer = io.StringIO()
        escritor = csv.DictWriter(buffer, fieldnames=COLUNAS, delimiter=";", lineterminator="\n")
        escritor.writerows(validas)
        texto = avaliacao.read_text(encoding="utf-8")
        if not texto.endswith("\n"):
            texto += "\n"
        avaliacao.write_text(texto + buffer.getvalue(), encoding="utf-8")
    pendente.unlink(missing_ok=True)
    return len(validas)


async def _ler_nota(link: str | None, foto: Path | None):
    from modules.qr_sefaz import buscar_e_extrair_nfce, decodificar_qr_bytes

    if foto is not None:
        link = decodificar_qr_bytes(foto.read_bytes())
    return await buscar_e_extrair_nfce(link or "")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    grupo = parser.add_mutually_exclusive_group(required=True)
    grupo.add_argument("--link", help="Link do QR Code da nota.")
    grupo.add_argument("--foto", type=Path, help="Foto do QR Code da nota.")
    grupo.add_argument("--incorporar", action="store_true", help="Junta o arquivo revisado.")
    parser.add_argument("--pendente", type=Path, default=ARQUIVO_PENDENTE)
    args = parser.parse_args(argv)

    if args.incorporar:
        try:
            total = incorporar(args.pendente, ARQUIVO_AVALIACAO)
        except RotuloInvalido as exc:
            print(f"Nada foi incorporado. {exc}")
            return 1
        print(f"{total} itens incorporados a {ARQUIVO_AVALIACAO.name}.")
        print("Retreine e meça: scripts/treino/treinar_modelo.py e avaliar_modelo.py.")
        return 0

    modelo = carregar_modelo()
    if modelo is None:
        print("Modelo não encontrado. Rode scripts/treino/treinar_modelo.py.")
        return 1
    from modules.qr_sefaz import ErroLeituraNota

    try:
        nota = asyncio.run(_ler_nota(args.link, args.foto))
    except ErroLeituraNota as exc:
        print(f"Não foi possível ler a nota: {exc.mensagem}")
        return 1

    existentes = {item.descricao for item in ler_conjunto_avaliacao()}
    existentes |= {linha["descricao"] for linha in ler_csv(args.pendente)}
    novas = descricoes_novas([item.descricao_original for item in nota.itens], existentes)
    fonte = f"nota_{len(nota.itens)}_itens_{nota.data_emissao:%Y-%m}"
    gravar_pendente(linhas_sugeridas(novas, modelo, fonte), args.pendente)
    print(f"Nota com {len(nota.itens)} itens; {len(novas)} descrições novas.")
    print(f"Revise os rótulos em {args.pendente} e depois rode com --incorporar.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
