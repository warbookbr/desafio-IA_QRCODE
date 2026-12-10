// Sons, etapa 1, critérios 1, 2, 3 e 5: com AudioContext e localStorage falsos.
import { afterEach, describe, expect, it } from "vitest";
import { criarMotorDeSom } from "../motor.js";
import { CHAVE_PREFERENCIA } from "../regras/preferencia.js";
import { RECEITA_EXEMPLO } from "../receitas.js";
import { armazenamentoQuebrado, criarArmazenamentoFalso, criarFabricaDeAudioFalso, esperarEstado } from "./audio_falso.js";

function montar(inicial) {
  const audio = criarFabricaDeAudioFalso();
  const armazenamento = criarArmazenamentoFalso(inicial);
  const motor = criarMotorDeSom({ criarContexto: audio.criarContexto, armazenamento });
  return { audio, armazenamento, motor };
}

describe("som desligado (critério 1)", () => {
  it("por padrão, tocar não cria contexto nem nó", () => {
    const { audio, motor } = montar();
    expect(motor.tocar(RECEITA_EXEMPLO)).toBeNull();
    expect(motor.tocar(RECEITA_EXEMPLO)).toBeNull();
    expect(audio.contextos).toHaveLength(0);
  });

  it("desligado pelo botão, suspende o contexto e não cria nem inicia nó novo", async () => {
    const { audio, motor } = montar();
    motor.ligar();
    motor.tocar(RECEITA_EXEMPLO);
    const [ctx] = audio.contextos;
    const nos = ctx.nos.length;
    const iniciadas = ctx.iniciadas.length;

    motor.desligar();
    await esperarEstado();
    expect(ctx.state).toBe("suspended");
    expect(motor.tocar(RECEITA_EXEMPLO)).toBeNull();
    expect(ctx.nos).toHaveLength(nos);
    expect(ctx.iniciadas).toHaveLength(iniciadas);
    expect(audio.contextos).toHaveLength(1);
  });

  it("sem Web Audio no navegador, ligar e tocar não quebram", () => {
    const motor = criarMotorDeSom({ criarContexto: () => null, armazenamento: criarArmazenamentoFalso() });
    motor.ligar();
    expect(motor.ligado).toBe(true);
    expect(motor.tocar(RECEITA_EXEMPLO)).toBeNull();
  });
});

describe("Web Audio que falha", () => {
  it("se criar o AudioContext lança, vale como sem Web Audio: estado e ouvintes coerentes", () => {
    const armazenamento = criarArmazenamentoFalso();
    let tentativas = 0;
    const motor = criarMotorDeSom({
      criarContexto: () => {
        tentativas += 1;
        throw new Error("NotAllowedError");
      },
      armazenamento,
    });
    const vistos = [];
    motor.aoMudar((ligado) => vistos.push(ligado));
    expect(() => motor.ligar()).not.toThrow();
    expect(motor.ligado).toBe(true);
    expect(vistos).toEqual([true]);
    expect(armazenamento.dados.get(CHAVE_PREFERENCIA)).toBe("ligado");
    expect(() => motor.tocar(RECEITA_EXEMPLO)).not.toThrow();
    expect(motor.tocar(RECEITA_EXEMPLO)).toBeNull();
    expect(tentativas).toBeGreaterThan(0);
    expect(() => motor.desligar()).not.toThrow();
    expect(vistos).toEqual([true, false]);
  });
});

describe("começa desligado (critério 2)", () => {
  it("na primeira visita, o som está desligado e não há contexto", () => {
    const { audio, motor } = montar();
    expect(motor.ligado).toBe(false);
    expect(audio.contextos).toHaveLength(0);
  });

  it("o contexto nasce no gesto que liga o som, e uma vez só", async () => {
    const { audio, motor } = montar();
    motor.ligar();
    expect(audio.contextos).toHaveLength(1);
    await esperarEstado();
    motor.desligar();
    await esperarEstado();
    motor.ligar();
    await esperarEstado();
    expect(audio.contextos).toHaveLength(1);
    expect(audio.contextos[0].state).toBe("running");
  });

  it("liga e desliga rápido, sem esperar o navegador: termina suspenso e sem som", async () => {
    const { audio, motor } = montar();
    motor.ligar();
    const [ctx] = audio.contextos;
    ctx.state = "suspended"; // como o navegador cria o contexto antes do gesto valer
    motor.desligar();
    motor.ligar();
    motor.tocar(RECEITA_EXEMPLO);
    motor.desligar();
    const iniciadas = ctx.iniciadas.length;
    expect(motor.tocar(RECEITA_EXEMPLO)).toBeNull();
    await esperarEstado();
    expect(motor.ligado).toBe(false);
    expect(ctx.state).toBe("suspended");
    expect(ctx.iniciadas).toHaveLength(iniciadas);
  });

  it("a partir de ligado, três trocas rápidas terminam desligado e suspenso", async () => {
    const { audio, motor } = montar();
    motor.ligar();
    await esperarEstado();
    motor.alternar();
    motor.alternar();
    motor.alternar();
    await esperarEstado();
    expect(motor.ligado).toBe(false);
    expect(audio.contextos[0].state).toBe("suspended");
  });

  it("com a preferência ligado salva, o contexto só nasce quando algo toca", () => {
    const { audio, motor } = montar({ [CHAVE_PREFERENCIA]: "ligado" });
    expect(motor.ligado).toBe(true);
    expect(audio.contextos).toHaveLength(0);
    motor.tocar(RECEITA_EXEMPLO);
    expect(audio.contextos).toHaveLength(1);
  });

  it("um contexto que nasce suspenso é retomado ao tocar", async () => {
    const audio = criarFabricaDeAudioFalso();
    const criarSuspenso = () => Object.assign(audio.criarContexto(), { state: "suspended" });
    const motor = criarMotorDeSom({ criarContexto: criarSuspenso, armazenamento: criarArmazenamentoFalso({ [CHAVE_PREFERENCIA]: "ligado" }) });
    motor.tocar(RECEITA_EXEMPLO);
    await esperarEstado();
    expect(audio.contextos[0].state).toBe("running");
  });
});

