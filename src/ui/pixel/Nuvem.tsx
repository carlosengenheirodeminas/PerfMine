import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Do protótipo.
const MAPA = [
  '....kkkk..........',
  '...kwwwwk.kkk.....',
  '..kwwwwwwkwwwk....',
  '.kwwwwwwwwwwwwkk..',
  'kwwwwwwwwwwwwwwwk.',
  'kbwwwwwwwwwwwwwbbk',
  '.kbbbbbbbbbbbbbbk.',
  '..kkkkkkkkkkkkkk..',
];

export const Nuvem = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
