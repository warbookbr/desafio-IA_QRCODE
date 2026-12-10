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

function limites(caminho, valor, { minimo, maximo }) {
  if (minimo !== undefined && maximo !== undefined && (valor < minimo || valor > maximo)) {
    return [erro(caminho, `precisa estar entre ${minimo} e ${maximo}`, valor)];
  }
  if (minimo !== undefined && valor < minimo) return [erro(caminho, `precisa ser no mínimo ${minimo}`, valor)];
  if (maximo !== undefined && valor > maximo) return [erro(caminho, `precisa ser no máximo ${maximo}`, valor)];
  return [];
}

/** Número inteiro exato (Number.isSafeInteger), com limites opcionais. */
export function inteiro(opcoes = {}) {
  return (valor, caminho) => {
    if (!Number.isSafeInteger(valor)) return [erro(caminho, "precisa ser um número inteiro", valor)];
    return limites(caminho, valor, opcoes);
  };
}

/** Dinheiro: sempre inteiro em centavos, nunca fração. */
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

/** Texto não vazio, com tamanho máximo e formato opcionais. */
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

/** Lista em que cada item segue `validarItem`. */
export function lista(validarItem, { maximo } = {}) {
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return [erro(caminho, "precisa ser uma lista", valor)];
    if (maximo !== undefined && valor.length > maximo) {
      return [erro(caminho, `pode ter no máximo ${maximo} itens`, `${valor.length} itens`)];
    }
    return valor.flatMap((item, indice) => validarItem(item, `${caminho}[${indice}]`));
  };
}

const ehObjetoSimples = (valor) =>
  valor !== null && typeof valor === "object" && !Array.isArray(valor) && Object.getPrototypeOf(valor) === Object.prototype;

/** Objeto com exatamente os campos de `campos` (todos obrigatórios; nenhum a mais). */
export function objeto(campos) {
  return (valor, caminho) => {
    if (!ehObjetoSimples(valor)) return [erro(caminho, "precisa ser um objeto", valor)];
    const erros = [];
    for (const [nome, validar] of Object.entries(campos)) {
      if (!Object.hasOwn(valor, nome) || valor[nome] === undefined) {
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

/** Cópia profunda congelada de um valor já validado (só objetos, listas e primitivos). */
export function copiaCongelada(valor) {
  if (Array.isArray(valor)) return Object.freeze(valor.map(copiaCongelada));
  if (valor !== null && typeof valor === "object") {
    return Object.freeze(Object.fromEntries(Object.entries(valor).map(([chave, item]) => [chave, copiaCongelada(item)])));
  }
  return valor;
}

/**
 * Cria a função de validação pública de um formato.
 * Devolve `{ ok: true, valor }` (cópia congelada) ou `{ ok: false, erros }`.
 */
export function criarValidacao(nome, validar) {
  return (valor) => {
    const erros = validar(valor, nome);
    return erros.length === 0 ? { ok: true, valor: copiaCongelada(valor) } : { ok: false, erros };
  };
}
