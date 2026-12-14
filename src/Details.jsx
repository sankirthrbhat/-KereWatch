import { useEffect, useState } from 'react';
import { MapPin, ThumbsUp, UserRound } from 'lucide-react';
import { api, dateLabel, roles, statuses } from './data';
import { Dialog, Status, ErrorText } from './widgets';

const transitions = {
  assigned: ['in_progress', 'Start work', 'What will you check or fix?'],
  in_progress: ['resolved', 'Mark resolved', 'Describe the work completed and the outcome.'],
  resolved: ['open', 'Reopen report', 'Explain what still needs attention.']
};

function Assignment({ report, run, busy }) {
  const [officers, setOfficers] = useState(null);
  const [error, setError] = useState('');
  const [officerId, setOfficerId] = useState('');
  useEffect(() => {
    api('officers').then(r => setOfficers(r.officers)).catch(e => setError(e.message));
  }, []);
  if (error) return <ErrorText message={error}/>;
  if (!officers) return <p>Loading field officers…</p>;
  if (!officers.length) return <p>No officers registered. Add one with the staff setup command.</p>;
  const choices = officers.filter(o => o.id !== report.assignedTo?.id);
  if (!choices.length) return null;
  return <form className="case-action" onSubmit={event => {
    event.preventDefault();
    run('assign', { officerId }, 'Officer assigned');
  }}>
    <label>Field officer
      <select required value={officerId} onChange={e => setOfficerId(e.target.value)}>
        <option value="">Select an officer</option>
        {choices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
    <button className="primary" disabled={busy}>{report.assignedTo ? 'Reassign' : 'Assign officer'}</button>
  </form>;
}

function Workflow({ report, run, busy }) {
  const [next, button, hint] = transitions[report.status];
  return <form className="case-action" onSubmit={e => {
    e.preventDefault();
    run('status', { status:next, note:e.currentTarget.elements.note.value }, 'Status updated');
  }}>
    <label>{next === 'open' ? 'Still a problem?' : 'Field update'}
      <textarea name="note" rows="2" required minLength="5" maxLength="500" placeholder={hint}/>
    </label>
    <button className="primary" disabled={busy}>{button}</button>
  </form>;
}

export default function Details({ report, user, saved, close, login, refresh, toast }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const officer = user?.role === 'officer' && report.assignedTo?.id === user.id;
  const assign = user?.role === 'admin' && ['open','assigned'].includes(report.status);
  const update = (officer && ['assigned','in_progress'].includes(report.status)) ||
    (user?.role === 'citizen' && report.mine && report.status === 'resolved');
  const support = (!user || user.role === 'citizen') && !report.mine && report.status !== 'resolved';

  async function run(action, fields, confirmation) {
    setBusy(true);
    setError('');
    try {
      const result = await api('reports/' + report.id + '/' + action, action === 'support' ? 'PUT' : 'PATCH', fields);
      saved(result.report, confirmation);
    } catch (err) {
      setError(err.message);
      if ([403,409].includes(err.status)) refresh();
    } finally {
      setBusy(false);
    }
  }
  return <Dialog title={report.title} close={() => !busy && close()} wide>
    <div className="case-info">
      <div className="summary"><Status value={report.status}/>{report.category}{report.mine && <small>Your report</small>}</div>
      <div className="case-location"><MapPin size={17}/><span>{report.lake} · {report.landmark}</span></div>
      <p>{report.description}</p>
      {report.sample && <small className="sample-note">Fictional demo report · Illustrative thumbnail</small>}
      {report.hasPhoto && <a href={'/api/reports/' + report.id + '/photo'} target="_blank" rel="noreferrer">
        <img className="evidence" src={'/api/reports/' + report.id + '/photo'} alt="Photo attached by the reporter"/></a>}
      <div className="byline">
        <span><UserRound size={16}/>{report.assignedTo?.name || 'Awaiting assignment'}</span>
        {support ? <button className={'secondary support' + (report.supported ? ' confirmed' : '')}
          disabled={busy} aria-pressed={report.supported} onClick={() => user ?
            run('support', { supported: !report.supported }, report.supported ? 'Support removed' : 'Sighting supported') : login()}>
          <ThumbsUp size={15}/>{report.supported ? 'Supported' : 'Support'} · {report.supportCount}
        </button> : <span><ThumbsUp size={15}/>{report.supportCount} supporting</span>}
      </div>
    </div>
    {assign && <Assignment key={report.assignedTo?.id || 'new'} report={report} run={run} busy={busy}/>}
    {update && <Workflow key={report.status} report={report} run={run} busy={busy}/>}
    <ErrorText message={error}/>
    <h3>Activity timeline</h3>
    <ol className="timeline">{[...report.history].reverse().map((step,i) =>
      <li key={step.at + i} className={step.status}>
        <strong>{statuses[step.status]} · {roles[step.role]}</strong>
        <small>{dateLabel(step.at)}</small>
        <p>{step.note}</p>
      </li>)}
    </ol>
    <span role="status" className="visually-hidden">{toast}</span>
  </Dialog>;
}
