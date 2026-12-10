// Controle da tela do mês (núcleo 5): guarda o mês em andamento, chama as
// regras a cada ação, grava o progresso no começo de cada mês e redesenha a
// casa ou o balanço. O DOM de cada tela fica em tela_casa.js e tela_balanco.js;
// os textos e o que pode ou não, em regras/tela_do_mes.js.
import { emReais } from "../regras/balanco.js";
import { ancorasDaCasa } from "../regras/ancoras_da_casa.js";
import {
  aplicarResultado,
  comprarMelhoria,
  estadoParaMinijogo,
  fecharMes,
  guardarNaReserva,
  iniciarMes,
  iniciarPartida,
  inicioDoProximoMes,
  retirarDaReserva,
} from "../regras/mes.js";
import { CHAVE_DO_PROGRESSO, chavesAntigasDoProgresso, gravarProgresso, lerProgresso } from "../regras/progresso.js";
import { anuncioDoMes, custoDeEnergia, estadoDaPartida, valorDaReserva } from "../regras/tela_do_mes.js";
import { el } from "./elementos.js";
import { telaDoBalanco } from "./tela_balanco.js";
import { telaDaCasa } from "./tela_casa.js";

const AVISO_SEM_ARMAZENAMENTO = "Este navegador não deixou salvar o progresso: o jogo funciona, mas recomeça quando a página fechar.";

/** Lê o progresso do armazenamento (localStorage), sem quebrar se ele falhar. */
function lerDoArmazenamento(armazenamento) {
  try {
    const chaves = Array.from({ length: armazenamento.length }, (_, i) => armazenamento.key(i));
    return lerProgresso({ texto: armazenamento.getItem(CHAVE_DO_PROGRESSO), chavesAntigas: chavesAntigasDoProgresso(chaves) });
  } catch {
    return { inicio: null, aviso: AVISO_SEM_ARMAZENAMENTO, apagar: [] };
  }
}

function dialogoDeRecomeco(aoConfirmar) {
  const dialogo = el(
    "dialog",
    { classe: "dialogo", "aria-labelledby": "titulo-recomecar", "aria-describedby": "texto-recomecar" },
    el("h2", { id: "titulo-recomecar", texto: "Recomeçar o jogo?" }),
    el("p", { id: "texto-recomecar", texto: "O progresso salvo neste navegador será apagado e o jogo volta ao mês 1." }),
  );
  dialogo.append(
    el(
      "div",
      { classe: "botoes" },
      el("button", { type: "button", texto: "Cancelar", autofocus: true, aoClick: () => dialogo.close("cancelar") }),
      el("button", { type: "button", classe: "perigo", texto: "Apagar e recomeçar", aoClick: () => dialogo.close("confirmar") }),
    ),
  );
  dialogo.addEventListener("close", () => dialogo.returnValue === "confirmar" && aoConfirmar());
  return dialogo;
}

/**
 * Monta a tela do mês em `raiz`. `montarVista(elemento)` cria a cena 3D da casa
 * no elemento e devolve `{ atualizar(ancoras) }` (ou null, sem WebGL);
 * `aoFalharVista(erro)` é chamado se ela lançar, e a casa fica em 2D.
 * Devolve `{ lugarDoSom }`, o primeiro lugar do cabeçalho, para o botão de som.
 */
