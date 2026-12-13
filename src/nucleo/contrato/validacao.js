// Validação própria do contrato, sem biblioteca: cada campo é descrito por um
// validador que devolve a lista de erros, em português, com o caminho do campo
// (por exemplo "resultado.itens[1].quantidade: precisa ser no mínimo 1; recebi 0.").
// JavaScript puro: roda no navegador e nos testes, sem DOM.

const EXEMPLO_CENTAVOS = "por exemplo 1250 para R$ 12,50";

/** Descreve o valor recebido para a mensagem de erro. */
function descrever(valor) {
  if (valor === null) return "null";
  if (Array.isArray(valor)) return "uma lista";
  if (typeof valor === "string") return `o texto ${JSON.stringify(valor)}`;
  if (typeof valor === "object") return "um objeto";
  return String(valor);
}

function erro(caminho, texto, valor) {
  return `${caminho}: ${texto}; recebi ${descrever(valor)}.`;
}

/**
 * @param {string} caminho
 * @param {number} valor
 * @param {{ minimo?: number, maximo?: number }} opcoes
 */
function limites(caminho, valor, { minimo, maximo }) {
  if (minimo !== undefined && maximo !== undefined && (valor < minimo || valor > maximo)) {
    return [erro(caminho, `precisa estar entre ${minimo} e ${maximo}`, valor)];
  }
  if (minimo !== undefined && valor < minimo) return [erro(caminho, `precisa ser no mínimo ${minimo}`, valor)];
  if (maximo !== undefined && valor > maximo) return [erro(caminho, `precisa ser no máximo ${maximo}`, valor)];
  return [];
}

/**
 * Número finito, com fração, e limites opcionais (núcleo 5: a cobertura da cesta, de 0 a 1).
 * @param {{ minimo?: number, maximo?: number }} [opcoes]
 */
export function numero(opcoes = {}) {
  return (valor, caminho) => {
    if (typeof valor !== "number" || !Number.isFinite(valor)) return [erro(caminho, "precisa ser um número", valor)];
    return limites(caminho, valor, opcoes);
  };
}

/**
 * Número inteiro exato (Number.isSafeInteger), com limites opcionais.
 * @param {{ minimo?: number, maximo?: number }} [opcoes]
 */
export function inteiro(opcoes = {}) {
  return (valor, caminho) => {
    if (!Number.isSafeInteger(valor)) return [erro(caminho, "precisa ser um número inteiro", valor)];
    return limites(caminho, valor, opcoes);
  };
}

/**
 * Dinheiro: sempre inteiro em centavos, nunca fração.
 * @param {{ minimo?: number, maximo?: number }} [opcoes]
 */
export function centavos(opcoes = {}) {
  return (valor, caminho) => {
    if (!Number.isSafeInteger(valor)) {
      return [erro(caminho, `precisa ser um número inteiro de centavos (${EXEMPLO_CENTAVOS})`, valor)];
    }
    return limites(caminho, valor, opcoes);
  };
}

/** Valor fixo (por exemplo, a versão do contrato). */
export function igual(esperado) {
  return (valor, caminho) => (valor === esperado ? [] : [erro(caminho, `precisa ser ${esperado}`, valor)]);
}

/**
 * Texto não vazio, com tamanho máximo e formato opcionais.
 * @param {{ maximo?: number, formato?: RegExp, explicacaoDoFormato?: string }} [opcoes]
 */
export function texto({ maximo, formato, explicacaoDoFormato } = {}) {
  return (valor, caminho) => {
    if (typeof valor !== "string") return [erro(caminho, "precisa ser um texto", valor)];
    if (valor.trim() === "") return [erro(caminho, "não pode ficar vazio", valor)];
    if (maximo !== undefined && valor.length > maximo) {
      return [erro(caminho, `pode ter no máximo ${maximo} caracteres`, `${valor.length} caracteres`)];
    }
    if (formato && !formato.test(valor)) return [erro(caminho, `precisa ter ${explicacaoDoFormato}`, valor)];
    return [];
  };
}

