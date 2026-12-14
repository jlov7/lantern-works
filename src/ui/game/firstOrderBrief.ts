import { ordinaryBrief } from '../../engine/ordinary';
import { reactionTo } from '../../engine/selectors';
import { createRun } from '../../engine/sim';
import { FIRST_ORDER_RULES_VERSION } from '../../engine/versions';
import { FIRST_SEASON } from '../screens/firstSeason';

// Both the poster at the entrance and the short visit use this exact native quote.
export const firstOrderMorning = createRun({ ...FIRST_SEASON, opening: 'clem-first-order' }, FIRST_ORDER_RULES_VERSION);
export const firstOrderRequest = firstOrderMorning.requests.find(item => item.castId === 'clem')!;
const reaction = reactionTo(firstOrderMorning, firstOrderRequest);
if (reaction.kind !== 'buy') throw new Error('Clem must have a first-morning offer.');
export const firstOrderOffer = reaction.offer;
export const firstOrderBrief = ordinaryBrief(firstOrderRequest, firstOrderOffer)!;