export function iniciarJogo({ raiz, registro, armazenamento, novaSemente, montarVista = null, aoFalharVista = () => {} }) {
  const minijogos = registro.listar();
  const lugarDoSom = el("div", { classe: "topo-som" });
  const avisos = el("div", { classe: "avisos" });
  const anuncio = el("p", { id: "anuncio", classe: "so-leitor", "aria-live": "polite", "aria-atomic": "true" });
  const erros = el("div", { id: "erros", classe: "erros", role: "alert" });
  const conteudo = el("div", { id: "conteudo", classe: "conteudo" });
  const vista = el("div", { classe: "casa-vista" });
  const dialogo = dialogoDeRecomeco(() => recomecar());
  const botaoRecomecar = el("button", { type: "button", texto: "Recomeçar o jogo", aoClick: () => dialogo.showModal() });
  raiz.replaceChildren(
    el("header", { classe: "topo" }, lugarDoSom, el("h1", { texto: "Corrida do Carrinho" }), el("p", { classe: "topo-sub", texto: "O mês da família" })),
    avisos,
    anuncio,
    erros,
    conteudo,
    el("footer", { classe: "rodape" }, el("p", { classe: "ajuda", texto: "O progresso fica salvo só neste navegador, no começo de cada mês." }), botaoRecomecar),
    dialogo,
  );

  let mes = null;
  let balanco = null;
  let tela = "casa";
  let com3d = Boolean(montarVista);
  let vista3d = null;
  let ocupado = false;

  const anunciar = (texto) => (anuncio.textContent = texto);
  const falhar = (lista) => {
    erros.replaceChildren(el("p", { texto: lista.join(" ") }));
    anunciar(lista.join(" "));
  };
  function avisar(texto) {
    const aviso = el("div", { classe: "aviso-progresso", role: "status" }, el("p", { texto }));
    aviso.append(el("button", { type: "button", texto: "Entendi", aoClick: () => aviso.remove() }));
    avisos.append(aviso);
  }

  function salvar(inicio) {
    try {
      armazenamento.setItem(CHAVE_DO_PROGRESSO, gravarProgresso(inicio));
    } catch {
      if (!avisos.textContent.includes(AVISO_SEM_ARMAZENAMENTO)) avisar(AVISO_SEM_ARMAZENAMENTO);
    }
  }

  function comecarMes(inicio) {
    mes = iniciarMes(inicio);
    salvar(inicio);
  }

  /** Cria a cena 3D na primeira vez que a casa aparece; se falhar, a casa fica em 2D. Devolve se deu certo. */
  function montarVistaUmaVez() {
    if (vista3d) return true;
    try {
      vista3d = montarVista(vista);
      if (!vista3d) throw new Error("A cena da casa não foi criada.");
      return true;
    } catch (erro) {
      com3d = false;
      vista.replaceChildren();
      aoFalharVista(erro);
      return false;
    }
  }

  function renderizar({ focarTitulo = false } = {}) {
    const foco = document.activeElement?.dataset?.foco;
    if (tela === "casa") {
      conteudo.replaceChildren(...telaDaCasa({ mes, minijogos, vista, com3d }, acoes));
      if (com3d && !montarVistaUmaVez()) conteudo.replaceChildren(...telaDaCasa({ mes, minijogos, vista, com3d }, acoes));
      vista3d?.atualizar(ancorasDaCasa(mes.melhorias));
    } else {
      conteudo.replaceChildren(...telaDoBalanco({ balanco, mes }, acoes));
    }
    const alvo = foco && conteudo.querySelector(`[data-foco="${foco}"]`);
    if (focarTitulo || (foco && (!alvo || alvo.disabled))) conteudo.querySelector("#titulo-tela")?.focus();
    else if (alvo) alvo.focus();
  }

  /** Aplica uma ação das regras: com ok, segue o mês, anuncia e redesenha; senão mostra os erros. */
  function aplicar(aplicado, mensagem) {
    if (!aplicado.ok) return falhar(aplicado.erros);
    mes = aplicado.mes;
    erros.replaceChildren();
    anunciar(`${mensagem} ${anuncioDoMes(mes)}`);
    renderizar();
  }

  function moverReserva(acao, texto) {
    if (ocupado) return;
    const { centavos, erro } = valorDaReserva(acao, texto, mes);
    if (erro) return falhar([erro]);
    if (acao === "guardar") aplicar(guardarNaReserva(mes, centavos), `Guardou ${emReais(centavos)} na reserva.`);
    else aplicar(retirarDaReserva(mes, centavos), `Retirou ${emReais(centavos)} da reserva.`);
  }

  const acoes = {
    async jogar(id) {
      if (ocupado) return;
      ocupado = true;
      try {
        const minijogo = minijogos.find((m) => m.id === id);
        const estado = estadoDaPartida(estadoParaMinijogo(mes), mes.resultados.length + 1);
        const partida = await registro.executar(id, estado);
        if (!partida.ok) return falhar(partida.erros);
        const aplicado = aplicarResultado(mes, partida.resultado, { custoEnergia: custoDeEnergia(minijogo.tipo) });
        aplicar(aplicado, `${minijogo.nome}: ${partida.resultado.resumo}`);
      } finally {
        ocupado = false;
      }
    },
    guardar: (texto) => moverReserva("guardar", texto),
    retirar: (texto) => moverReserva("retirar", texto),
    comprar(id, forma) {
      if (ocupado) return;
      const aplicado = comprarMelhoria(mes, { id, forma });
      const nome = aplicado.ok ? aplicado.mes.melhoriasCompradas.at(-1).nome : "";
      aplicar(aplicado, `${forma === "a_vista" ? "Comprou à vista" : "Parcelou no cartão"}: ${nome}.`);
    },
    fecharMes() {
      if (ocupado) return;
      balanco = fecharMes(mes);
      comecarMes(inicioDoProximoMes(balanco));
      tela = "balanco";
      erros.replaceChildren();
      anunciar(`Mês ${balanco.mes} fechado. ${balanco.mensagemSituacao}`);
      renderizar({ focarTitulo: true });
    },
    irParaCasa() {
      tela = "casa";
      erros.replaceChildren();
      anunciar(anuncioDoMes(mes));
      renderizar({ focarTitulo: true });
    },
  };

  function recomecar() {
    try {
      armazenamento.removeItem(CHAVE_DO_PROGRESSO);
    } catch {
      // Sem armazenamento, não há o que apagar.
    }
    comecarMes(iniciarPartida({ semente: novaSemente() }));
    tela = "casa";
    erros.replaceChildren();
    anunciar(`Jogo recomeçado. ${anuncioDoMes(mes)}`);
    renderizar({ focarTitulo: true });
  }

  const lido = armazenamento ? lerDoArmazenamento(armazenamento) : { inicio: null, aviso: AVISO_SEM_ARMAZENAMENTO, apagar: [] };
  for (const chave of lido.apagar) {
    try {
      armazenamento.removeItem(chave);
    } catch {
      // O aviso já diz que o jogo recomeçou.
    }
  }
  if (lido.aviso) avisar(lido.aviso);
  comecarMes(lido.inicio ?? iniciarPartida({ semente: novaSemente() }));
  renderizar();
  return { lugarDoSom };
}
