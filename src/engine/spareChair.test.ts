import { describe, expect, it } from 'vitest';
import { applyCommand, createRun, replay } from './sim';
import { RULES } from './rules';
import { SPARE_CHAIR_CONFIG as config, SPARE_CHAIR_OFFERS as offers, SPARE_CHAIR_POSTER as poster, SPARE_CHAIR_VISIT as visit, spareChairScene } from './spareChair';
import type { Command } from './types';
import { FIRST_ORDER_RULES_VERSION } from './versions';

const close = { type: 'runDay' } as const;
const accept = { type: 'accept', requestId: poster } as const;
function play(...commands: Command[]) {
  const result = replay(config, commands);
  expect(result.errors).toEqual([]);
  return result.state;
}

describe('The spare chair', () => {
  it('admits only the dedicated seed and rules, and keeps old Main Street tapes intact', () => {
    expect(() => createRun(config, FIRST_ORDER_RULES_VERSION)).toThrow(/dedicated/);
    expect(() => createRun({ ...config, seed: 'another-seed' })).toThrow(/dedicated/);
    const normal = { scenarioId: 'main-street', seed: config.seed };
    const old = replay(normal, [close, close], FIRST_ORDER_RULES_VERSION).state;
    expect(replay(normal, [close, close]).state).toEqual({ ...old, rulesVersion: RULES.version });
    expect(spareChairScene(old)).toBeNull();
    expect(applyCommand(old, { type: 'accept', requestId: old.requests.at(-1)!.id, edition: 'doors' }).error).toMatch(/Only Bea/);
    expect(applyCommand(createRun(config), { ...accept, edition: 'doors' }).error).toMatch(/Only Bea/);
  });

  it('offers Mina one job and earns Bea only by delivering that job by close', () => {
    expect(createRun(config).requests).toEqual([expect.objectContaining({ id: poster, castId: 'mina', offer: offers.poster })]);
    const accepted = play(accept);
    expect(spareChairScene(accepted)).toMatchObject({ poster: { status: 'active', deliveredAt: null }, visit: null });
    expect(spareChairScene(play({ type: 'decline', requestId: poster }, close))?.visit).toBeNull();
    expect(spareChairScene(play(close))?.visit).toBeNull();
    const late = play({ type: 'pace', pace: 'careful' }, accept, close);
    expect(spareChairScene(late)).toMatchObject({ poster: { status: 'missed' }, visit: null });
    const morning = play(accept, close);
    expect(spareChairScene(morning)).toMatchObject({ poster: { id: 'c1-l1', status: 'delivered', deliveredAt: 333 }, visit: { id: visit, castId: 'bea', status: 'waiting', offer: offers.table } });
    expect(spareChairScene(morning, 332)).toMatchObject({ poster: { status: 'active', deliveredAt: null }, visit: null });
    expect(spareChairScene(morning, 333)?.visit).toBeNull();
  });

  it.each(['table', 'doors'] as const)('books and fulfils the disclosed %s terms with ordinary studio capacity', edition => {
    const booking: Command = { type: 'accept', requestId: visit, ...(edition === 'doors' ? { edition } : {}) };
    const booked = play(accept, close, booking);
    expect(booked.contracts.at(-1)).toMatchObject({ offer: offers[edition], price: offers[edition].price });
    const scene = spareChairScene(booked)!;
    expect(scene.edition).toBe(edition);
    expect(scene.visit?.offer).toEqual(offers[edition]);
    expect(scene.prints).toHaveLength(offers[edition].launches);
    expect(scene.prints.every(j => j.status === 'active' && j.dueAt === 2 * RULES.minutesPerDay)).toBe(true);
    expect(applyCommand(booked, booking).error).toMatch(/already/);
    const closed = play(accept, close, booking, close);
    expect(spareChairScene(closed)?.prints.every(j => j.status === 'delivered')).toBe(true);
    expect(closed.revenue).toBe(offers.poster.price + offers[edition].price);
    expect(closed.unearned).toBe(0);
    expect(closed.requests.some(r => r.day === 2 && r.status === 'waiting')).toBe(true);
    if (edition === 'doors') {
      expect(spareChairScene(closed, 768)?.prints.map(p => [p.id, p.deliveredAt])).toEqual([['c2-l1', null], ['c2-l2', 768]]);
      expect(spareChairScene(closed)?.prints.map(p => p.deliveredAt)).toEqual([813, 768]);
    }
  });

  it('keeps a missed door empty and refunds exactly its share, while passing books nothing', () => {
    const late = play(accept, close, { type: 'accept', requestId: visit, edition: 'doors', maker: 'h1' }, close);
    const prints = spareChairScene(late)!.prints;
    expect(prints.map(j => j.status)).toEqual(['delivered', 'missed']);
    expect(late.journal.filter(e => e.ref === prints[1]!.id).map(e => [e.kind, e.cash])).toEqual([['refund', -450], ['fee', -90]]);
    expect(spareChairScene(late, 959)?.prints[1]?.status).toBe('active');
    const declined = play(accept, close, { type: 'decline', requestId: visit }, close);
    expect(spareChairScene(declined)).toMatchObject({ visit: { status: 'declined' }, edition: null, prints: [] });
    expect(declined.revenue).toBe(offers.poster.price);
  });
});
