import { practicePressChoice, projectBlocked, projectFor, projectQuote } from '../engine/projects';
import { scenarioById } from '../engine/rules';
import { forecast } from '../engine/selectors';
import { applyCommand, createRun } from '../engine/sim';
import type { Command, CompanyState } from '../engine/types';
import { supportsRulesVersion } from '../engine/versions';
import type { BranchCommission, SavedRun } from './schema';
import type { ResumeHistory } from './useRun';
import { factsForState, type SaveFacts } from './screens/saves';

export type ReplayInput = Pick<SavedRun, 'rules' | 'config' | 'commands'>;
export interface RebuiltRun { state: CompanyState; history: ResumeHistory }
export interface PromiseDecision { day: number; castId: string; action: 'accept' | 'reserve'; requestId: string }
type CommissionId = BranchCommission['projectId'];
export type CommissionDecision = { projectId: CommissionId; state: CompanyState; blocked?: never } | { projectId: CommissionId; state?: never; blocked: string };
export type ReplayRequest = { kind: 'resume' | 'facts'; run: ReplayInput } | { kind: 'promise'; run: ReplayInput; jobId: string } | { kind: 'commission'; run: ReplayInput; bookingId: CommissionId };
export type ReplayValue = RebuiltRun | SaveFacts | PromiseDecision | CommissionDecision | null;
export type ReplayResponse = { ok: true; value: ReplayValue } | { ok: false };

/** Rules and the entire tape identify a reconstruction, including same-length replacements. */
export function replayFingerprint(run: ReplayInput): string {
  return JSON.stringify([run.rules, run.config, run.commands]);
}

/** Each yield is a cancellation point for the main-thread fallback. Workers drain this without yielding. */
export function* reconstruct(run: ReplayInput, inspect?: (before: CompanyState, command: Command, after: CompanyState) => void): Generator<void, RebuiltRun | null> {
  if (!supportsRulesVersion(run.rules) || !scenarioById(run.config.scenarioId)) return null;
  let state: CompanyState;
  try { state = createRun(run.config, run.rules); } catch { return null; }
  let beforeDay: CompanyState | null = null;
  for (const command of run.commands) {
    const result = applyCommand(state, command);
    if (result.error) return null;
    if (command.type === 'runDay') beforeDay = state;
    inspect?.(state, command, result.state);
    state = result.state;
    yield;
  }
  return { state, history: { commandCount: run.commands.length, commandFingerprint: JSON.stringify(run.commands), beforeDay } };
}

/** Recover the latest decision that moved an existing promise into the forecast's at-risk list. */
export function* tracePromise(run: ReplayInput, jobId: string): Generator<void, PromiseDecision | null> {
  let decision: PromiseDecision | null = null;
  const rebuilt = yield* reconstruct(run, (before, command, after) => {
    if (command.type !== 'accept' && command.type !== 'reserve') return;
    const job = before.jobs.find(job => job.id === jobId);
    if (!job || (job.status !== 'active' && job.status !== 'scheduled')) return;
    const next = forecast(after);
    if (!next.atRisk.includes(jobId) && !next.existingAfterSeason.includes(jobId)) return;
    const previous = forecast(before);
    if (previous.atRisk.includes(jobId) || previous.existingAfterSeason.includes(jobId)) return;
    const request = before.requests.find(request => request.id === command.requestId);
    if (request) decision = { day: before.day, castId: request.castId, action: command.type, requestId: request.id };
  });
  if (rebuilt?.state.events.some(e => e.jobId === jobId && (e.type === 'missed' || e.type === 'refunded_horizon'))) return decision;
  return null;
}

/** Reopen a playable alternate quote from the actual history before its original booking. */
export function* traceCommission(run: ReplayInput, bookingId: CommissionId): Generator<void, CommissionDecision | null> {
  const index = run.commands.findIndex(command => command.type === 'acceptProject' && command.projectId === bookingId);
  const booking = run.commands[index];
  if (booking?.type !== 'acceptProject') return null;
  const projectId = bookingId === 'clem-ten' ? 'mara-regular' : bookingId === 'mara-regular' ? 'clem-ten' : 'lantern-night';
  const gathering = bookingId === 'lantern-night';
  const otherGathering = booking.approach === 'courtyard' ? 'trail' : 'courtyard';
  let ready: CompanyState | undefined;
  let blocked = 'There was no available quote before the original booking.';
  const rebuilt = yield* reconstruct({ ...run, commands: run.commands.slice(0, index + 1) }, (before, command) => {
    if (gathering ? command !== booking : !practicePressChoice(before)) return;
    const approaches = gathering ? [otherGathering] as const : projectFor(before, projectId).approaches;
    if (approaches.some(approach => projectQuote(before, projectId, approach))) ready = before;
    if (command === booking) blocked = projectBlocked(before, projectId, approaches[0]!) ?? blocked;
  });
  if (!rebuilt) return null;
  return ready ? { projectId, state: ready } : { projectId, blocked };
}

export function* replaySteps(request: ReplayRequest): Generator<void, ReplayValue> {
  if (request.kind === 'promise') return yield* tracePromise(request.run, request.jobId);
  if (request.kind === 'commission') return yield* traceCommission(request.run, request.bookingId);
  const rebuilt = yield* reconstruct(request.run);
  return rebuilt && request.kind === 'facts' ? factsForState(rebuilt.state) : rebuilt;
}
