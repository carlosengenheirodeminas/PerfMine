import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Desenho novo: "BOOM!" em letras de pixel (amarelo com contorno) e
// partículas quadradas de laterita e pepita. O contorno é calculado.
const LETRAS: Record<string, string[]> = {
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  '!': ['#', '#', '#', '.', '#'],
};

const LARGURA = 28;
const ALTURA = 13;

function montar(): string[] {
  const grade = Array.from({ length: ALTURA }, () => Array<string>(LARGURA).fill('.'));
  const texto = [...'BOOM!'];
  const largura = texto.reduce((s, ch) => s + LETRAS[ch][0].length, 0) + (texto.length - 1);
  let x0 = Math.floor((LARGURA - largura) / 2);
  const y0 = 4;
  const preenchidos: [number, number][] = [];
  for (const ch of texto) {
    const letra = LETRAS[ch];
    letra.forEach((linha, dy) =>
      [...linha].forEach((c, dx) => {
        if (c === '#') preenchidos.push([x0 + dx, y0 + dy]);
      }),
    );
    x0 += letra[0].length + 1;
  }
  // contorno: vizinhos (8 direções) dos pixels de letra
  for (const [x, y] of preenchidos)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy;
        const xx = x + dx;
        if (grade[yy]?.[xx] === '.') grade[yy][xx] = 'k';
      }
  for (const [x, y] of preenchidos) grade[y][x] = 'y';
  // partículas
  const particulas: [number, number, string][] = [
    [1, 1, 'l'], [5, 0, 'y'], [11, 1, 'l'], [16, 0, 'l'], [22, 1, 'y'], [26, 2, 'l'],
    [0, 6, 'y'], [27, 7, 'y'], [2, 11, 'l'], [8, 12, 'y'], [14, 11, 'l'], [20, 12, 'l'], [25, 11, 'y'],
  ];
  for (const [x, y, c] of particulas) if (grade[y][x] === '.') grade[y][x] = c;
  return grade.map((l) => l.join(''));
}

const MAPA = montar();

export const Explosao = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
