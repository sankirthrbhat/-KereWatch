import { useEffect, useRef } from 'react';
import { ChevronRight, MapPin, SearchX, X, Plus, ArrowRight, Waves, ClipboardList } from 'lucide-react';
import { categories, dateLabel, statuses, when, queueName } from './data';

export function Dialog({ children, title, close, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    box.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      box.close();
      if (!document.querySelector('dialog[open]')) document.body.style.overflow = '';
    };
  }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === ref.current) close(); }}>
    <div className="dialog-content">
      <div className="dialog-top">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-btn" onClick={close} aria-label="Close"><X size={20} /></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Status({ value }) {
  return <span className={'badge ' + value}>{statuses[value]}</span>;
}

export function ErrorText({ message }) {
  return message && <p className="error" role="alert">{message}</p>;
}

export function Action({ user, start, navigate }) {
  const staff = user && user.role !== 'citizen';
  return <button className="primary" onClick={() => staff ? navigate('queue') : start()}>
    {staff ? <>{queueName(user)} <ArrowRight size={18}/></> : <><Plus size={20}/>Report an issue</>}
  </button>;
}

export function Empty({ children, reset }) {
  return <div className="empty">
    {reset ? <SearchX /> : <Waves />}
    <p>{children}</p>
    {reset && <button className="link" onClick={reset}>Clear filters</button>}
  </div>;
}

function Thumbnail({ report }) {
  if (report.hasPhoto) return <img className="thumb" alt="" loading="lazy" src={'/api/reports/' + report.id + '/photo'} />;
  if (!report.sample) return <span className="thumb no-photo"><ClipboardList size={22}/></span>;
  const i = categories.indexOf(report.category);
  return <span className="thumb specimen" aria-hidden="true" title={report.category + ' · Illustrative image'}
    style={{ backgroundPosition: (i % 3) * 50 + '% ' + (i < 3 ? '0%' : '100%') }} />;
}

export function ReportList({ reports, show, expanded }) {
  return <div className="report-list">{reports.map(report =>
    <button key={report.id} className="report-row" onClick={() => show(report.id)}>
      <Thumbnail report={report}/>
      <span className="row-body">
        <strong>{report.title}</strong>
        <span className="meta"><MapPin size={14}/>{report.lake}<i/>
          <time title={dateLabel(report.createdAt)}>{when(report.createdAt)}</time>
        </span>
      </span>
      {expanded && <span className="row-category">{report.category}</span>}
      <Status value={report.status}/>
      <ChevronRight className="row-arrow" size={18}/>
    </button>)}
  </div>;
}
