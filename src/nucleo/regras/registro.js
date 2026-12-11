// Registro dos minijogos: o núcleo executa um minijogo pelo id, entrega o estado
// do mês validado e congelado e só aceita o resultado que passa pelo contrato.
// Um resultado recusado não muda nada: quem aplica o resultado ao mês é o núcleo,
// e só com `ok: true`.
//
// Um minijogo é um objeto { id, nome, jogar(estadoDoMes), tipo? }, em que `jogar`
// devolve o resultado (ou uma promessa dele) no formato de src/nucleo/contrato/.
// `tipo` (núcleo 5) diz se é o minijogo das compras do mês ("compras", sem
// custo de energia) ou de recuperação ("recuperacao", o padrão, que gasta energia).
import { FORMATO_ID_MINIJOGO, validarEstadoDoMes, validarResultado } from "../contrato/index.js";

/** Tipos de minijogo: as compras do mês e as partidas de recuperação. */
export const TIPOS_DE_MINIJOGO = Object.freeze(["compras", "recuperacao"]);
const TIPO_PADRAO = "recuperacao";

function conferirMinijogo(minijogo) {
  if (minijogo === null || typeof minijogo !== "object") {
    throw new TypeError("Minijogo inválido: precisa ser um objeto { id, nome, jogar }.");
  }
  const { id, nome, jogar } = minijogo;
  if (typeof id !== "string" || !FORMATO_ID_MINIJOGO.test(id)) {
    throw new TypeError(`Minijogo inválido: o id precisa ser o nome da pasta, em minúsculas e com hífens; recebi ${JSON.stringify(id)}.`);
  }
  if (typeof nome !== "string" || nome.trim() === "") {
    throw new TypeError(`Minijogo "${id}" inválido: falta o nome para mostrar ao jogador.`);
  }
  if (typeof jogar !== "function") {
    throw new TypeError(`Minijogo "${id}" inválido: falta a função jogar(estadoDoMes).`);
  }
  if (minijogo.tipo !== undefined && !TIPOS_DE_MINIJOGO.includes(minijogo.tipo)) {
    throw new TypeError(`Minijogo "${id}" inválido: o tipo precisa ser "compras" ou "recuperacao"; recebi ${JSON.stringify(minijogo.tipo)}.`);
  }
}

/** Texto do erro lançado pelo minijogo, ou null se ele não tiver texto legível. */
function mensagemDe(erro) {
  try {
    const texto = typeof erro === "string" ? erro : erro instanceof Error ? erro.message : null;
    return typeof texto === "string" && texto.trim() !== "" ? texto.trim().replace(/\.?$/, ".") : null;
  } catch {
    return null;
  }
}

export function criarRegistro() {
  const minijogos = new Map();

  /** Registra um minijogo; lança erro se ele for inválido ou o id já existir. */
  function registrar(minijogo) {
    conferirMinijogo(minijogo);
    if (minijogos.has(minijogo.id)) throw new Error(`O minijogo "${minijogo.id}" já está registrado.`);
    minijogos.set(minijogo.id, minijogo);
  }

  /** Minijogos registrados, na ordem de registro, com o tipo. */
  function listar() {
    return [...minijogos.values()].map(({ id, nome, tipo = TIPO_PADRAO }) => ({ id, nome, tipo }));
  }

  /**
   * Executa o minijogo com o estado do mês.
   * Devolve { ok: true, resultado, tipo } (o resultado congelado; o tipo, para
   * aplicarResultado) ou { ok: false, erros }.
   */
  async function executar(id, estadoDoMes) {
    const minijogo = minijogos.get(id);
    if (!minijogo) return { ok: false, erros: [`O minijogo "${id}" não está registrado.`] };

    const entrada = validarEstadoDoMes(estadoDoMes);
    if (!entrada.ok) return { ok: false, erros: ["O estado do mês está inválido.", ...entrada.erros] };

    try {
      const devolvido = await minijogo.jogar(entrada.valor);
      const saida = validarResultado(devolvido);
      const erros = saida.ok ? [] : [...saida.erros];
      if (saida.ok && saida.valor.minijogo !== id) {
        erros.push(`resultado.minijogo: precisa ser "${id}" (o minijogo que jogou); recebi "${saida.valor.minijogo}".`);
      }
      if (erros.length > 0) return { ok: false, erros: [`O minijogo "${id}" devolveu um resultado inválido.`, ...erros] };
      return { ok: true, resultado: saida.valor, tipo: minijogo.tipo ?? TIPO_PADRAO };
    } catch (erro) {
      // Nada aqui dentro pode virar rejeição: qualquer falha é uma recusa.
      const mensagem = mensagemDe(erro);
      return { ok: false, erros: [mensagem ? `O minijogo "${id}" falhou: ${mensagem}` : `O minijogo "${id}" falhou sem dizer o motivo.`] };
    }
  }

  return { registrar, listar, executar };
}
