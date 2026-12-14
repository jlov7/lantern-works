import { RULES } from '../../engine/rules';
import { forecast, type Forecast } from '../../engine/selectors';
import { applyCommand, paceOn } from '../../engine/sim';
import type { CompanyState, Request } from '../../engine/types';
import { capacityCost } from './capacityCosts';
import type { OrdinaryDraft } from './ordinaryComposition';

const moves = [
  { id: 'overtime', command: { type: 'overtime' } },
  { id: 'temp', command: { type: 'temp' } },
  { id: 'push', command: { type: 'pace', pace: 'push' } },
] as const;

export type RescueMove = (typeof moves)[number] & {
  cost: ReturnType<typeof capacityCost>;
  onTime: string[];
  forecast: Forecast;
  redoRisk?: Forecast;
};
export type RescuePlan = { before: Forecast; moves: RescueMove[] };

export function affectedPromises(plan: Forecast): string[] {
  return [...new Set([...plan.atRisk, ...plan.existingAfterSeason])];
}

/** A comparison uses the same visible order and draft on both sides, without advancing the actual day. */
export function* promiseRescueSteps(state: CompanyState, before: Forecast, proposal?: { request: Request; counter: boolean; draft?: OrdinaryDraft }): Generator<void, RescuePlan | null> {
  const affected = affectedPromises(before);
  if (state.finished || state.day === 0 || !affected.length) return null;
  const choices: RescueMove[] = [];
  for (const move of moves) {
    if (move.id === 'push' && paceOn(state, state.day) === 'push') continue;
    yield;
    const change = applyCommand(state, move.command);
    if (change.error) continue;
    if (proposal) {
      const { request, counter, draft } = proposal;
      // An invalid acceptance returns an empty forecast. Check the command before treating that as a rescue.
      const accepted = applyCommand(change.state, { type: 'accept', requestId: request.id, ...(counter ? { counter: true as const } : {}), ...draft });
      if (accepted.error) continue;
    }
    const options = proposal ? { counter: proposal.counter, ...proposal.draft } : {};
    const after = forecast(change.state, proposal?.request.id, options);
    const remaining = affectedPromises(after);
    const onTime = affected.filter(id => !remaining.includes(id));
    // Stress the proposed order without reading the season's actual rework flags.
    let redoRisk: Forecast | undefined;
    if (proposal && onTime.length) {
      yield;
      const redone = forecast(change.state, proposal.request.id, { ...options, redo: true });
      redoRisk = {
        atRisk: redone.atRisk.filter(id => !after.atRisk.includes(id)),
        existingAfterSeason: redone.existingAfterSeason.filter(id => !after.existingAfterSeason.includes(id)),
        newAtRisk: redone.newAtRisk.filter(id => !after.newAtRisk.includes(id)),
        newAfterSeason: redone.newAfterSeason.filter(id => !after.newAfterSeason.includes(id)),
      };
    }
    choices.push({
      ...move, forecast: after, onTime, redoRisk,
      cost: move.id === 'push' ? { now: 0, opening: 0, total: 0 } : capacityCost(state, move.id),
    });
  }
  return { before, moves: choices };
}

export const RESCUE_LABELS = { overtime: 'Overtime', temp: 'A temp', push: 'Push today' } as const;
export const RESCUE_CAUTION = {
  overtime: `Tomorrow’s work is ${RULES.staff.tiredPercent - 100}% slower and overtime is unavailable.`,
  temp: `${RULES.staff.temp.name}’s work is redone ${RULES.staff.temp.reworkPercent / 100} times as often.`,
  push: `Redos are ${RULES.pace.push.reworkPercent / 100} times as likely today.`,
};
