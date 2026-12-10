// Âncoras da casa (núcleo 5): onde cada melhoria aparece na tela. O id é o nome
// da âncora da peça 3D no nos-modelar (o mesmo id da melhoria no catálogo) e a
// porta é a entrada. A posição é a da casa provisória (em metros, no chão, com
// a porta em z positivo); quando o GLB da casa chegar, a cena usa as âncoras
// dele (cena/casa.js). `planta` é a casa em 2D, sem WebGL: coluna e linha.
import { melhoriaPeloId } from "./casa.js";

const ancora = (id, nome, x, z, coluna, linha) => Object.freeze({ id, nome, posicao: Object.freeze({ x, z }), planta: Object.freeze({ coluna, linha }) });

export const ANCORAS_DA_CASA = Object.freeze([
  ancora("ancora-porta", "Porta", 0, 2.4, 2, 2),
  ancora("ancora-horta", "Horta", 4.2, 1.2, 3, 2),
  ancora("ancora-fogao", "Fogão", -1.2, -1.6, 2, 1),
  ancora("ancora-mesa", "Mesa", 0.9, 0.3, 3, 1),
  ancora("ancora-cama", "Cama", -2.2, 1.0, 1, 2),
  ancora("ancora-geladeira", "Geladeira", -2.4, -1.6, 1, 1),
]);

/**
 * As âncoras com o que está na casa: `presente` (a porta sempre; a melhoria se
 * foi comprada) e um `rotulo` para o jogador e o leitor de tela.
 */
export function ancorasDaCasa(melhorias) {
  return ANCORAS_DA_CASA.map((a) => {
    const melhoria = melhoriaPeloId(a.id);
    if (!melhoria) return { ...a, presente: true, rotulo: `${a.nome}: a entrada da casa` };
    const presente = melhorias.includes(a.id);
    return { ...a, presente, rotulo: presente ? `${a.nome}: ${melhoria.nome}, já na casa` : `${a.nome}: ainda não tem ${melhoria.nome.toLowerCase()}` };
  });
}
