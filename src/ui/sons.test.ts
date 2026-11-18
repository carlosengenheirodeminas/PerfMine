import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GANHO, SONS, duracaoMs, reiniciarSons, tocar } from './sons';
import type { Som } from './sons';
import { useEstado } from './estado';

interface ParamFalso {
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
}

const registro = {
  contextos: 0,
  oscilador: [] as { type: string; stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> }[],
  fontes: [] as { stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> }[],
  ganhos: [] as { gain: ParamFalso }[],
  resume: vi.fn(async () => undefined),
  estado: 'running',
};
const AGORA = 10;

const param = (): ParamFalso => ({
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});

class ContextoFalso {
  currentTime = AGORA;
  sampleRate = 8000;
  destination = {};
  get state() {
    return registro.estado;
  }
  constructor() {
    registro.contextos++;
  }
  resume = registro.resume;
  createOscillator() {
    const o = { type: '', frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    registro.oscilador.push(o);
    return o;
  }
  createGain() {
    const g = { gain: param(), connect: vi.fn() };
    registro.ganhos.push(g);
    return g;
  }
  createBuffer(_c: number, n: number) {
    return { getChannelData: () => new Float32Array(n) };
  }
  createBufferSource() {
    const s = { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    registro.fontes.push(s);
    return s;
  }
  createBiquadFilter() {
    return { type: '', frequency: param(), connect: vi.fn() };
  }
}

beforeEach(() => {
  registro.contextos = 0;
  registro.oscilador.length = 0;
  registro.fontes.length = 0;
  registro.ganhos.length = 0;
  registro.estado = 'running';
  registro.resume.mockClear();
  reiniciarSons();
  useEstado.setState({ mudo: false });
  vi.stubGlobal('AudioContext', ContextoFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const TODOS: Som[] = ['clique', 'moeda', 'erro', 'fase', 'boom'];

describe('tocar: mudo e contexto preguiçoso', () => {
  it('com mudo ligado, não cria AudioContext nem toca nada', () => {
    useEstado.setState({ mudo: true });
    for (const s of TODOS) tocar(s);
    expect(registro.contextos).toBe(0);
    expect(registro.oscilador).toHaveLength(0);
  });

  it('só cria o AudioContext no primeiro som e o reaproveita depois', () => {
    expect(registro.contextos).toBe(0);
    tocar('clique');
    tocar('moeda');
    tocar('erro');
    expect(registro.contextos).toBe(1);
  });

  it('lê o mudo na hora de tocar: mudo no meio da sessão silencia', () => {
    tocar('clique');
    useEstado.setState({ mudo: true });
    const antes = registro.oscilador.length;
    tocar('clique');
    expect(registro.oscilador.length).toBe(antes);
  });

  it('chama resume() quando o contexto está suspenso', () => {
    registro.estado = 'suspended';
    tocar('clique');
    expect(registro.resume).toHaveBeenCalledTimes(1);
  });

  it('sem AudioContext no navegador, não lança', () => {
    vi.stubGlobal('AudioContext', undefined);
    expect(() => tocar('boom')).not.toThrow();
  });

  it('se o AudioContext lançar ao ser criado, não lança', () => {
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('sem áudio');
        }
      },
    );
    expect(() => tocar('moeda')).not.toThrow();
  });

  it('se resume() rejeitar, não lança nem deixa promessa solta', async () => {
    registro.estado = 'suspended';
    registro.resume.mockRejectedValueOnce(new Error('bloqueado'));
    expect(() => tocar('clique')).not.toThrow();
    await Promise.resolve();
  });
});

describe('sons: sintetizados, curtos e baixos', () => {
  it.each(TODOS)('%s dura menos de 400 ms (definição)', (som) => {
    expect(duracaoMs(som)).toBeGreaterThan(0);
    expect(duracaoMs(som)).toBeLessThan(400);
  });

  it.each(TODOS)('%s agenda todas as paradas a menos de 400 ms', (som) => {
    tocar(som);
    const paradas = [...registro.oscilador, ...registro.fontes].flatMap((n) => n.stop.mock.calls.map((c) => c[0] as number));
    expect(paradas.length).toBeGreaterThan(0);
    for (const t of paradas) {
      expect(t - AGORA).toBeGreaterThan(0);
      expect(t - AGORA).toBeLessThan(0.4);
    }
  });

  it.each(TODOS)('%s usa ganho de pico 0,05 e ataque de até 5 ms (sem estalo)', (som) => {
    tocar(som);
    expect(registro.ganhos.length).toBeGreaterThan(0);
    for (const g of registro.ganhos) {
      const picos = g.gain.linearRampToValueAtTime.mock.calls.map((c) => c[0] as number);
      expect(Math.max(...picos)).toBeLessThanOrEqual(GANHO);
      expect(Math.max(...picos)).toBeCloseTo(GANHO, 5);
      const [ini, tIni] = g.gain.setValueAtTime.mock.calls[0] as [number, number];
      expect(ini).toBe(0);
      const [, tPico] = g.gain.linearRampToValueAtTime.mock.calls[0] as [number, number];
      expect(tPico - tIni).toBeLessThanOrEqual(0.005 + 1e-9);
      // termina em zero antes de parar
      const ultima = g.gain.linearRampToValueAtTime.mock.calls.at(-1) as [number, number];
      expect(ultima[0]).toBe(0);
    }
  });

  it('os tons são ondas quadradas', () => {
    for (const s of TODOS) tocar(s);
    expect(registro.oscilador.length).toBeGreaterThan(0);
    for (const o of registro.oscilador) expect(o.type).toBe('square');
  });

  it('o boom usa ruído gerado em código (buffer) e nenhum arquivo de áudio', () => {
    tocar('boom');
    expect(registro.fontes).toHaveLength(1);
    expect(registro.fontes[0].start).toHaveBeenCalled();
  });

  it('ORIGINALIDADE: a moeda não é B5→E6 (988→1319 Hz) e nenhum som tem arpejo ascendente de 3+ notas', () => {
    const perto = (a: number | null | undefined, b: number) => a != null && Math.abs(a - b) < 40;
    const n = SONS.moeda.notas;
    for (let i = 0; i + 1 < n.length; i++) expect(perto(n[i].hz, 988) && perto(n[i + 1].hz, 1319)).toBe(false);
    for (const s of TODOS) {
      const hz = SONS[s].notas.map((x) => x.hz);
      let subidas = 0;
      for (let i = 0; i + 1 < hz.length; i++) if (hz[i + 1]! > hz[i]!) subidas++;
      else subidas = 0;
      expect(subidas, `arpejo ascendente em ${s}`).toBeLessThan(3);
    }
  });
});
