import { describe, expect, it } from 'vitest';
import { projectBrief, projectRecords } from '../../engine/projects';
import { applyCommand, replay } from '../../engine/sim';
import type { Command, CompanyState } from '../../engine/types';
import { printKeepsake } from './printKeepsake';
import { noteOf } from './eveningFacts';
import { deliverFirstOrder, freshFirstOrder, selectFirstEdition } from './firstOrder';
import { portfolioAt } from './portfolio';

const draft = selectFirstEdition(freshFirstOrder(true), 'band');
draft.design = { ...draft.design, pieces: [{ ...draft.design.pieces[0]!, headline: 'The street where we met', palette: 'poppy' }] };
const day = deliverFirstOrder(draft)!.state;
const requestId = day.requests.find(r => r.day === 1 && r.castId === 'yara')!.id;
const take: Command = { type: 'accept', requestId };
const run: Command = { type: 'runDay' };
const visit = (state: CompanyState, minute?: number) => printKeepsake(state, portfolioAt(state, minute), minute);

function play(...steps: Command[]) {
  return steps.reduce((state, move) => {
    const next = applyCommand(state, move);
    expect(next.error).toBeUndefined();
    return next.state;
  }, day);
}

describe('the dance school noticeboard', () => {
  it('shows the two delivered prints at the minute the second arrives and on replay', () => {
    const after = play(take, run);
    const scene = visit(after, 813)!;
    expect(visit(after, 812)).toBeNull();
    expect(scene.place).toBe('school');
    expect(scene.poster.brief.proof?.design.pieces[0]).toMatchObject({ headline: 'The street where we met', palette: 'poppy' });
    expect(scene.second).toMatchObject({ requestId, price: 900, deliveredAt: 813, brief: { subject: 'dancer' } });
    const restored = replay(after.config, after.commands, after.rulesVersion);
    expect(restored.errors).toEqual([]);
    expect(visit(restored.state)).toEqual(scene);
    expect(noteOf(after, 1, scene.second.jobId)).toBeNull();
    const both = play(take, { type: 'accept', requestId: 'd1-r3' }, run);
    expect(noteOf(both, 1, visit(both)!.second.jobId)).toMatch(/^Tobias/);
  });

  it('waits for the paid work and follows a slower print into the next evening', () => {
    expect(visit(day)).toBeNull();
    expect(visit(play(take))).toBeNull();
    const careful: Command = { type: 'pace', pace: 'careful' };
    const stillWorking = play(careful, take, run);
    expect(stillWorking.jobs.at(-1)?.status).toBe('active');
    expect(visit(stillWorking)).toBeNull();
    expect(visit(play(careful, take, run, run))?.second.day).toBe(2);
  });

  it('keeps the original flyer without inventing a happy customer after the studio refuses a change', () => {
    const offered: Command = { type: 'setMenu', offers: [{ ...day.menu[0]!, turnaroundDays: 1 }] };
    const after = play(offered, take, { type: 'runDay', calls: true }, { type: 'answer', option: 'cut' });
    expect(after.lostCast).toContain('yara');
    expect(portfolioAt(after).map(piece => piece.castId)).toEqual(['clem', 'yara']);
    expect(visit(after)).toBeNull();
    expect(noteOf(after, 1)).toMatch(/Yara.*original print.*change/);
    const restored = replay(after.config, after.commands, after.rulesVersion);
    expect(restored.errors).toEqual([]);
    expect(visit(restored.state)).toBeNull();
    const agreed = play(offered, take, { type: 'runDay', calls: true }, { type: 'answer', option: 'ring' }, run);
    expect(visit(agreed)?.place).toBe('school');
  });

  it('does not celebrate a missed deadline, a pass, an unanswered request or the other poster', () => {
    const missed = play({ type: 'setMenu', offers: [{ ...day.menu[0]!, turnaroundDays: 1 }] }, take, run);
    expect(missed.jobs.at(-1)?.status).toBe('missed');
    expect(visit(missed)).toBeNull();
    expect(noteOf(missed, 1)).toMatch(/^Yara/);
    expect(visit(play({ type: 'decline', requestId }, run))).toBeNull();
    expect(visit(play(run))).toBeNull();
    expect(visit(deliverFirstOrder(freshFirstOrder(true))!.state)).toBeNull();
  });
});

describe('the anniversary wall', () => {
  const room = freshFirstOrder(true);
  const morning = applyCommand(deliverFirstOrder(room)!.state, run).state;

  function book(approach: 'first-night' | 'new-band', start = morning) {
    const design = projectBrief(start, 'clem-ten', approach).defaultDesign;
    design.pieces[0] = { ...design.pieces[0]!, headline: 'One more song' };
    const accepted = applyCommand(start, { type: 'acceptProject', projectId: 'clem-ten', approach, design });
    expect(accepted.error).toBeUndefined();
    return accepted.state;
  }

  function finish(start: CompanyState) {
    return applyCommand(applyCommand(start, run).state, run).state;
  }

  it.each(['first-night', 'new-band'] as const)('hangs the actual %s commission next to the first room print', approach => {
    const booked = book(approach);
    expect(visit(booked)).toBeNull();
    const after = finish(booked);
    const time = projectRecords(after)[0]!.completedAt!;
    expect(visit(after, time - 1)).toBeNull();
    const scene = visit(after, time)!;
    expect(scene.place).toBe('jazz');
    expect(scene.poster.brief.proof?.design).toEqual(room.design);
    expect(scene.second.brief.proof?.design.pieces[0]?.headline).toBe('One more song');
    expect(scene.second.brief.project?.approach).toBe(approach);
    const restored = replay(after.config, after.commands, after.rulesVersion);
    expect(restored.errors).toEqual([]);
    expect(visit(restored.state)).toEqual(scene);
  });

  it('does not use the musicians’ poster or a commission with a declined change', () => {
    const musicians = finish(book('first-night', play(run)));
    expect(projectRecords(musicians)[0]?.status).toBe('delivered');
    expect(visit(musicians)).toBeNull();
    const booked = book('first-night');
    const job = booked.jobs.at(-1)!;
    job.snag = 90;
    booked.call = { jobId: job.id, minute: booked.minute, cause: 'snag', minutes: 90 };
    const after = finish(applyCommand(booked, { type: 'answer', option: 'cut' }).state);
    expect(projectRecords(after)[0]?.status).toBe('compromised');
    expect(visit(after)).toBeNull();
  });
});
