import { arredondarExcel } from './arredondar';

export type StatusFuro = 'nao_medido' | 'nao_perfurado' | 'fechado' | 'raso' | 'profundo' | 'ok';

export interface ResultadoConferencia {
  status: StatusFuro;
  desvioPerf: number | null;
  desvioDesmonte: number | null;
  desvioDesmontePerf: number | null;
}

export type ResumoConferencia = Record<StatusFuro, number> & { percentualOk: number };

export const ROTULO_STATUS: Record<StatusFuro, string> = {
  nao_medido: 'Não medido',
  nao_perfurado: 'Não perfurado',
  fechado: 'Fechado/assoreado',
  raso: 'Raso',
  profundo: 'Profundo',
  ok: 'OK',
};

export function conferirFuro(
  objetiva: number,
  perf: number | null | undefined,
  desmonte: number | null | undefined,
  tolerancia: number,
): ResultadoConferencia {
  const p = perf ?? null;
  const d = desmonte ?? null;

  // Objetiva inválida (inclinação inválida): os desvios contra ela não existem.
  const objetivaValida = Number.isFinite(objetiva);
  const desvioPerf = objetivaValida && p !== null ? arredondarExcel(p - objetiva, 2) : null;
  const desvioDesmonte = objetivaValida && d !== null ? arredondarExcel(d - objetiva, 2) : null;
  const desvioDesmontePerf = p !== null && d !== null ? arredondarExcel(d - p, 2) : null;

  const resultado = (status: StatusFuro): ResultadoConferencia => ({
    status,
    desvioPerf,
    desvioDesmonte,
    desvioDesmontePerf,
  });

  if (p === null && d === null) return resultado('nao_medido');
  if (p === 0 || (p === null && d === 0)) return resultado('nao_perfurado');
  if (desvioDesmontePerf !== null && desvioDesmontePerf < -tolerancia) return resultado('fechado');

  // Sem objetiva válida não dá para dizer raso, profundo ou OK: o furo fica fora do % OK.
  if (!objetivaValida) return { status: 'nao_medido', desvioPerf: null, desvioDesmonte: null, desvioDesmontePerf: null };

  // Referência: desmonte, se preenchido; senão a perfuração. Um dos dois existe aqui.
  const referencia = (desvioDesmonte ?? desvioPerf) as number;
  if (referencia < -tolerancia) return resultado('raso');
  if (referencia > tolerancia) return resultado('profundo');
  return resultado('ok');
}

export function resumirConferencia(resultados: ResultadoConferencia[]): ResumoConferencia {
  const resumo: ResumoConferencia = {
    nao_medido: 0,
    nao_perfurado: 0,
    fechado: 0,
    raso: 0,
    profundo: 0,
    ok: 0,
    percentualOk: 0,
  };
  for (const r of resultados) resumo[r.status] += 1;
  const medidos = resultados.length - resumo.nao_medido;
  resumo.percentualOk = medidos > 0 ? (resumo.ok / medidos) * 100 : 0;
  return resumo;
}
