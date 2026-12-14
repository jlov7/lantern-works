import { DesignedPrint } from '../creative/DesignedArtwork';
import { firstOrderBrief } from '../game/firstOrderBrief';
import jazz from '../neighbourhood/assets/jazz.webp';
import { OpeningTicket } from '../clem/OpeningTicket';
import clem from '../atelier/assets/clem.webp';
import winterWindow from '../neighbourhood/assets/christmas-window.webp';

/** The starting proof for the short visit and Clem's first ticket. */
export function TitleScene({ christmas }: { christmas: boolean }) {
  return <div className="title-scene" data-winterscape={christmas || undefined}>
    <div className="title-scene__street"><img src={christmas ? winterWindow : jazz} alt="" /></div>
    <img className="title-scene__clem" src={clem} alt="" />
    <div className="title-scene__paper">
      <div className="title-scene__proof">
        <DesignedPrint piece={firstOrderBrief.defaultDesign.pieces[0]!} copy={firstOrderBrief.pieces[0]!.copy} compact />
      </div>
      <OpeningTicket />
    </div>
  </div>;
}
