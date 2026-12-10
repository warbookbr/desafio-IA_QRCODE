// Núcleo 5, critério 13 (Tela da casa): a cena provisória tem um marcador por
// âncora, as melhorias compradas ficam em destaque e, quando o GLB da casa
// chegar (frente de Modelos 3D), os marcadores vão para as âncoras do modelo.
// Testado com um GLB falso, no Node (sem WebGL: só a cena, sem renderizador).
import { describe, expect, it } from "vitest";
import { criarGlb } from "../../compartilhado/visual/testes/glb_minimo.js";
import { lerModeloCartoon } from "../../compartilhado/visual/cena/carregar_modelo.js";
import { ancorasDoModelo, atualizarMarcadores, montarCenaDaCasa, trocarPeloModelo } from "../cena/casa.js";
import { ANCORAS_DA_CASA, ancorasDaCasa } from "../regras/ancoras_da_casa.js";

const buffer = (glb) => glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);

/** GLB falso com as âncoras pedidas, cada uma numa posição. */
async function modeloFalso(posicoes) {
  const nomes = Object.keys(posicoes);
  const glb = criarGlb({
    ancoras: nomes,
    ajustarJson: (json) => {
      for (const no of json.nodes) if (posicoes[no.name]) no.translation = posicoes[no.name];
      return json;
    },
  });
  return lerModeloCartoon(buffer(glb));
}

describe("cena da casa", () => {
  it("tem céu, chão, a casa provisória e um marcador por âncora, na posição da tabela", () => {
    const casa = montarCenaDaCasa();
    expect(casa.cena.background).toBeTruthy();
    expect(casa.cena.getObjectByName("chao")).toBeDefined();
    expect(casa.cena.getObjectByName("casa-provisoria")).toBeDefined();
    expect([...casa.marcadores.keys()]).toEqual(ANCORAS_DA_CASA.map((a) => a.id));
    for (const a of ANCORAS_DA_CASA) {
      const marcador = casa.marcadores.get(a.id);
      expect([marcador.position.x, marcador.position.z]).toEqual([a.posicao.x, a.posicao.z]);
    }
  });

  it("as melhorias compradas ficam em destaque e as outras, apagadas", () => {
    const casa = montarCenaDaCasa();
    atualizarMarcadores(casa, ancorasDaCasa(["ancora-fogao"]));
    const destaque = (id) => casa.marcadores.get(id).userData.presente;
    expect(destaque("ancora-fogao")).toBe(true);
    expect(destaque("ancora-porta")).toBe(true);
    expect(destaque("ancora-mesa")).toBe(false);
    expect(casa.marcadores.get("ancora-fogao").getObjectByName("peca").visible).toBe(true);
    expect(casa.marcadores.get("ancora-mesa").getObjectByName("peca").visible).toBe(false);
  });
});

describe("troca pela casa em GLB (ponto de troca da frente de Modelos 3D)", () => {
  it("lê as âncoras do modelo pelo nome, em coordenadas do mundo", async () => {
    const modelo = await modeloFalso({ "ancora-fogao": [1, 0, -2], "ancora-porta": [0, 0, 3] });
    const ancoras = ancorasDoModelo(modelo);
    expect(ancoras.get("ancora-fogao")).toEqual({ x: 1, y: 0, z: -2 });
    expect(ancoras.get("ancora-porta")).toEqual({ x: 0, y: 0, z: 3 });
    expect(ancoras.has("ancora-mesa")).toBe(false);
  });

  it("tira a casa provisória, põe o modelo e leva os marcadores às âncoras dele; as que faltam ficam onde estavam", async () => {
    const casa = montarCenaDaCasa();
    const modelo = await modeloFalso({ "ancora-fogao": [1, 0, -2], "ancora-cama": [-3, 0, 1.5] });
    const { faltando } = trocarPeloModelo(casa, modelo);
    expect(casa.cena.getObjectByName("casa-provisoria")).toBeUndefined();
    expect(modelo.parent).toBe(casa.cena);
    const fogao = casa.marcadores.get("ancora-fogao").position;
    expect([fogao.x, fogao.z]).toEqual([1, -2]);
    expect(casa.marcadores.get("ancora-cama").position.x).toBe(-3);
    const mesa = ANCORAS_DA_CASA.find((a) => a.id === "ancora-mesa").posicao;
    expect(casa.marcadores.get("ancora-mesa").position.x).toBe(mesa.x);
    expect(faltando).toEqual(["ancora-porta", "ancora-horta", "ancora-mesa", "ancora-geladeira"]);
  });
});
