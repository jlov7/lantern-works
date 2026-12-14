import { RULES } from '../../engine/rules';
import type { CompanyState } from '../../engine/types';
import { castName, dayLabel } from '../format';
import type { TicketPlan } from './morningPlan';
import { artifactLabel, workFor } from './portfolio';

export function RedoChanges({ id, state, buyer, changes }: {
  id: string;
  state: CompanyState;
  buyer: string;
  changes: TicketPlan['redoChanges'];
}) {
  const pieces = workFor(state, changes.map(row => row.jobId), state.minute);
  const rows = changes.map(({ jobId, onTime }) => {
    const job = state.jobs.find(item => item.id === jobId)!;
    const piece = pieces.find(item => item.jobId === jobId)!;
    const name = castName(job.castId);
    const title = artifactLabel(piece.brief, piece.launch) + (piece.launches > 1 ? `, print ${piece.launch} of ${piece.launches}` : '');
    return { jobId, name, title, due: dayLabel(job.dueAt / RULES.minutesPerDay - 1), onTime };
  });
  return <div className="redo-forecast">
    <div className="redo-summary" id={id}>
      <strong>With {buyer}’s order, if one job needs a redo</strong>
      {rows.map(row => <p key={row.jobId}>
        <strong>{row.name}</strong> · {row.title}, due <span>{row.due}.</span><br />
        {row.onTime ? 'Late now.' : 'On time now.'} <strong className={row.onTime ? 'redo-on-time' : 'redo-late'}>{row.onTime ? 'On time' : 'Late'} with {buyer}.</strong>
      </p>)}
    </div>
    <table className="redo-changes">
      <caption>If one of these jobs needs a redo</caption>
      <thead><tr><th scope="col">Delivery</th><th scope="col">Now</th><th scope="col">With {buyer}</th></tr></thead>
      <tbody>{rows.map(({ jobId, name, title, due, onTime }) => <tr key={jobId}>
        <th scope="row"><strong>{name}</strong> · {title} <span>due {due}</span></th>
        <td>{onTime ? 'Late' : 'On time'}</td>
        <td className={onTime ? 'redo-on-time' : 'redo-late'}>{onTime ? 'On time' : 'Late'}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
