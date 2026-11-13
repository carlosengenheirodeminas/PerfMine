import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Desenho novo: bloco de solo com crista de laterita sobre estratos de rocha.
const MAPA = [
  'kkkkkkkkkkkkkkkk',
  'kllllllllllllllk',
  'kllyllllllllllyk',
  'kkkkkkkkkkkkkkkk',
  'krrrrrrrrrrrrrrk',
  'krrcrrrrrrrcrrrk',
  'krrrrrrrrrrrrrrk',
  'kcccccccccccccck',
  'krrrrrrrrrrrrrrk',
  'krrrrrcrrrrrrrrk',
  'krrrrrrrrrrrcrrk',
  'kcccccccccccccck',
  'krrrrrrrrrrrrrrk',
  'krcrrrrrrrrrrrrk',
  'krrrrrrrrrrrrrrk',
  'kkkkkkkkkkkkkkkk',
];

export const BlocoRocha = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
