import { useState } from 'react';
import type { CompanyState } from '../../engine/types';
import { spareChairScene } from '../../engine/spareChair';
import { RULES } from '../../engine/rules';
import { Modal } from '../Dialogs';
import { workFor } from '../game/portfolio';
import { CampaignArtwork } from '../portfolio/Artwork';
import { clockLabel } from '../timeline';
import cinema from './assets/cinema-foyer.webp';
import woolShop from './assets/knit-shop.webp';
import '../../styles/foyer.css';

export function FoyerWall({ state, minute = state.minute }: { state: CompanyState; minute?: number }) {
  const [place, setPlace] = useState<'cinema' | 'shop'>('cinema');
  const [inspect, setInspect] = useState<string | null>(null);
  function inspectFrom(button: HTMLButtonElement, id: string) {
    button.focus({ preventScroll: true });
    setInspect(id);
  }
  const scene = spareChairScene(state, minute);
  if (!scene) return null;
  const shop = scene.edition === 'doors' && place === 'shop';
  const delivered = [scene.poster, ...scene.prints].filter(print => print?.status === 'delivered');
  const pieces = workFor(state, delivered.map(print => print!.id), minute);
  const mounted = pieces.filter(piece => (piece.brief.foyer === 'shop-door') === shop);
  const selected = pieces.find(piece => piece.jobId === inspect);
  const where = shop ? 'Bea’s shop door' : 'The cinema foyer';
  return <figure className="foyer-wall" aria-label="The prints on the street">
    <div className="foyer-view"><div className="foyer-painting" data-venue={shop ? 'shop' : 'cinema'}>
      <img className="foyer-backdrop" hidden={shop} src={cinema} width="1080" height="720" alt="A folding chair bound with red wool waits beside the cinema door." />
      {scene.edition === 'doors' && <img className="foyer-backdrop" hidden={!shop} src={woolShop} width="1080" height="720" alt="A green shop door beside a window full of wool." />}
      {mounted.map(piece => <button className="foyer-mount" type="button" key={piece.jobId} data-mount={piece.brief.foyer} data-job={piece.jobId} aria-label={`Inspect print: ${piece.brief.headline}`} onClick={event => inspectFrom(event.currentTarget, piece.jobId)}>
        <CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature />
      </button>)}
      {!shop && <button type="button" className="foyer-chair-detail" aria-label="Look closer at the chair" onClick={event => inspectFrom(event.currentTarget, 'chair')}><span aria-hidden="true">+</span></button>}
    </div></div>
    <figcaption className="foyer-wall-caption">
      {scene.edition === 'doors' ? <div className="foyer-venues" role="group" aria-label="Walk between the doors">
        <button type="button" aria-pressed={!shop} onClick={() => setPlace('cinema')}>Cinema foyer</button>
        <button type="button" aria-pressed={shop} onClick={() => setPlace('shop')}>Bea’s shop door</button>
      </div> : <span>{where}</span>}
      <span aria-live="polite">{mounted.length === 0 ? 'No prints up yet' : `${mounted.length} ${mounted.length === 1 ? 'print' : 'prints'} on display`}</span>
    </figcaption>
    {inspect === 'chair' && <Modal title="The red thread" onClose={() => setInspect(null)}>
      <div className="foyer-chair-closeup" role="img" aria-label="Red wool wound round the worn wooden crossbar." />
      <p>“That’s wool from my school jumper,” Mina says. “Mum wound it round the rung. I remember coming home with one short sleeve.”</p>
    </Modal>}
    {selected && <Modal title={selected.brief.headline} onClose={() => setInspect(null)}>
      <div className="foyer-inspection"><CampaignArtwork brief={selected.brief} launch={selected.launch} launches={selected.launches} /></div>
      <p>{selected.brief.detail}</p><p className="small">Delivered on Day {selected.day! + 1} at {clockLabel(selected.deliveredAt! - selected.day! * RULES.minutesPerDay)}.</p>
    </Modal>}
  </figure>;
}
