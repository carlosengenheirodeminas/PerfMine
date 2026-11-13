import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Do protótipo (estrela de pepita da fase concluída).
const MAPA = [
  '....k....',
  '...kyk...',
  'kkkkyykkk',
  'kyyyyyyyk',
  '.kyyyyyk.',
  '..kyyyk..',
  '.kyykyyk.',
  'kyk...kyk',
  'kk.....kk',
];

export const Estrela = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
