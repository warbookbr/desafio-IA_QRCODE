"""Erros da leitura de NFC-e, cada um com mensagem clara e código HTTP próprio."""


class ErroLeituraNota(Exception):
    """Base dos erros de leitura. A mensagem é mostrada ao usuário como está."""

    status_http = 422

    def __init__(self, mensagem: str) -> None:
        super().__init__(mensagem)
        self.mensagem = mensagem


class QrCodeIlegivel(ErroLeituraNota, ValueError):
    """A imagem não pôde ser lida ou não contém QR Code."""


class LinkInvalido(ErroLeituraNota, ValueError):
    """O texto informado não é um link de consulta da SEFAZ."""


class NotaNaoEncontrada(ErroLeituraNota, ValueError):
    """A SEFAZ respondeu, mas a página não traz uma nota com itens."""


class NotaSemValorFiscal(ErroLeituraNota, ValueError):
    """A SEFAZ mostra a nota, mas como cancelada ou denegada (documento sem valor fiscal)."""


class SefazIndisponivel(ErroLeituraNota):
    """A SEFAZ não respondeu, demorou demais ou recusou o acesso."""

    status_http = 502
