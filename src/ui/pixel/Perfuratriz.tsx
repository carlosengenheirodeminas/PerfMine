import { Sprite } from './Sprite';
import type { SpriteProps } from './Sprite';

// Do protótipo.
const MAPA = [
  '..kk............',
  '..ky............',
  '..ky............',
  '..ky............',
  '..kykkkkkkk.....',
  '..kyllllwwk.....',
  '..kylllwwbk.....',
  'kkkkkllllllkkk..',
  'klllllllllllllk.',
  'kllllllkkkklllk.',
  'kkkkkkkkkkkkkkkk',
  'krcrcrcrcrcrcrck',
  '.kkkkkkkkkkkkkk.',
  '..kk............',
];

export const Perfuratriz = (p: SpriteProps) => <Sprite mapa={MAPA} {...p} />;