/**
 * Lista em que cada item segue `validarItem`.
 * @param {(valor: unknown, caminho: string) => string[]} validarItem
 * @param {{ maximo?: number }} [opcoes]
 */
export function lista(validarItem, { maximo } = {}) {
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return [erro(caminho, "precisa ser uma lista", valor)];
    if (maximo !== undefined && valor.length > maximo) {
      return [erro(caminho, `pode ter no máximo ${maximo} itens`, `${valor.length} itens`)];
    }
    return valor.flatMap((item, indice) => validarItem(item, `${caminho}[${indice}]`));
  };
}

/**
 * Campo opcional de um objeto: se faltar, não há erro (quem lê decide o
 * padrão); se vier, segue `validar`.
 */
export function opcional(validar) {
  const validador = (valor, caminho) => validar(valor, caminho);
  validador.opcional = true;
  return validador;
}

const ehObjetoSimples = (valor) =>
  valor !== null && typeof valor === "object" && !Array.isArray(valor) && Object.getPrototypeOf(valor) === Object.prototype;

/** Objeto com exatamente os campos de `campos` (obrigatórios, menos os `opcional`; nenhum a mais). */
export function objeto(campos) {
  return (valor, caminho) => {
    if (!ehObjetoSimples(valor)) return [erro(caminho, "precisa ser um objeto", valor)];
    const erros = [];
    for (const [nome, validar] of Object.entries(campos)) {
      if (!Object.hasOwn(valor, nome) || valor[nome] === undefined) {
        if (validar.opcional) continue;
        erros.push(`${caminho}.${nome}: campo obrigatório faltando.`);
      } else {
        erros.push(...validar(valor[nome], `${caminho}.${nome}`));
      }
    }
    for (const nome of Object.keys(valor)) {
      if (!Object.hasOwn(campos, nome)) erros.push(`${caminho}.${nome}: campo desconhecido.`);
    }
    return erros;
  };
}

// Listas maiores que isso nem são copiadas (o contrato aceita bem menos).
const MAXIMO_COPIA = 10_000;

/**
 * Cópia profunda congelada, feita ANTES de validar: cada campo é lido uma vez só
 * (um getter não muda de valor entre a validação e a cópia), só os campos
 * próprios e enumeráveis de objetos simples entram, e uma lista é lida por
 * índice (posição vazia vira undefined e é recusada). Outros objetos ficam como
 * estão, para a validação recusá-los.
 */
function copiaCongelada(valor) {
  if (Array.isArray(valor)) {
    if (valor.length > MAXIMO_COPIA) throw new RangeError(`lista com ${valor.length} posições`);
    const copia = [];
    for (let indice = 0; indice < valor.length; indice += 1) copia.push(copiaCongelada(valor[indice]));
    return Object.freeze(copia);
  }
  if (ehObjetoSimples(valor)) {
    const copia = {};
    for (const chave of Object.keys(valor)) copia[chave] = copiaCongelada(valor[chave]);
    return Object.freeze(copia);
  }
  return valor;
}

const textoDoErro = (erro) => {
  try {
    return String(erro?.message ?? erro);
  } catch {
    return "erro sem descrição";
  }
};

/**
 * Cria a função de validação pública de um formato: copia o valor e valida a
 * cópia. Devolve `{ ok: true, valor }` (a cópia, congelada) ou
 * `{ ok: false, erros }`; nunca lança erro.
 */
export function criarValidacao(nome, validar) {
  return (valor) => {
    let copia;
    try {
      copia = copiaCongelada(valor);
    } catch (erro) {
      return { ok: false, erros: [`${nome}: não foi possível ler o valor (${textoDoErro(erro)}).`] };
    }
    const erros = validar(copia, nome);
    return erros.length === 0 ? { ok: true, valor: copia } : { ok: false, erros };
  };
}
