import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Desenho novo: três bancos da cava em degraus, descendo para a direita.
const MAPA = [
  '................',
  '................',
  '................',
  'kkkkk...........',
  'klllk...........',
  'krrrk...........',
  'krcrk...........',
  'kcrrkkkkk.......',
  'krrrklllk.......',
  'krcrkrrrk.......',
  'krrrkrcrk.......',
  'kcrrkrrrkkkkkkkk',
  'krrrkrrrkllllllk',
  'krcrkrrrkrrrrrrk',
  'krrrkrcrkrrcrrrk',
  'kkkkkkkkkkkkkkkk',
];

export const BancoDegraus = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
