// Tela da casa (núcleo 5): o resumo do mês, a casa (cena 3D ou planta 2D),
// o calendário, a escolha do minijogo, o dinheiro do mês, a dica e o
// fechamento. Só desenha: o estado vem de regras/tela_do_mes.js e as ações
// voltam ao controle (jogo.js).
import { ancorasDaCasa } from "../regras/ancoras_da_casa.js";
import { DICAS_PROVISORIAS, calendarioDoMes, comprasFeitas, opcoesDeMinijogo, resumoDoMes } from "../regras/tela_do_mes.js";
import { definicoes, dica, el, secao } from "./elementos.js";
import { painelDoDinheiro } from "./painel_dinheiro.js";

/** Planta da casa em 2D (sem WebGL): uma sala por âncora, na posição da planta. */
function planta(ancoras) {
  return el(
    "div",
    { classe: "planta", "aria-hidden": "true" },
    ancoras.map((a) =>
      el(
        "div",
        {
          classe: `planta-sala${a.presente ? " planta-sala-presente" : ""}`,
          style: `grid-column: ${a.planta.coluna}; grid-row: ${a.planta.linha}`,
          dados: { ancora: a.id },
        },
        el("span", { classe: "planta-nome", texto: a.nome }),
        el("span", { classe: "planta-estado", texto: a.presente ? "Na casa" : "Falta" }),
      ),
    ),
  );
}

function secaoDaCasa(mes, vista, com3d) {
  const ancoras = ancorasDaCasa(mes.melhorias);
  if (!com3d) vista.replaceChildren(planta(ancoras));
  return secao(
    "casa",
    "A casa",
    2,
    vista,
    el("ul", { classe: "legenda", "aria-label": "O que tem na casa" }, ancoras.map((a) => el("li", { classe: a.presente ? "presente" : "falta", texto: a.rotulo }))),
  );
}

function secaoDoCalendario(mes, minijogos) {
  const { dias } = calendarioDoMes(mes, minijogos);
  return secao(
    "calendario",
    "Calendário do mês",
    2,
    el("p", { classe: "ajuda", texto: "As compras não gastam energia. Cada partida de recuperação gasta 20." }),
    el(
      "ol",
      { classe: "calendario" },
      dias.map((d) =>
        el(
          "li",
          { classe: `dia dia-${d.tipo}${d.feito ? " dia-feito" : ""}` },
          el("span", { classe: "dia-rotulo", texto: d.rotulo }),
          el("span", { classe: "dia-texto", texto: d.texto }),
        ),
      ),
    ),
  );
}

function secaoDosMinijogos(mes, minijogos, acoes) {
  const { vazio, mensagem, opcoes } = opcoesDeMinijogo(mes, minijogos);
  const conteudo = vazio
    ? el("p", { classe: "vazio", texto: mensagem })
    : el(
        "ul",
        { classe: "minijogos" },
        opcoes.map((o) =>
          el(
            "li",
            { classe: "minijogo" },
            el("button", {
              type: "button",
              texto: `Jogar ${o.nome}`,
              disabled: !o.disponivel,
              "aria-describedby": `minijogo-${o.id}`,
              dados: { foco: `jogar-${o.id}` },
              aoClick: () => acoes.jogar(o.id),
            }),
            el("p", { id: `minijogo-${o.id}`, classe: "ajuda", texto: o.motivo ? `${o.descricao} ${o.motivo}` : o.descricao }),
          ),
        ),
      );
  return secao("minijogos", "Escolha o minijogo", 2, conteudo);
}

function secaoDoFechamento(mes, acoes) {
  const aviso = comprasFeitas(mes) ? null : el("p", { classe: "ajuda", texto: "As compras do mês ainda não foram feitas: sem comida, a saúde cai no fechamento." });
  return secao(
    "fechar",
    "Fim do mês",
    2,
    aviso,
    el("button", { type: "button", classe: "principal", texto: `Fechar o mês ${mes.mes}`, dados: { foco: "fechar" }, aoClick: acoes.fecharMes }),
  );
}

/** Os nós da tela da casa, na ordem. `vista` é o elemento fixo da casa (com o canvas, se houver WebGL). */
export function telaDaCasa({ mes, minijogos, vista, com3d }, acoes) {
  return [
    el("h2", { id: "titulo-tela", tabindex: "-1", texto: `Mês ${mes.mes}` }),
    definicoes(resumoDoMes(mes), "definicoes resumo-do-mes"),
    secaoDaCasa(mes, vista, com3d),
    secaoDoCalendario(mes, minijogos),
    secaoDosMinijogos(mes, minijogos, acoes),
    painelDoDinheiro(mes, acoes),
    dica(DICAS_PROVISORIAS.casa),
    secaoDoFechamento(mes, acoes),
  ];
}
