import { useState } from 'react';
import { ArrowRight, MapPin, ClipboardList, Waves, CircleCheck, Clock3, ChevronDown, ChevronRight } from 'lucide-react';
import { colors, categories, lakes, queueName } from './data';
import { ReportList, Empty, Action } from './widgets';

function Metrics({ reports, navigate }) {
  const closed = reports.filter(r => r.status === 'resolved').length;
  const items = [
    ['Total reports', reports.length, ClipboardList, 'blue', 'reports'],
    ['Active issues', reports.length - closed, Clock3, 'orange', 'reports?status=active'],
    ['Resolved', closed, CircleCheck, 'green', 'reports?status=resolved'],
    ['Lakes tracked', lakes.length, Waves, 'violet', 'lakes']
  ];
  return <div className="metrics">
    {items.map(([label, value, Icon, tone, href]) =>
      <button key={label} className={'glass metric ' + tone} onClick={() => navigate(href)}>
        <span className="tile"><Icon size={24}/></span>
        <span className="metric-copy">{label}<b>{value}</b></span>
        <svg viewBox="0 0 135 66" className="ripple" aria-hidden="true" preserveAspectRatio="none">
          <path d="M0 66C39 48 40 8 84 20S118 3 135 2V66Z" fill="currentColor" opacity=".08"/>
          <path d="M0 66C37 61 54 28 84 36S120 22 135 18V66Z" fill="currentColor" opacity=".13"/>
          <path d="M14 66C45 49 56 46 84 50S117 37 135 34V66Z" fill="currentColor" opacity=".19"/>
        </svg>
      </button>)}
  </div>;
}

function Breakdown({ reports, navigate }) {
  const [period, setPeriod] = useState('all');
  const [focus, setFocus] = useState(null);
  const selected = period === 'all' ? reports : reports.filter(r => Date.now() - Date.parse(r.createdAt) < Number(period) * 86400000);
  const total = selected.length;
  let cursor = 0;
  const segments = categories.map((label, i) => {
    const count = selected.filter(r => r.category === label).length;
    const length = total ? count * 100 / total : 0;
    const offset = cursor;
    cursor += length;
    return { label, color: colors[i], count, offset, length };
  }).sort((a,b) => b.count - a.count);
  const chosen = segments.find(s => s.label === focus);
  function view(category) {
    navigate('reports?' + new URLSearchParams({ category, days: period }));
  }
  return <section className="glass panel breakdown">
    <div className="panel-top">
      <h2>Issue breakdown</h2>
      <label className="period">
        <select aria-label="Breakdown period" value={period} onChange={e => setPeriod(e.target.value)}>
          <option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option>
        </select>
        <ChevronDown size={14}/>
      </label>
    </div>
    {!total ? <Empty>No reports in this period.</Empty> :
      <div className="chart-layout">
        <div className="chart">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            {segments.filter(s => s.count).map(s =>
              <circle key={s.label} cx="60" cy="60" r="49" fill="none" stroke={s.color} pathLength="100"
                strokeWidth={focus === s.label ? 18 : 15}
                strokeDasharray={Math.max(0.01, s.length - Math.min(.8, s.length * .15)) + ' 100'}
                strokeDashoffset={-s.offset} opacity={focus && focus !== s.label ? .42 : 1}
                onMouseEnter={() => setFocus(s.label)} onMouseLeave={() => setFocus(null)}
                onClick={() => view(s.label)} />)}
          </svg>
          <span><b>{chosen ? Math.round(chosen.length) + '%' : total}</b>{chosen ? chosen.label : 'Reports'}</span>
        </div>
        <div className="legend">{segments.map(s =>
          <button key={s.label} onMouseEnter={() => setFocus(s.label)} onMouseLeave={() => setFocus(null)}
            onFocus={() => setFocus(s.label)} onBlur={() => setFocus(null)}
            onClick={() => view(s.label)} disabled={!s.count}>
            <i style={{backgroundColor:s.color}}/>{s.label}<strong>{s.count}</strong>
          </button>)}
        </div>
      </div>}
  </section>;
}

export default function Dashboard({ reports, navigate, show, start, user, queue }) {
  const staff = user && user.role !== 'citizen';
  return <>
    <section className="hero">
      <div className="hero-copy">
        <div className="location"><MapPin size={15}/>Bengaluru, Karnataka</div>
        <h1>Lake dashboard</h1>
        <p>{staff ? 'Coordinate field work and track progress across the city.' :
          'Report issues and track cleanups at your local lake.'}</p>
        <Action user={user} navigate={navigate} start={start}/>
      </div>
    </section>
    <Metrics reports={reports} navigate={navigate}/>
    <div className="overview-grid">
      <section className="glass panel recent">
        <div className="panel-top">
          <h2>Recent reports</h2>
          <button className="link" onClick={() => navigate('reports')}>View all <ArrowRight size={16}/></button>
        </div>
        {reports.length ? <ReportList reports={reports.slice(0,5)} show={show}/> :
          <Empty>No reports yet. Be the first to share a sighting.</Empty>}
      </section>
      <div className="aside">
        <Breakdown reports={reports} navigate={navigate}/>
        <button className="glass shortcut" onClick={() => navigate(user ? 'queue' : 'lakes')}>
          <span className="lake-window"/>
          <span><strong>{user ? queueName(user) : 'Explore lakes'}</strong>
            <small>{user ? queue.length + (queue.length === 1 ? ' report' : ' reports') : 'Browse all ' + lakes.length + ' lakes'}</small>
          </span>
          <ChevronRight size={20}/>
        </button>
      </div>
    </div>
  </>;
}
