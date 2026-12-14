import { expect, it } from 'vitest';
import { reactionTo, windowRequests } from '../../engine/selectors';
import { applyCommand, createRun } from '../../engine/sim';
import type { Command } from '../../engine/types';
import { closingDispatch, missedPromiseForReturn } from './closingDispatch';

it('links one return to the first of two separate missed orders from the same customer', () => {
  let state = createRun({ scenarioId: 'main-street', seed: 'first-season' });
  function apply(command: Command) {
    const result = applyCommand(state, command);
    expect(result.error).toBeUndefined();
    state = result.state;
  }

  // Overbook the shop so Saoirse has one missed print each on Days 8 and 9.
  for (let day = 0; day < 9; day++) {
    const news = state.news.find(card => card.day === day && card.choice === null);
    if (news) apply({ type: 'choose', newsId: news.id, option: 0 });
    for (const request of windowRequests(state)) {
      if (request.source !== 'amends' && reactionTo(state, request).kind === 'buy') apply({ type: 'accept', requestId: request.id });
    }
    apply({ type: 'runDay' });
  }

  const returns = state.requests.filter(request => request.castId === 'saoirse' && request.source === 'amends');
  expect(returns).toHaveLength(1);
  expect(returns[0]?.day).toBe(9);
  expect(closingDispatch(state, 7).find(entry => entry.piece.jobId === 'c18-l1')?.upcomingReturn).toBe(9);
  expect(closingDispatch(state, 8).find(entry => entry.piece.jobId === 'c20-l1')).toMatchObject({ outcome: 'missed', upcomingReturn: undefined });
  expect(missedPromiseForReturn(state, 'saoirse', 9)).toEqual({ jobId: 'c18-l1', title: 'A rare oil, a long story', day: 7, refund: 900, fee: 180 });
});
