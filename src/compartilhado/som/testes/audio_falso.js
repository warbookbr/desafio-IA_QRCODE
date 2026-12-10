// AudioContext falso para os testes do som: registra cada nó criado, cada
// ligação e cada fonte iniciada, sem Web Audio. Conta também os contextos criados.

function parametroFalso(valor = 0) {
  return {
    value: valor,
    agendados: [],
    cancelScheduledValues(t) { this.agendados.push(["cancelar", t]); },
    setValueAtTime(v, t) { this.agendados.push(["fixar", v, t]); },
    linearRampToValueAtTime(v, t) { this.agendados.push(["linear", v, t]); },
    exponentialRampToValueAtTime(v, t) { this.agendados.push(["exponencial", v, t]); },
  };
}

export function criarFabricaDeAudioFalso() {
  const contextos = [];

  function criarContexto() {
    const ctx = {
      sampleRate: 8000,
      currentTime: 1.5,
      state: "running",
      nos: [],
      iniciadas: [],
      ligacoes: [],
      suspensoes: 0,
      retomadas: 0,
      suspend() { ctx.state = "suspended"; ctx.suspensoes += 1; return Promise.resolve(); },
      resume() { ctx.state = "running"; ctx.retomadas += 1; return Promise.resolve(); },
    };
    ctx.destination = { tipo: "destino" };

    const no = (tipo, extra = {}) => {
      const criado = {
        tipo,
        ...extra,
        connect(alvo) { ctx.ligacoes.push([criado, alvo]); return alvo; },
        disconnect() {},
      };
      ctx.nos.push(criado);
      return criado;
    };
    const fonte = (tipo, extra) => {
      const criada = no(tipo, extra);
      criada.start = (quando) => ctx.iniciadas.push([criada, quando]);
      criada.stop = () => {};
      return criada;
    };

    ctx.createOscillator = () => fonte("oscilador", { type: "sine", frequency: parametroFalso(440) });
    ctx.createBufferSource = () => fonte("buffer", { buffer: null, loop: false });
    ctx.createGain = () => no("ganho", { gain: parametroFalso(1) });
    ctx.createBiquadFilter = () => no("filtro", { type: "lowpass", frequency: parametroFalso(350), Q: parametroFalso(1) });
    ctx.createBuffer = (_canais, n) => {
      const dados = new Float32Array(n);
      return { getChannelData: () => dados };
    };

    contextos.push(ctx);
    return ctx;
  }

  return { contextos, criarContexto };
}

/** Armazenamento falso com a interface do localStorage (getItem e setItem). */
export function criarArmazenamentoFalso(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    dados,
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
  };
}

/** Armazenamento que falha em tudo, como o localStorage bloqueado. */
export const armazenamentoQuebrado = {
  getItem() { throw new Error("bloqueado"); },
  setItem() { throw new Error("bloqueado"); },
};
