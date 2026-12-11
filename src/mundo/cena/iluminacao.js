// Luz e cor do mundo pelos valores das pranchas do Modelar (regras/luz.js):
// os nomes de LUZ (saída, tom e tipo de sombra) viram as constantes do
// Three.js aqui, e o renderizador, o hemisfério, o sol e a intensidade do
// ambiente saem de LUZ. O ambiente em si (RoomEnvironment pelo PMREM) é
// gerado em mundo3d.js, que tem o renderizador.
import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, PCFShadowMap, SRGBColorSpace } from "three";
import { LUZ } from "../regras/luz.js";

const CONSTANTES = {
  saida: { srgb: SRGBColorSpace },
  tom: { "aces-filmic": ACESFilmicToneMapping },
  sombra: { pcf: PCFShadowMap },
};

/** A constante do Three.js para um nome de LUZ ("tom", "aces-filmic"); nome desconhecido é erro. */
export function constanteDoThree(tipo, nome) {
  const valor = CONSTANTES[tipo]?.[nome];
  if (valor === undefined) throw new RangeError(`Mundo: ${tipo} "${nome}" não é um dos que o mundo conhece (${Object.keys(CONSTANTES[tipo] ?? {}).join(", ")}).`);
  return valor;
}

/** Saída de cor, tom, exposição e sombra de LUZ, e a densidade de pixels do ajuste (regras/qualidade.js). */
export function configurarRenderizador(renderizador, ajuste) {
  renderizador.setPixelRatio(ajuste.densidade);
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = constanteDoThree("sombra", LUZ.tipoDeSombra);
  renderizador.outputColorSpace = constanteDoThree("saida", LUZ.saida);
  renderizador.toneMapping = constanteDoThree("tom", LUZ.tom);
  renderizador.toneMappingExposure = LUZ.exposicao;
}

/** Põe na cena o hemisfério e o sol (com sombra macia de `ladoDaSombra` px) e a intensidade do ambiente; devolve o sol. */
export function montarLuz(cena, ladoDaSombra) {
  const ceu = new HemisphereLight(LUZ.hemisferio.ceu, LUZ.hemisferio.chao, LUZ.hemisferio.intensidade);
  const sol = new DirectionalLight(LUZ.sol.cor, LUZ.sol.intensidade);
  sol.castShadow = true;
  sol.shadow.mapSize.set(ladoDaSombra, ladoDaSombra);
  sol.shadow.bias = LUZ.sol.sombra.bias;
  sol.shadow.normalBias = LUZ.sol.sombra.normalBias;
  sol.shadow.radius = LUZ.sol.sombra.raio;
  Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
  cena.add(ceu, sol, sol.target);
  cena.environmentIntensity = LUZ.ambiente.intensidade;
  return sol;
}
