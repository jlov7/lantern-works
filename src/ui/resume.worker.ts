import { replaySteps, type ReplayRequest, type ReplayResponse } from './resumeReplay';

self.onmessage = (event: MessageEvent<ReplayRequest>) => {
  let response: ReplayResponse;
  try {
    const steps = replaySteps(event.data);
    let result = steps.next();
    while (!result.done) result = steps.next();
    response = { ok: true, value: result.value };
  } catch {
    response = { ok: false };
  }
  self.postMessage(response);
};
