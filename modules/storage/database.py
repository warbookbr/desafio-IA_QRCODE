"""Gerenciamento de conexão e inicialização automática do SQLite."""

import sqlite3
import threading
import time
from collections.abc import Iterator
from contextlib import closing, contextmanager
from contextvars import ContextVar
from pathlib import Path

from modules.configuracao import carregar_configuracao
from modules.storage.migracoes import aplicar_migracoes

# Banco dos dados de exemplo: separado do banco real. Sem `DATABASE_EXEMPLO_PATH`, fica
# na mesma pasta do banco real, com este nome.
NOME_BANCO_EXEMPLO = "exemplo.db"

# Segundos que uma conexão espera pela trava de escrita de outra antes de desistir.
TEMPO_ESPERA_TRAVA = 30.0
INTERVALO_TENTATIVA_WAL = 0.02

# Ligado só durante uma requisição (ou bloco) que pediu os dados de exemplo.
_usando_exemplo: ContextVar[bool] = ContextVar("usando_banco_exemplo", default=False)

# Bancos cujo schema já foi conferido neste processo (caminho absoluto).
_inicializados: set[Path] = set()
_trava = threading.Lock()


class BancoExemploInvalido(RuntimeError):
    """O banco de exemplo apontaria para o banco real."""


def caminho_banco_real() -> Path:
    """Banco das notas reais (`DATABASE_PATH`)."""
    return carregar_configuracao().database_path


def caminho_banco_exemplo() -> Path:
    """Banco dos dados de exemplo. Nunca é o mesmo arquivo do banco real."""
    configurado = carregar_configuracao().database_exemplo_path
    caminho = configurado or caminho_banco_real().with_name(NOME_BANCO_EXEMPLO)
    if caminho.resolve() == caminho_banco_real().resolve():
        raise BancoExemploInvalido(
            "DATABASE_EXEMPLO_PATH aponta para o banco real; use outro arquivo."
        )
    return caminho


def banco_exemplo_ativo() -> bool:
    return _usando_exemplo.get()


@contextmanager
def usar_banco_exemplo(ativo: bool = True) -> Iterator[None]:
    """Dentro do bloco, toda conexão sem caminho explícito usa o banco de exemplo."""
    marca = _usando_exemplo.set(ativo)
    try:
        yield
    finally:
        _usando_exemplo.reset(marca)


def get_db_path(db_path: str | None = None) -> Path:
    """Retorna o caminho do banco: o explícito, o de exemplo (se ativo) ou o real."""
    if db_path:
        return Path(db_path)
    if _usando_exemplo.get():
        return caminho_banco_exemplo()
    return caminho_banco_real()


def recriar_banco_exemplo() -> Path:
    """Apaga e recria o banco de exemplo, vazio. Nunca toca no banco real."""
    caminho = caminho_banco_exemplo()
    # Com WAL, o banco tem também os arquivos -wal e -shm: saem junto.
    for sufixo in ("", "-wal", "-shm"):
        caminho.with_name(caminho.name + sufixo).unlink(missing_ok=True)
    return init_db(str(caminho))


def init_db(db_path: str | None = None) -> Path:
    """Cria o diretório e as tabelas do banco e migra bancos antigos.

    Pode ser chamada várias vezes: só roda as migrações que faltam (`PRAGMA user_version`).
    Banco de versão maior que a do código levanta `ErroVersaoBanco` sem mudar nada.
    """
    path = get_db_path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    # Transação manual (as migrações abrem `BEGIN IMMEDIATE`) e espera longa pela trava,
    # para dois processos abrindo o mesmo banco antigo não falharem.
    with closing(sqlite3.connect(path, timeout=TEMPO_ESPERA_TRAVA, isolation_level=None)) as conn:
        conn.execute(f"PRAGMA busy_timeout = {int(TEMPO_ESPERA_TRAVA * 1000)}")
        aplicar_migracoes(conn)
        _ligar_wal(conn)
    with _trava:
        _inicializados.add(path.resolve())
    return path


def _ligar_wal(conn: sqlite3.Connection) -> None:
    """Liga o WAL (o modo fica gravado no arquivo): leituras não esperam a gravação de outra
    requisição.

    Trocar o modo do diário exige o banco só para esta conexão, e o SQLite devolve "database
    is locked" na hora, sem respeitar o busy_timeout, se outra conexão está numa transação
    (por exemplo, a migração de outra thread). Por isso tenta de novo até o tempo de espera.
    """
    limite = time.monotonic() + TEMPO_ESPERA_TRAVA
    while True:
        if conn.execute("PRAGMA journal_mode").fetchone()[0].lower() == "wal":
            return
        try:
            conn.execute("PRAGMA journal_mode = WAL")
            return
        except sqlite3.OperationalError as erro:
            if "locked" not in str(erro) or time.monotonic() >= limite:
                raise
            time.sleep(INTERVALO_TENTATIVA_WAL)


def _garantir_schema(db_path: str | None) -> Path:
    """Inicializa o banco só na primeira conexão do processo (ou se o arquivo sumiu)."""
    path = get_db_path(db_path)
    absoluto = path.resolve()
    with _trava:
        pronto = absoluto in _inicializados and absoluto.is_file()
    if pronto:
        return path
    return init_db(db_path)


@contextmanager
def get_connection(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Abre uma conexão SQLite com Row factory e garante o schema criado."""
    path = _garantir_schema(db_path)
    # `timeout` é o busy_timeout: espera a trava de escrita de outra conexão em vez de falhar.
    conn = sqlite3.connect(path, timeout=TEMPO_ESPERA_TRAVA)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
