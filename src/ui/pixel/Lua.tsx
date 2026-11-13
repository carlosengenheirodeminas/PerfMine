import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Lua crescente original, 16 x 16 (botão do tema claro).
const MAPA = [
  '................',
  '.....kk.........',
  '....kk..........',
  '...kyk..........',
  '..kyyk..........',
  '.kyyk...........',
  '.kyyyk..........',
  '.kyyyk..........',
  '.kyyyk..........',
  '.kyyyyk.........',
  '.kyyyyyk........',
  '..kyyyyykkk.kk..',
  '...kyyyyyyykk...',
  '....kyyyyyyk....',
  '.....kkkkkk.....',
  '................',
];

export const Lua = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
