import { RULES } from '../../engine/rules';
import { replay } from '../../engine/sim';
import { SPARE_CHAIR_VISIT, spareChairScene } from '../../engine/spareChair';
import type { Command, CompanyState } from '../../engine/types';
import type { SavedRun } from '../schema';

function decisionAt(commands: readonly Command[]): number {
  return commands.findIndex(command => (command.type === 'accept' || command.type === 'decline') && command.requestId === SPARE_CHAIR_VISIT);
}

/** The actual commitment can follow staffing and other moves made that morning. */
export function beforeFoyerChoice(state: CompanyState): CompanyState | null {
  const index = decisionAt(state.commands);
  if (state.config.opening !== 'spare-chair' || index < 0) return null;
  const fork = replay(state.config, state.commands.slice(0, index), state.rulesVersion);
  return !fork.errors.length && spareChairScene(fork.state)?.visit?.status === 'waiting' ? fork.state : null;
}

export function foyerReceipt(state: CompanyState) {
  const dayEnd = 2 * RULES.minutesPerDay;
  const scene = spareChairScene(state, dayEnd);
  if (!scene || state.minute < dayEnd || !scene.visit || scene.visit.status === 'waiting') return null;
  const ids = new Set(scene.prints.map(print => print.id));
  const journal = state.journal.filter(entry => ids.has(entry.ref) && entry.minute <= dayEnd);
  return {
    edition: scene.edition,
    hung: scene.prints.filter(print => print.status === 'delivered').length,
    promised: scene.prints.length,
    earned: journal.reduce((total, entry) => total + entry.revenue, 0),
    refunded: -journal.filter(entry => entry.kind === 'refund').reduce((total, entry) => total + entry.cash, 0),
    fee: -journal.filter(entry => entry.kind === 'fee').reduce((total, entry) => total + entry.cash, 0),
  };
}

export function originalFoyerReceipt(current: CompanyState, original: SavedRun | undefined) {
  if (!original || original.rules !== current.rulesVersion || JSON.stringify(original.config) !== JSON.stringify(current.config)) return null;
  const boundary = decisionAt(current.commands);
  if (boundary < 0 || decisionAt(original.commands) !== boundary ||
      JSON.stringify(current.commands.slice(0, boundary)) !== JSON.stringify(original.commands.slice(0, boundary))) return null;
  // A parent may have gone on to play a full season. Compare both visits at the same closing bell.
  const secondClose = original.commands.reduce<number[]>((ends, command, index) => {
    if (command.type === 'runDay' || command.type === 'answer') ends.push(index);
    return ends;
  }, []);
  for (const end of secondClose) {
    if (end <= boundary) continue;
    const played = replay(original.config, original.commands.slice(0, end + 1), original.rules);
    if (played.errors.length) return null;
    if (played.state.day >= 2) return foyerReceipt(played.state);
  }
  return null;
}
