import { expect, test } from 'vitest';
import { CAST, SPECIAL_CAST } from '../../engine/rules';
import { portraits } from './portraits';

test('each individual visitor has their own place in the painted cast', () => {
  const visitors = [...CAST, ...SPECIAL_CAST].filter(c => c.id !== 'committee' && c.id !== 'association');
  const places = visitors.map(({ id }) => {
    const portrait = portraits.get(id);
    expect(portrait, id).toBeDefined();
    return `${portrait!.src}#${portrait!.cell ?? 'single'}`;
  });
  expect(new Set(places).size).toBe(visitors.length);
});
