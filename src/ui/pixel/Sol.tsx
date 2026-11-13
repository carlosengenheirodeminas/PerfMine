import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Sol original, 16 x 16 (botão do tema escuro).
const MAPA = [
  '................',
  '.......kk.......',
  '.......kk.......',
  '...k........k...',
  '.......kk.......',
  '.....kkyykk.....',
  '.....kyyyyk.....',
  '.kk.kyyyyyyk.kk.',
  '.kk.kyyyyyyk.kk.',
  '.....kyyyyk.....',
  '.....kkyykk.....',
  '.......kk.......',
  '...k........k...',
  '.......kk.......',
  '.......kk.......',
  '................',
];

export const Sol = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
