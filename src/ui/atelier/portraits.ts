import clem from './assets/clem.webp';
import hugo from './assets/hugo.webp';
import ivo from './assets/ivo.webp';
import mara from './assets/mara.webp';
import yara from './assets/yara.webp';
import street from './assets/customers-street.webp';
import market from './assets/customers-market.webp';
import shops from './assets/customers-shops.webp';
import craft from './assets/customers-craft.webp';
import square from './assets/customers-square.webp';
import lane from './assets/customers-lane.webp';

type Portrait = { src: string; cell?: number };

// Each sheet has two rows of three. Keep this order independent of the engine's cast order.
function sheet(src: string, names: [string, string, string, string, string, string]) {
  return names.map((id, cell) => [id, { src, cell }] as const);
}

export const portraits = new Map<string, Portrait>([
  ['clem', { src: clem }],
  ['hugo', { src: hugo }],
  ['ivo', { src: ivo }],
  ['mara', { src: mara }],
  ['yara', { src: yara }],
  ...sheet(street, ['priya', 'mina', 'bea', 'rosa', 'zainab', 'oscar']),
  ...sheet(market, ['ines', 'kofi', 'eli', 'odile', 'sam', 'ravi']),
  ...sheet(shops, ['nell', 'wren', 'juno', 'theo', 'lu', 'ash']),
  ...sheet(craft, ['dev', 'florence', 'idris', 'pip', 'yusuf', 'tilly']),
  ...sheet(square, ['gus', 'amara', 'bo', 'finn', 'lorna', 'agnes']),
  ...sheet(lane, ['tobias', 'saoirse', 'malik', 'rory', 'hana', 'ollie']),
]);
