import { z } from 'zod/mini';
import { creativeIntentionSchema, designSchema, type DesignSpec } from '../../engine/design';
import { ordinaryIntentions } from '../../engine/ordinary';
import { lendingSources, PROJECT_APPROACHES, PROJECT_IDS, projectBrief, projectFor } from '../../engine/projects';
import { windowRequests } from '../../engine/selectors';
import type { CompanyState, ProjectApproach, ProjectId } from '../../engine/types';
import { hasAuthorshipRules, hasCreativePromiseRules } from '../../engine/versions';
import { hasSavedPosition, workingDraftKey, type SaveResult } from '../persist';
import type { OrdinaryDraft } from './ordinaryComposition';

export interface ProjectSelection {
  id: ProjectId;
  approach: ProjectApproach | null;
  maker?: string;
  sourceId?: string;
  design?: DesignSpec;
  reviewing?: boolean;
}

const schema = z.strictObject({
  day: z.int(),
  ordinary: z.record(z.string(), z.strictObject({ design: designSchema, intention: z.optional(creativeIntentionSchema) })),
  customer: z.optional(z.string()),
  commission: z.optional(z.strictObject({
    id: z.enum(PROJECT_IDS), approach: z.enum(PROJECT_APPROACHES), design: z.optional(designSchema),
    maker: z.optional(z.string()), sourceId: z.optional(z.string()), reviewing: z.optional(z.boolean()),
  })),
  atCommission: z.optional(z.literal(true)),
});

function availableDrafts(state: CompanyState, ordinary: Record<string, OrdinaryDraft>, customer: string | null | undefined, commission: ProjectSelection | undefined, atCommission: boolean): z.infer<typeof schema> {
  const waiting = !state.finished && hasCreativePromiseRules(state.rulesVersion) ? windowRequests(state) : [];
  const entries = waiting.flatMap(request => {
    const draft = ordinary[request.id];
    if (request.status !== 'waiting' || !draft || draft.design.pieces.length !== 1 || draft.design.pieces[0]?.kind !== 'poster') return [];
    const intention = ordinaryIntentions(request.castId, request.briefId).find(choice => choice.id === draft.intention)?.id;
    return [[request.id, { design: draft.design, ...(intention ? { intention } : {}) }] as const];
  });
  const project = commission && usableCommission(state, commission);
  return {
    day: state.day, ordinary: Object.fromEntries(entries),
    ...(customer && entries.some(([id]) => id === customer) ? { customer } : {}),
    ...(project ? { commission: project, ...(atCommission ? { atCommission: true as const } : {}) } : {}),
  };
}

function usableCommission(state: CompanyState, selection: ProjectSelection): z.infer<typeof schema>['commission'] {
  const { id, approach, sourceId, design, maker, reviewing } = selection;
  if (!approach || state.finished || !hasAuthorshipRules(state.rulesVersion) || state.contracts.some(contract => contract.project?.id === id)) return;
  const project = projectFor(state, id);
  if (state.day > project.closes || !project.approaches.includes(approach) || state.lostCast.includes(project.castId)) return;
  if (sourceId && !lendingSources(state, id, approach).some(source => source.id === sourceId)) return;
  if (design) {
    const pieces = projectBrief(state, id, approach, sourceId).pieces;
    if (design.pieces.length !== pieces.length || design.pieces.some((piece, index) => piece.kind !== pieces[index]?.kind)) return;
  }
  return { id, approach, ...(design ? { design } : {}), ...(sourceId ? { sourceId } : {}), ...(maker ? { maker } : {}), ...(reviewing ? { reviewing } : {}) };
}

export function readWorkingDrafts(state: CompanyState, id: string, readOnly?: boolean) {
  let raw: string | null = null;
  if (!readOnly) {
    try {
      raw = localStorage.getItem(workingDraftKey(id));
      const parsed = raw && schema.safeParse(JSON.parse(raw));
      if (parsed && parsed.success) {
        const { ordinary, customer, commission, atCommission } = parsed.data;
        const sameMorning = parsed.data.day === state.day;
        return { raw, drafts: availableDrafts(state, sameMorning ? ordinary : {}, sameMorning ? customer : undefined, commission, !!atCommission) };
      }
    } catch { /* A damaged draft does not prevent opening the saved season. */ }
  }
  return { raw, drafts: availableDrafts(state, {}, null, undefined, false) };
}

export function writeWorkingDrafts(state: CompanyState, id: string, observed: string | null, ordinary: Record<string, OrdinaryDraft>, customer: string | null, commission: ProjectSelection, atCommission: boolean): { raw: string | null; result: SaveResult } {
  const drafts = availableDrafts(state, ordinary, customer, commission, atCommission);
  const next = drafts.commission || Object.keys(drafts.ordinary).length ? JSON.stringify(drafts) : null;
  if (observed === null && next === null) return { raw: null, result: 'saved' };
  try {
    const key = workingDraftKey(id);
    if (localStorage.getItem(key) !== observed || !hasSavedPosition(id, state)) return { raw: observed, result: 'stale' };
    if (observed === next) return { raw: observed, result: 'saved' };
    if (next === null) localStorage.removeItem(key);
    else localStorage.setItem(key, next);
    return { raw: next, result: 'saved' };
  } catch {
    return { raw: observed, result: 'unavailable' };
  }
}
