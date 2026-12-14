import { replaySteps, type CommissionDecision, type PromiseDecision, type ReplayInput, type ReplayRequest, type ReplayResponse, type ReplayValue, type RebuiltRun } from './resumeReplay';
import type { SaveFacts } from './screens/saves';

export { replayFingerprint } from './resumeReplay';
export type { ReplayInput, ReplayRequest, ReplayResponse, RebuiltRun } from './resumeReplay';
export interface ReplayTask<T> { promise: Promise<T | null>; cancel: () => void }

const TIMEOUT_MS = 30_000;

function replayTask<T extends NonNullable<ReplayValue>>(input: ReplayRequest): ReplayTask<T> {
  const request = structuredClone(input);
  let cancel = () => {};
  const promise = new Promise<T | null>((resolve, reject) => {
    let worker: Worker | null = null;
    let next: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const finish = (value: T | null, error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      clearTimeout(next);
      worker?.terminate();
      if (error) reject(error);
      else resolve(value);
    };
    const timeout = setTimeout(() => finish(null, new Error('Reading this season took too long. Please try again.')), TIMEOUT_MS);
    cancel = () => finish(null, new DOMException('Reading cancelled.', 'AbortError'));
    const failed = () => finish(null, new Error('This season could not be read. Please try again.'));
    const readOnMain = () => {
      const steps = replaySteps(request);
      const step = () => {
        if (settled) return;
        try {
          const until = performance.now() + 8;
          do {
            const result = steps.next();
            if (result.done) return finish(result.value as T | null);
          } while (performance.now() < until);
          next = setTimeout(step, 0);
        } catch {
          failed();
        }
      };
      next = setTimeout(step, 0);
    };
    try {
      if (typeof Worker !== 'undefined') worker = new Worker(new URL('./resume.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      // Some browsers expose Worker but block its construction.
    }
    if (!worker) return readOnMain();
    const activeWorker = worker;
    const workerFailed = () => {
      if (settled || worker !== activeWorker) return;
      if (request.kind !== 'promise' && request.kind !== 'commission') return failed();
      activeWorker.terminate();
      worker = null;
      readOnMain();
    };
    activeWorker.onmessage = (event: MessageEvent<ReplayResponse>) => {
      if (worker !== activeWorker) return;
      if (!event.data.ok) workerFailed();
      else finish(event.data.value as T | null);
    };
    activeWorker.onerror = workerFailed;
    activeWorker.onmessageerror = workerFailed;
    try {
      activeWorker.postMessage(request);
    } catch {
      workerFailed();
    }
  });
  return { promise, cancel: () => cancel() };
}

export const resumeRun = (run: ReplayInput): ReplayTask<RebuiltRun> => replayTask({ kind: 'resume', run });
export const readSaveFacts = (run: ReplayInput): ReplayTask<SaveFacts> => replayTask({ kind: 'facts', run });
export const readPromiseDecision = (run: ReplayInput, jobId: string): ReplayTask<PromiseDecision> => replayTask({ kind: 'promise', run, jobId });
export const readCommissionDecision = (run: ReplayInput, bookingId: Extract<ReplayRequest, { kind: 'commission' }>['bookingId']): ReplayTask<CommissionDecision> => replayTask({ kind: 'commission', run, bookingId });
