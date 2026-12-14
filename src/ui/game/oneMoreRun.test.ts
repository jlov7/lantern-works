import { describe, expect, it } from 'vitest';
import { openRehearsal, rehearse, secondChances } from './oneMoreRun';

describe('One more run', () => {
  it('uses the promised artwork, price and capacity bills from the same morning', () => {
    const run = openRehearsal();
    expect(run.jobs.map(p => [p.castId, p.brief.headline, p.due])).toEqual([
      ['clem', 'Anniversary photograph', 2400], ['zainab', 'Roses for the weekend', 1920], ['rosa', 'Saturday cinnamon', 1920],
    ]);
    expect([run.price, run.temp, run.overtime]).toEqual([340, 350, 360]);
  });

  it('reverses the useful choice when a different print needs another run', () => {
    const run = openRehearsal();
    const before = structuredClone(run);
    const [photo, flowers, all] = secondChances;
    const take = rehearse(run, photo, 'take');
    expect(take.kept).toBe(false);
    expect(take.prints[0]).toMatchObject({ maker: 'Ada', close: 2280, margin: -33 });
    expect(take.prints.map(p => p.status)).toEqual(['missed', 'delivered', 'delivered']);
    expect(rehearse(run, photo, 'pass').prints.map(p => p.status)).toEqual(['delivered', 'delivered', 'passed']);
    expect(rehearse(run, flowers, 'pass').prints.map(p => p.status)).toEqual(['delivered', 'missed', 'passed']);
    expect(rehearse(run, flowers, 'take').prints.map(p => p.delivered)).toEqual([2131, 1708, 1636]);
    expect(rehearse(run, flowers, 'pass').prints[1]).toMatchObject({ maker: 'Noor', start: 1636 });
    expect(rehearse(run, flowers, 'take').prints[1]).toMatchObject({ maker: 'Ada', start: 1588 });
    expect(rehearse(run, flowers, 'pass').prints[1]?.margin).toBe(-16);
    expect(rehearse(run, flowers, 'take').prints[1]?.margin).toBe(92);
    expect(() => rehearse(run, all, 'pass')).toThrow(/another rehearsal/);
    expect(run).toEqual(before);
    for (const job of run.day.jobs) if (job.stage !== 'rework') job.reworkFlag = !job.reworkFlag;
    expect(rehearse(run, photo, 'take')).toEqual(take);
  });

  it('tests all three reprints together and counts the cost of help once', () => {
    const run = openRehearsal();
    const turn = secondChances[2];
    const results = turn.plans.map(plan => rehearse(run, turn, plan));
    expect(results.map(r => [r.kept, r.cash, r.day])).toEqual([[false, 4110, 4], [false, 3750, 4], [true, 5200, 4]]);
    expect(results.map(r => r.prints[0]?.margin)).toEqual([null, -82, 2]);
    expect(results.every(r => r.prints.every(p => p.retry))).toBe(true);
    expect(results[2]!.prints.map(p => p.delivered)).toEqual([2278, 1763, 1696]);
  });
});
