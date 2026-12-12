// Mundo 1, critérios 1 e 2 (formas simples): cada encaixe tem a caixa
// envolvente igual ao tamanho do arquivo, no lugar e no giro; o nível muda a
// aparência sem mudar a caixa.
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { criarEncaixe, criarForma } from "../cena/formas.js";
import { ENCAIXES, encaixePorId } from "../regras/encaixes.js";

const TOLERANCIA = 0.01;

function caixaNoMundo(objeto) {
  objeto.updateMatrixWorld(true);
  return new Box3().setFromObject(objeto);
}

function caixaEsperada(encaixe) {
  const giro = (encaixe.rotY * Math.PI) / 180;
  const [lx, ly, lz] = encaixe.tamanho;
  const mx = (Math.abs(Math.cos(giro)) * lx + Math.abs(Math.sin(giro)) * lz) / 2;
  const mz = (Math.abs(Math.sin(giro)) * lx + Math.abs(Math.cos(giro)) * lz) / 2;
  const [x, y, z] = encaixe.pos;
  return { min: [x - mx, y, z - mz], max: [x + mx, y + ly, z + mz] };
}

/** Resumo da aparência: material, cor e número de vértices de cada malha. */
function aparencia(objeto) {
  const lista = [];
  objeto.traverse((f) => f.isMesh && lista.push(`${f.material.name}:${f.material.color.getHexString()}:${f.geometry.attributes.position.count}`));
  return lista.sort().join("|");
}

describe("formas simples nas medidas do arquivo", () => {
  it.each(ENCAIXES.map((e) => [e.id, e]))("%s", (_id, encaixe) => {
    const grupo = criarEncaixe(encaixe);
    expect(grupo.rotation.y).toBeCloseTo((encaixe.rotY * Math.PI) / 180, 9);
    // Giro fora de múltiplo de 90 graus (os tufos de grama): a caixa vale antes do giro.
    const reto = Math.abs(encaixe.rotY % 90) < 1e-9;
    const caixa = reto ? caixaNoMundo(grupo) : caixaNoMundo(grupo.children[0]);
    // O gramado na forma simples fica rente, com 2 cm (as pedras do caminho à vista).
    const medida = encaixe.peca === "patio-placa-lisa.glb" ? { ...encaixe, tamanho: [encaixe.tamanho[0], 0.02, encaixe.tamanho[2]] } : encaixe;
    const esperada = reto ? caixaEsperada(medida) : caixaEsperada({ ...medida, pos: [0, 0, 0], rotY: 0 });
    for (let i = 0; i < 3; i++) {
      const eixo = ["x", "y", "z"][i];
      expect(caixa.min[eixo], `${encaixe.id} min ${eixo}`).toBeCloseTo(esperada.min[i], 2);
      expect(caixa.max[eixo], `${encaixe.id} max ${eixo}`).toBeCloseTo(esperada.max[i], 2);
    }
  });
});

describe("níveis na forma simples", () => {
  it.each(["cerca-frente-m9p5", "cerca-canto-m10-m6", "movel-geladeira", "movel-fogao", "movel-mesa", "movel-cama", "movel-sofa", "porta-entrada", "janela-1"])(
    "%s muda de aparência a cada nível, com a mesma caixa",
    (id) => {
      const encaixe = encaixePorId(id);
      const formas = [1, 2, 3].map((nivel) => criarForma(encaixe, nivel));
      const aparencias = formas.map(aparencia);
      expect(new Set(aparencias).size).toBe(3);
      const tamanhos = formas.map((f) => caixaNoMundo(f).getSize(new Vector3()));
      for (const t of tamanhos) {
        expect(Math.abs(t.x - encaixe.tamanho[0])).toBeLessThan(TOLERANCIA);
        expect(Math.abs(t.y - encaixe.tamanho[1])).toBeLessThan(TOLERANCIA);
        expect(Math.abs(t.z - encaixe.tamanho[2])).toBeLessThan(TOLERANCIA);
      }
    },
  );

  it("a parede interna e o piso da casa mudam de cor pelo nível", () => {
    const casa = encaixePorId("casa");
    const cores = (niveis) => {
      const achadas = {};
      criarForma(casa, 1, niveis).traverse((f) => {
        if (f.isMesh && ["parede-interna", "piso"].includes(f.material.name)) achadas[f.material.name] = f.material.color.getHexString();
      });
      return achadas;
    };
    const n1 = cores({ "parede-interna": 1, piso: 1 });
    const n3 = cores({ "parede-interna": 3, piso: 2 });
    expect(n1["parede-interna"]).toBeDefined();
    expect(n3["parede-interna"]).not.toBe(n1["parede-interna"]);
    expect(n3.piso).not.toBe(n1.piso);
  });
});
