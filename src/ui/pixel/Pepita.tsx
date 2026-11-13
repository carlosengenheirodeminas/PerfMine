import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Do protótipo.
const MAPA = [
  '..kkkk..',
  '.kyywyk.',
  'kyywyyyk',
  'kyyyyyck',
  'kyyyycck',
  '.kccckk.',
  '..kkk...',
];

export const Pepita = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
