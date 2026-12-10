// Minijogo de exemplo, só para os testes do registro. Sorteia com a semente do
// estado do mês, então o mesmo estado gera o mesmo resultado. `mudanca` troca
// campos do resultado (para gerar resultados inválidos) e `jogar` substitui a
// partida inteira.
import { criarAleatorio } from "../../compartilhado/regras/aleatorio.js";

export function criarMinijogoDeExemplo({ id = "exemplo", nome = "Minijogo de exemplo", mudanca = {}, jogar } = {}) {
  const recebidos = [];
  return {
    id,
    nome,
    recebidos,
    jogar:
      jogar ??
      ((estadoDoMes) => {
        recebidos.push({ ...estadoDoMes });
        const aleatorio = criarAleatorio(estadoDoMes.semente);
        const quantidade = aleatorio.inteiro(1, 3);
        return {
          minijogo: id,
          variacaoDinheiroCentavos: -quantidade * 899,
          variacaoSaude: 2,
          itens: [{ produto: "Banana prata (kg)", quantidade, precoUnitarioCentavos: 899 }],
          resumo: `Comprou ${quantidade} kg de banana.`,
          ...mudanca,
        };
      }),
  };
}
