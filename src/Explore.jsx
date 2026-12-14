import { useState } from 'react';
import { ArrowRight, Search, X, MapPin } from 'lucide-react';
import { categories, statuses, lakes, queueName } from './data';
import { Action, Empty, ReportList } from './widgets';

export function LakeDirectory({ reports, navigate }) {
  return <>
    <div className="page-title"><div><h1>Explore lakes</h1><p>Choose a Bengaluru lake to see its reports.</p></div></div>
    <div className="lake-grid">
      {lakes.map(([name, area], i) => {
        const here = reports.filter(r => r.lake === name);
        const active = here.filter(r => r.status !== 'resolved').length;
        return <button key={name} className="glass lake" onClick={() => navigate('reports?' + new URLSearchParams({ lake:name }))}>
          <span className="lake-art" style={{ backgroundPosition: (i%2)*100 + '% ' + Math.floor(i/2)*100/3 + '%' }}/>
          <span className="lake-info">
            <strong>{name}</strong><span className="meta"><MapPin size={14}/>{area}</span>
            <span className="counts">{here.length} total <i/> {active} active <ArrowRight size={18}/></span>
          </span>
        </button>;
      })}
    </div>
  </>;
}

export function Explore({ reports, start, user, navigate, show, queueOnly, query }) {
  const [filters, setFilters] = useState(() => Object.fromEntries(new URLSearchParams(query)));
  const [limit, setLimit] = useState(10);
  const [sort, setSort] = useState('new');
  const { lake, category, status, days, text } = filters;
  function change(field, value) {
    setFilters(prev => ({...prev, [field]: value}));
    setLimit(10);
  }
  function reset() {
    setFilters({});
    setLimit(10);
    if (query) navigate(queueOnly ? 'queue' : 'reports');
  }
  const results = reports.filter(r =>
    (!lake || r.lake === lake) &&
    (!category || r.category === category) &&
    (!days || days === 'all' || Date.now() - Date.parse(r.createdAt) < Number(days)*86400000) &&
    (!status || (status === 'active' ? r.status !== 'resolved' : r.status === status)) &&
    (!text || [r.title,r.category,r.lake,r.landmark,r.description].join(' ').toLowerCase().includes(text.trim().toLowerCase()))
  );
  if (sort === 'support') results.sort((a,b) => b.supportCount - a.supportCount);
  if (sort === 'updated') results.sort((a,b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const sub = {
    admin:'Assign open issues or reassign cases before field work begins.',
    officer:'Start or resolve field work assigned to you.',
    citizen:'Follow the reports you submitted and review completed work.'
  };
  const filtered = Object.values(filters).some(v => v && v !== 'all');
  return <>
    <div className="page-title">
      <div><h1>{queueOnly ? queueName(user) : 'All reports'}</h1>
        <p>{queueOnly ? sub[user.role] : 'Find a sighting or follow the latest field updates.'}</p>
      </div>
      {(!queueOnly || user.role === 'citizen') && <Action user={user} start={() => start(lake)} navigate={navigate}/>}
    </div>
    <section className="glass panel explore">
      <div className="filters">
        <label className="search"><Search size={18}/><input type="search" aria-label="Search reports"
          placeholder="Search reports or landmarks" value={text || ''} onChange={e => change('text',e.target.value)} /></label>
        <select aria-label="Lake filter" value={lake || ''} onChange={e => change('lake',e.target.value)}>
          <option value="">All lakes</option>{lakes.map(([s]) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Category filter" value={category || ''} onChange={e => change('category',e.target.value)}>
          <option value="">All categories</option>{categories.map(s => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Status filter" value={status || ''} onChange={e => change('status',e.target.value)}>
          <option value="">All statuses</option><option value="active">Active issues</option>
          {Object.entries(statuses).map(([key,s]) => <option key={key} value={key}>{s}</option>)}
        </select>
      </div>
      <div className="result-top">
        <strong>{results.length} {results.length === 1 ? 'report' : 'reports'}</strong>
        {days && days !== 'all' && <span>Last {days} days</span>}
        {filtered && <button className="link" onClick={reset}><X size={14}/>Clear</button>}
        <select aria-label="Sort reports" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="new">Newest first</option><option value="updated">Last updated</option><option value="support">Most supported</option>
        </select>
      </div>
      {results.length ? <ReportList reports={results.slice(0,limit)} show={show} expanded/> :
        <Empty reset={filtered ? reset : null}>{filtered ? 'No matching reports.' : 'No reports here yet.'}</Empty>}
      {limit < results.length && <button className="secondary more" onClick={() => setLimit(limit+10)}>Show more</button>}
    </section>
  </>;
}