describe("preferência no navegador (critério 3)", () => {
  it("ligar e desligar gravam no armazenamento, e um motor novo lê de volta", () => {
    const { armazenamento, motor } = montar();
    motor.ligar();
    expect(armazenamento.dados.get(CHAVE_PREFERENCIA)).toBe("ligado");
    expect(criarMotorDeSom({ criarContexto: () => null, armazenamento }).ligado).toBe(true);
    motor.desligar();
    expect(armazenamento.dados.get(CHAVE_PREFERENCIA)).toBe("desligado");
    expect(criarMotorDeSom({ criarContexto: () => null, armazenamento }).ligado).toBe(false);
  });

  it("valor estranho salvo vira som desligado", () => {
    expect(montar({ [CHAVE_PREFERENCIA]: "sim" }).motor.ligado).toBe(false);
  });

  it("armazenamento bloqueado não quebra: começa desligado e ainda liga na sessão", () => {
    const audio = criarFabricaDeAudioFalso();
    const motor = criarMotorDeSom({ criarContexto: audio.criarContexto, armazenamento: armazenamentoQuebrado });
    expect(motor.ligado).toBe(false);
    expect(() => motor.alternar()).not.toThrow();
    expect(motor.ligado).toBe(true);
  });

  describe("localStorage do navegador que lança ao ser lido", () => {
    afterEach(() => {
      delete globalThis.localStorage;
    });

    it("sem armazenamento passado, o motor usa o do navegador e cai para a memória", () => {
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        get() {
          throw new Error("SecurityError: acesso ao localStorage negado");
        },
      });
      const motor = criarMotorDeSom({ criarContexto: () => null });
      expect(motor.ligado).toBe(false);
      expect(() => motor.ligar()).not.toThrow();
      expect(motor.ligado).toBe(true);
    });

    it("sem armazenamento passado, usa o localStorage do navegador quando ele existe", () => {
      const armazenamento = criarArmazenamentoFalso({ [CHAVE_PREFERENCIA]: "ligado" });
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: armazenamento });
      const motor = criarMotorDeSom({ criarContexto: () => null });
      expect(motor.ligado).toBe(true);
      motor.desligar();
      expect(armazenamento.dados.get(CHAVE_PREFERENCIA)).toBe("desligado");
    });
  });

  it("sem armazenamento, funciona só na memória", () => {
    const motor = criarMotorDeSom({ criarContexto: () => null, armazenamento: null });
    expect(motor.ligado).toBe(false);
    motor.ligar();
    expect(motor.ligado).toBe(true);
  });

  it("avisa quem acompanha a mudança de estado", () => {
    const { motor } = montar();
    const vistos = [];
    motor.aoMudar((ligado) => vistos.push(ligado));
    motor.alternar();
    motor.alternar();
    expect(vistos).toEqual([true, false]);
  });
});

describe("receita de exemplo (critério 5)", () => {
  it("monta o grafo da bolha, inicia as fontes agora e liga a saída no barramento", () => {
    const { audio, motor } = montar();
    motor.ligar();
    const ctx = audio.contextos[0];
    const [barramento] = ctx.nos;
    expect(barramento.tipo).toBe("ganho");
    expect(ctx.ligacoes).toEqual([[barramento, ctx.destination]]);

    const tocado = motor.tocar(RECEITA_EXEMPLO);
    expect(tocado.duracao).toBeCloseTo(0.3);
    // A bolha: um oscilador (corpo) com sweep de altura e um envelope de ganho.
    const osciladores = ctx.nos.filter((no) => no.tipo === "oscilador");
    expect(osciladores).toHaveLength(1);
    expect(ctx.iniciadas).toEqual([[osciladores[0], ctx.currentTime]]);
    expect(osciladores[0].frequency.agendados.at(-1)).toEqual(["exponencial", 1000, ctx.currentTime + 0.1]);
    // Toda ligação para a saída do contexto sai do barramento, nunca da receita.
    const paraODestino = ctx.ligacoes.filter(([, alvo]) => alvo === ctx.destination);
    expect(paraODestino).toEqual([[barramento, ctx.destination]]);
    expect(ctx.ligacoes.some(([de, alvo]) => alvo === barramento && de !== barramento)).toBe(true);
  });

  it("receita sem saída válida não toca nem quebra", () => {
    const { audio, motor } = montar();
    motor.ligar();
    expect(motor.tocar({ PASSOS: [], PARAMS: {}, semente: 0 })).toBeNull();
    expect(audio.contextos[0].iniciadas).toHaveLength(0);
  });
});
