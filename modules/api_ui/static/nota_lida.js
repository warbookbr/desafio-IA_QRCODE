// Detalhe de uma nota lida (área Notas e histórico): faixa de destaques, a frase da nota,
// quem classificou os itens (numa linha) e a tabela dos itens, do maior para o menor valor,
// com o selo da NOVA e a certeza do modelo. Os números vêm prontos da API.
import { el, estado, FAIXAS, pct, quantidade, reais } from "./util.js";

// Grupo NOVA (como vem da API) -> classe da cor e nome curto do selo.
const NOVA = {
  "In natura / Minimamente processado": ["in_natura", "In natura"],
  "Ingrediente culinário processado": ["ingrediente", "Ingrediente"],
  "Alimento processado": ["processado", "Processado"],
  "Alimento ultraprocessado": ["ultraprocessado", "Ultraprocessado"],
};
// Origem -> [nome na linha de procedência, nome curto na tabela].
const ORIGENS = {
  modelo_proprio: ["pelo modelo próprio", "Modelo próprio"],
  regras: ["pelo plano B por regras", "Regras"],
  ia_externa: ["pela IA externa", "IA externa"],
  agente: ["por um agente", "Agente"],
};
const NAO_IDENTIFICADO = "Não identificado";

const porcento = (certeza) => `${Math.round(certeza * 100)}%`;
const itens = (n) => `${n} ${n === 1 ? "item" : "itens"}`;

// Cartão da faixa, com o mesmo desenho do Resumo: rótulo, número, detalhe e o selo (o CSS
// põe o selo ao lado do rótulo ou, se o cartão for estreito, embaixo do detalhe).
function numero(rotulo, valor, detalhe, selo) {
  return el("div", { classe: "numero" }, [
    el("div", { classe: "numero-rotulo", texto: rotulo }),
    el("div", { classe: "numero-valor", texto: valor }),
    el("div", { classe: "numero-detalhe", texto: detalhe }),
    selo,
  ]);
}

function faixaDeDestaques(nota) {
  const d = nota.destaques;
  const cat = d.categoria_principal;
  const faixa = d.faixa_ultraprocessados;
  const maior = d.maior_item;
  const semAlimentos = d.tem_alimentos ? "Sem alimentos identificados" : "Sem alimentos na nota";
  return el("div", { classe: "numeros numeros-nota" }, [
    numero("Total", reais(nota.valor_total), itens(d.quantidade_itens)),
    cat
      ? numero("Maior categoria", pct(cat.percentual), `do valor, em ${cat.categoria}`)
      : numero("Maior categoria", "—", "Nenhuma categoria identificada"),
    d.percentual_ultraprocessados === null
      ? numero("Ultraprocessados", "—", semAlimentos)
      : numero("Ultraprocessados", pct(d.percentual_ultraprocessados), "do valor dos alimentos",
        el("span", { classe: `selo numero-selo selo-${faixa}`, texto: FAIXAS[faixa] })),
    maior ? numero("Item de maior valor", reais(maior.valor), maior.nome) : numero("Item de maior valor", "—", ""),
  ]);
}

// "15 itens classificados pelo modelo próprio, todos já vistos antes (cache)" ou
// "12 pelo modelo próprio, 3 pelo plano B por regras". Nos dados de exemplo, a nota de
// exemplo repete itens das notas sintéticas, então o cache já os tem na primeira leitura.
function linhaDeProcedencia(procedencia) {
  const cache = procedencia.reduce((soma, c) => soma + c.do_cache, 0);
  const total = procedencia.reduce((soma, c) => soma + c.quantidade, 0);
  const nome = (c) => (ORIGENS[c.origem] ? ORIGENS[c.origem][0] : "sem registro de quem classificou");
  let texto;
  if (procedencia.length === 1) {
    const unica = procedencia[0];
    texto = unica.origem
      ? `${itens(total)} ${total === 1 ? "classificado" : "classificados"} ${nome(unica)}`
      : `${itens(total)} lidos antes do registro de quem classifica`;
  } else {
    texto = procedencia.map((c) => `${c.quantidade} ${nome(c)}`).join(", ");
  }
  const onde = estado.exemplo ? "nas outras notas de exemplo" : "antes";
  if (cache === total && total > 1) texto += `, todos já vistos ${onde} (cache)`;
  else if (cache === total) texto += `, já visto ${onde} (cache)`;
  else if (cache > 0) texto += `; ${cache} deles já vistos ${onde} (cache)`;
  return el("p", { classe: "texto-apoio procedencia", texto: `${texto}.` });
}

