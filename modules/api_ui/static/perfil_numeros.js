// Números que dependem do perfil da casa: gasto por pessoa, meta usada e parte da renda.
// Usados no Resumo (perfil salvo, na faixa de números) e no resultado da área Perfil
// (salvo ou simulado, em lista). Cada item tem o desenho do cartão da faixa.
import { el, numero, pct, reais } from "./util.js";

function item(rotulo, valor, { lado, detalhe, barra } = {}) {
  return el("div", { classe: "numero item-perfil" }, [
    el("div", { classe: "numero-rotulo" }, [
      el("span", { texto: rotulo }),
      lado ? el("span", { texto: lado }) : null,
    ]),
    el("div", { classe: "numero-valor", texto: valor }),
    barra || null,
    detalhe ? el("div", { classe: "numero-detalhe", texto: detalhe }) : null,
  ]);
}

function barraDeUso(percentual) {
  const cheio = el("div", { classe: percentual > 100 ? "cheio passou" : "cheio" });
  cheio.style.width = `${Math.min(percentual, 100)}%`;
  return el("div", { classe: "trilho" }, [cheio]);
}

// Preenche a caixa com os números do perfil; devolve quantos números apareceram.
export function renderizarNumerosPerfil(caixa, financeiro) {
  const itens = [];
  const pessoas = financeiro.gasto_por_pessoa;
  if (pessoas) {
    itens.push(item("Gasto por pessoa", reais(pessoas.valor), {
      detalhe: pessoas.detalhado
        ? `${numero(pessoas.pessoas_equivalentes)} pessoas (cada criança conta meia)`
        : null,
    }));
  }
  const meta = financeiro.uso_meta;
  if (meta) {
    itens.push(item("Meta usada", pct(meta.percentual_usado), {
      lado: `${reais(meta.gasto)} de ${reais(meta.meta)}`,
      barra: barraDeUso(meta.percentual_usado),
      detalhe: meta.projecao_mes !== null
        ? `No ritmo atual, ${reais(meta.projecao_mes)} no mês (${pct(meta.percentual_projetado)} da meta).`
        : null,
    }));
  }
  const renda = financeiro.parte_renda;
  if (renda) {
    const bloco = item("Parte da renda no mercado", pct(renda.percentual), {
      detalhe: `Referência do IBGE para essa faixa de renda: ${pct(renda.referencia_percentual)} ` +
        `(${renda.referencia_classe}).`,
    });
    bloco.title = `${renda.aviso} Fonte: ${renda.referencia_fonte}.`;
    itens.push(bloco);
  }
  caixa.replaceChildren(...itens);
  return itens.length;
}
