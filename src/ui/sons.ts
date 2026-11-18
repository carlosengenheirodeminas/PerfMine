import { useEstado } from './estado';

/**
 * Sons 8-bit ORIGINAIS, sintetizados com Web Audio (nenhum arquivo de áudio).
 * Tema de mineração: pepita, sirene de mina, aviso grave, estalo e detonação.
 * Não imitam nenhuma melodia ou efeito conhecido de jogo.
 */
export type Som = 'clique' | 'moeda' | 'erro' | 'fase' | 'boom';

/** Ganho de pico de cada som (volume padrão baixo). */
export const GANHO = 0.05;
const ATAQUE_S = 0.004; // ≤ 5 ms: sem estalo no início
const SOLTURA_S = 0.012; // queda a zero no fim de cada nota: sem estalo no fim

/** Uma nota de onda quadrada. Com `ateHz`, a frequência varre linearmente de `hz` até `ateHz`. */
export interface Nota {
  hz: number;
  ateHz?: number;
  ms: number;
}

export interface DescricaoSom {
  /** Notas em sequência, numa onda quadrada só. */
  notas: readonly Nota[];
  /** Ruído branco gerado em código, filtrado passa-baixa com a frequência de corte caindo. */
  ruido?: { ms: number; corteDeHz: number; corteAteHz: number };
}

export const SONS: Record<Som, DescricaoSom> = {
  // estalo curto de um botão
  clique: { notas: [{ hz: 1100, ateHz: 400, ms: 30 }] },
  // pepita: três notinhas (quinta acima, depois terça menor abaixo): C5, G5, E5
  moeda: {
    notas: [
      { hz: 523, ms: 50 },
      { hz: 784, ms: 50 },
      { hz: 659, ms: 90 },
    ],
  },
  // aviso grave: duas notas descendentes curtas, G3 e D3
  erro: {
    notas: [
      { hz: 196, ms: 90 },
      { hz: 147, ms: 150 },
    ],
  },
  // sirene/apito de mina: sobe e desce uma vez
  fase: {
    notas: [
      { hz: 520, ateHz: 700, ms: 110 },
      { hz: 700, ateHz: 520, ms: 110 },
    ],
  },
  // detonação: ruído filtrado que "abafa" + pancada grave que cai
  boom: {
    notas: [{ hz: 110, ateHz: 35, ms: 280 }],
    ruido: { ms: 320, corteDeHz: 1800, corteAteHz: 120 },
  },
};

export function duracaoMs(som: Som): number {
  const d = SONS[som];
  const tons = d.notas.reduce((s, n) => s + n.ms, 0);
  return Math.max(tons, d.ruido?.ms ?? 0);
}

let contexto: AudioContext | null = null;
let bufferRuido: AudioBuffer | null = null;

/** Só para testes: esquece o contexto criado. */
export function reiniciarSons(): void {
  contexto = null;
  bufferRuido = null;
}

function obterContexto(): AudioContext | null {
  if (contexto) return contexto;
  const Construtor: typeof AudioContext | undefined =
    typeof AudioContext !== 'undefined'
      ? AudioContext
      : (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Construtor) return null;
  contexto = new Construtor();
  return contexto;
}

/** Envelope: 0 → pico em ≤ 5 ms, sustenta, volta a 0 no fim. */
function envelope(g: AudioParam, ini: number, fim: number): void {
  g.setValueAtTime(0, ini);
  g.linearRampToValueAtTime(GANHO, ini + ATAQUE_S);
  g.setValueAtTime(GANHO, fim - SOLTURA_S);
  g.linearRampToValueAtTime(0, fim);
}

function agendarTons(ctx: AudioContext, notas: readonly Nota[], t0: number): void {
  const osc = ctx.createOscillator();
  osc.type = 'square';
  const ganho = ctx.createGain();
  ganho.gain.setValueAtTime(0, t0);
  osc.connect(ganho);
  ganho.connect(ctx.destination);
  let t = t0;
  for (const n of notas) {
    const fim = t + n.ms / 1000;
    osc.frequency.setValueAtTime(n.hz, t);
    if (n.ateHz !== undefined) osc.frequency.linearRampToValueAtTime(n.ateHz, fim);
    envelope(ganho.gain, t, fim);
    t = fim;
  }
  osc.start(t0);
  osc.stop(t + 0.002);
}

function agendarRuido(ctx: AudioContext, r: NonNullable<DescricaoSom['ruido']>, t0: number): void {
  if (!bufferRuido) {
    const n = Math.max(1, Math.ceil(ctx.sampleRate * 0.35));
    bufferRuido = ctx.createBuffer(1, n, ctx.sampleRate);
    const dados = bufferRuido.getChannelData(0);
    for (let i = 0; i < n; i++) dados[i] = Math.random() * 2 - 1;
  }
  const fonte = ctx.createBufferSource();
  fonte.buffer = bufferRuido;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  const fim = t0 + r.ms / 1000;
  filtro.frequency.setValueAtTime(r.corteDeHz, t0);
  filtro.frequency.exponentialRampToValueAtTime(r.corteAteHz, fim);
  const ganho = ctx.createGain();
  envelope(ganho.gain, t0, fim);
  fonte.connect(filtro);
  filtro.connect(ganho);
  ganho.connect(ctx.destination);
  fonte.start(t0);
  fonte.stop(fim + 0.002);
}

/**
 * Toca um som. Com o som desligado (`mudo`) não cria nem toca nada. O AudioContext nasce no primeiro
 * som tocado e é reaproveitado. Qualquer falha de áudio é engolida: som nunca quebra a tela.
 */
export function tocar(som: Som): void {
  if (useEstado.getState().mudo) return;
  try {
    const ctx = obterContexto();
    if (!ctx) return;
    if (ctx.state === 'suspended') Promise.resolve(ctx.resume()).catch(() => undefined);
    const t0 = ctx.currentTime;
    const d = SONS[som];
    agendarTons(ctx, d.notas, t0);
    if (d.ruido) agendarRuido(ctx, d.ruido, t0);
  } catch {
    // sem áudio disponível: silêncio
  }
}