function celulaCategoria(item) {
  if (item.categoria_financeira !== NAO_IDENTIFICADO) {
    return el("td", { classe: "item-detalhe-extra", texto: item.categoria_financeira });
  }
  return el("td", { classe: "item-detalhe-extra" }, [
    el("span", { texto: NAO_IDENTIFICADO }),
    el("small", { classe: "nota-explicacao", texto: "O modelo não teve certeza" }),
  ]);
}

function celulaNova(item) {
  const grupo = NOVA[item.classificacao_nutricional];
  const filho = grupo
    ? el("span", { classe: `selo selo-nova selo-nova-${grupo[0]}`, texto: grupo[1] })
    : el("span", { classe: "texto-apoio", texto: item.eh_alimento ? "Sem certeza" : "Não é alimento" });
  return el("td", { classe: "item-selo" }, [filho]);
}

// Só a certeza; a origem aparece apenas no item que foge da maioria.
function celulaCerteza(item, maioria) {
  const filhos = [];
  const certeza = item.certeza_categoria;
  if (certeza === null || certeza === undefined) {
    filhos.push(el("span", { classe: "texto-apoio", texto: "—" }));
  } else if (item.certeza_baixa) {
    // O limite vem da API (`certeza_baixa`), o mesmo que manda o item para a revisão do agente.
    filhos.push(el("span", { classe: "selo selo-atencao", texto: `${porcento(certeza)} · baixa` }));
  } else {
    filhos.push(el("span", { texto: porcento(certeza) }));
  }
  if (item.origem_classificacao !== maioria && ORIGENS[item.origem_classificacao]) {
    filhos.push(el("small", { classe: "nota-origem", texto: ORIGENS[item.origem_classificacao][1] }));
  }
  return el("td", { classe: "sem-quebra item-selo-extra celula-certeza" }, filhos);
}

// No celular, a lista mostra os itens de maior valor e um botão para ver todos (o CSS
// esconde o resto enquanto a tabela tem a classe "recolhida").
const ITENS_NO_CELULAR = 5;

function botaoMaisItens(tabela, total) {
  const botao = el("button", { classe: "botao-link botao-mais-itens", texto: `Ver os ${total} itens` });
  botao.type = "button";
  botao.setAttribute("aria-expanded", "false");
  botao.addEventListener("click", () => {
    const recolhida = tabela.classList.toggle("recolhida");
    botao.textContent = recolhida ? `Ver os ${total} itens` : "Mostrar menos";
    botao.setAttribute("aria-expanded", String(!recolhida));
  });
  return botao;
}

function tabelaDeItens(nota) {
  const maioria = nota.procedencia.length ? nota.procedencia[0].origem : null;
  const cabeca = ["Produto", "Qtd", "Total", "Categoria", "Processamento", "Certeza"];
  const linhas = nota.itens.map((item) => el("tr", { classe: "item-bloco" }, [
    el("td", { classe: "item-nome", texto: item.nome_padronizado }),
    el("td", { classe: "sem-quebra item-detalhe", texto: quantidade(item.quantidade, item.unidade) }),
    el("td", { classe: "sem-quebra item-valor", texto: reais(item.valor_total) }),
    celulaCategoria(item),
    celulaNova(item),
    celulaCerteza(item, maioria),
  ]));
  const tabela = el("table", { classe: "tabela tabela-itens" }, [
    el("thead", {}, [el("tr", {}, cabeca.map((texto) => el("th", { texto })))]),
    el("tbody", {}, linhas),
  ]);
  const filhos = [el("div", { classe: "tabela-rolagem" }, [tabela])];
  if (linhas.length > ITENS_NO_CELULAR) {
    tabela.classList.add("recolhida");
    filhos.push(botaoMaisItens(tabela, linhas.length));
  }
  return el("div", { classe: "caixa-lista lista-itens" }, filhos);
}

// Os elementos do detalhe, para pôr no cartão da nota lida ou dentro de uma nota do histórico.
export function montarNotaLida(nota) {
  return [
    faixaDeDestaques(nota),
    el("p", { classe: "resumo-texto texto-nota", texto: nota.frase || "" }),
    linhaDeProcedencia(nota.procedencia || []),
    tabelaDeItens(nota),
  ];
}
