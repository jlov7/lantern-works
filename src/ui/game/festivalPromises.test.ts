import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../engine/sim';
import type { Command } from '../../engine/types';
import type { SavedRun } from '../schema';
import { isFestivalCaseSave } from './festivalCaseRoute';
import { capacityCost } from './capacityCosts';
import { FESTIVAL_CASE, festivalCaseSave, festivalCustomers, festivalMorning, festivalResult, festivalSavedReceipt } from './festivalPromises';

const [saoirse, lorna] = festivalCustomers;
const take = (requestId: string): Command => ({ type: 'accept', requestId });
const close: Command = { type: 'runDay' };
const morning = festivalMorning();
function play(moves: Command[]) {
  return moves.reduce((state, cmd) => {
    const result = applyCommand(state, cmd);
    expect(result.error).toBeUndefined();
    return result.state;
  }, morning);
}
function save(commands: Command[]): SavedRun {
  return { v: 1, id: 'case', savedAt: '', label: FESTIVAL_CASE, rules: morning.rulesVersion, config: morning.config, commands: [...morning.commands, ...commands] };
}

describe('two Festival Week promises', () => {
  it('recovers only the exact Day 7 case and legal player steps', () => {
    expect(morning.commands).toHaveLength(88);
    expect(isFestivalCaseSave(save([take(lorna)]))).toBe(true);
    expect(isFestivalCaseSave({ ...save([]), label: 'Ordinary studio' })).toBe(false);
    expect(isFestivalCaseSave({ ...save([]), rules: 'lantern-7.2.0' })).toBe(false);
    expect(isFestivalCaseSave({ ...save([]), config: { ...morning.config, seed: '8001' } })).toBe(false);
    expect(capacityCost(morning, 'overtime').total).toBe(480);
    expect(festivalCaseSave(save([take(lorna)]))).toEqual(play([take(lorna)]));
    expect(festivalCaseSave(save([{ type: 'decline', requestId: saoirse }]))).toBeNull();
    expect(festivalCaseSave(save([take(saoirse), take(saoirse)]))).toBeNull();
    expect(festivalCaseSave(save([close]))).toBeNull();
    expect(festivalCaseSave({ ...save([]), commands: morning.commands.slice(1) })).toBeNull();
    expect(festivalResult(play([take(saoirse), take(lorna), close]))).toBeNull();
  });
  it.each([[saoirse, lorna, 1251], [lorna, saoirse, 2331]] as const)('resolves the real queue when %s goes first', (first, second, cash) => {
    const moves = [take(first), take(second), close, close, close];
    const state = play(moves);
    expect(festivalCaseSave(save(moves))).toEqual(state);
    const result = festivalResult(state)!;
    expect(result.cash).toBe(cash);
    const kept = result.jobs.find(j => j.customer.id === first)!;
    const missed = result.jobs.find(j => j.customer.id === second)!;
    expect(kept.piece).toMatchObject({ jobId: 'c21-l1', deliveredAt: 3924, day: 8 });
    expect(kept.earned).toBe(first === lorna ? 900 : 0);
    expect(missed.job).toMatchObject({ id: 'c22-l1', status: 'missed', dueAt: 4320 });
    expect(missed.piece).toBeUndefined();
    expect([missed.refund, missed.fee]).toEqual(second === lorna ? [900, 180] : [0, 0]);
    expect(result.others.map(j => j.castId)).toEqual(['zainab', 'rory']);
  });
  it('keeps the original deadline receipt when its native season continues in the studio', () => {
    const moves = [take(saoirse), take(lorna), close, close, close];
    const expected = festivalResult(play(moves));
    const extended = [...moves, close];
    expect(play(extended).day).toBe(10);
    expect(festivalCaseSave(save(extended))).toBeNull();
    expect(festivalSavedReceipt(save(extended))).toEqual(expected);
    expect(festivalSavedReceipt(save([take(saoirse), take(lorna), close, close]))).toBeNull();
    expect(festivalSavedReceipt(save([{ type: 'temp' }, ...extended]))).toBeNull();
  });
  it('uses real overtime and permits turning down the second booking', () => {
    const paid = festivalResult(play([take(lorna), { type: 'overtime' }, take(saoirse), close, close, close]))!;
    expect(paid.cash).toBe(2259);
    expect(paid.others.map(j => j.castId)).toEqual(['rory']);
    expect(paid.jobs.map(j => j.piece?.deliveredAt)).toEqual([4170, 3855]);
    const passed = festivalResult(play([take(saoirse), { type: 'decline', requestId: lorna }, close, close, close]))!;
    expect(passed.jobs.find(j => j.customer.id === lorna)).toMatchObject({ job: undefined, piece: undefined, earned: 0, refund: 0, fee: 0 });
  });
});
