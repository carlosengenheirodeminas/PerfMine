// Arredondamento compatível com o Excel: meio para longe do zero, sobre o valor decimal corrigido.
export function arredondarExcel(valor: number, casas: number): number {
  const fator = 10 ** casas;
  const abs = Number(Math.abs(valor).toPrecision(15));
  const escalado = Number((abs * fator).toPrecision(15));
  const arredondado = Math.round(escalado) / fator;
  if (arredondado === 0) return 0;
  return valor < 0 ? -arredondado : arredondado;
}
