import { projectRecords } from '../../engine/projects';
import type { CompanyState } from '../../engine/types';
import type { WorkPiece } from './portfolio';
import { refusedChange } from './relationshipSummary';

export interface PrintKeepsake {
  place: 'school' | 'jazz';
  poster: WorkPiece;
  second: WorkPiece;
}

/** Both prints must have reached the wall at the time the player is viewing. */
export function printKeepsake(state: CompanyState, delivered: WorkPiece[], minute = state.minute): PrintKeepsake | null {
  if (state.config.opening !== 'clem-first-order') return null;
  const order = state.contracts.find(c => c.acceptedDay === 0 && c.castId === 'clem');
  const poster = delivered.find(piece => piece.contractId === order?.id && piece.complete);
  if (!poster || refusedChange(state, poster.contractId, poster.deliveredAt!)) return null;
  if (order?.intention === 'clem-room') {
    const anniversary = projectRecords(state, minute).find(p => p.id === 'clem-ten' && p.status === 'delivered');
    const second = delivered.find(piece => piece.contractId === anniversary?.contract.id && piece.complete && piece.launch === piece.launches);
    return second ? { place: 'jazz', poster, second } : null;
  }
  if (order?.intention !== 'clem-band') return null;
  const held = state.requests.find(r => r.day === 0 && r.castId === 'yara' && r.status === 'deferred');
  if (!held) return null;
  const returned = state.requests.find(r => r.day === 1 && r.castId === held.castId && r.source === 'walkin' && r.lineIndex === held.lineIndex);
  const second = delivered.find(piece => piece.requestId === returned?.id && piece.price > 0 && piece.complete && piece.launch === piece.launches);
  if (!second || refusedChange(state, second.contractId, second.deliveredAt!)) return null;
  return { place: 'school', poster, second };
}
