import { createRoot } from 'react-dom/client';
import { useEffect, useState, useRef } from 'react';
import { LayoutDashboard, ClipboardList, Waves, FolderCheck, CircleHelp, UserRound, ChevronDown, CircleCheck, RotateCw } from 'lucide-react';
import { api, roles, queueName, inQueue } from './data';
import Dashboard from './Dashboard';
import { Explore, LakeDirectory } from './Explore';
import { Auth, Guide } from './Auth';
import ReportForm from './ReportForm';
import Details from './Details';
import './style.css';
import './views.css';
import './mobile.css';

function route() {
  return window.location.hash.slice(1) || 'dashboard';
}

function Header({ user, page, navigate, account, guide }) {
  const links = [
    ['dashboard', 'Dashboard', LayoutDashboard], ['reports', 'Reports', ClipboardList],
    ['lakes', 'Lakes', Waves], ['queue', queueName(user), FolderCheck]
  ];
  return <header><div className="wrap header-inner">
    <button className="brand" onClick={() => navigate('dashboard')} aria-label="KereWatch home">
      <img src="/kere.svg" width="40" height="40" alt=""/>
      <span>Kere<span>Watch</span></span>
    </button>
    <nav aria-label="Main">
      {links.map(([key, label, Icon]) =>
        <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => navigate(key)}>
          <Icon size={18}/>{label}
        </button>)}
    </nav>
    <div className="tools">
      <button className="icon-btn" aria-label="How KereWatch works" onClick={guide}><CircleHelp size={21}/></button>
      <span className="divider"/>
      {user ? <button className="account" onClick={account} aria-label="Your account">
        <span className="avatar">{user.name.split(/\s+/).slice(0,2).map(s => s[0]).join('').toUpperCase()}</span>
        <span className="user-name">{user.name.split(' ')[0]}<small>{roles[user.role]}</small></span><ChevronDown size={15}/>
      </button> : <button className="sign-in" onClick={account}><UserRound size={17}/>Sign in</button>}
    </div>
  </div></header>;
}

function App() {
  const [path, setPath] = useState(route);
  const [session, setSession] = useState(null);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState('');
  const [toast, setToast] = useState('');
  const timer = useRef();
  const readId = useRef(0);
  const [requested, query] = path.split('?');
  const user = session?.user;
  const page = requested === 'queue' && !user ? 'dashboard' : requested;
  const queue = reports.filter(r => inQueue(r,user));
  const report = reports.find(r => r.id === selected);

  function notify(message) {
    window.clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(''),2600);
  }

  // Ignore an in-flight read if a more recent update has already committed.
  async function refresh() {
    const id = ++readId.current;
    try {
      const current = await api('session');
      const result = await api('reports');
      if (id !== readId.current) return;
      setSession(current);
      setReports(result.reports);
      setError('');
      if (route() === 'queue' && !current.user) {
        setModal(m => m || {kind:'auth', next:'queue'});
      }
    } catch (err) {
      if (id === readId.current) setError(err.message);
    }
  }

  useEffect(() => {
    const change = () => {
      setPath(route());
      setSelected('');
      setModal(null);
      window.scrollTo(0,0);
      refresh();
    };
    const focus = () => { if (!document.hidden) refresh(); };
    window.addEventListener('hashchange', change);
    document.addEventListener('visibilitychange', focus);
    refresh();
    const interval = setInterval(focus, 60000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('hashchange', change);
      document.removeEventListener('visibilitychange', focus);
    };
  }, []);

  function navigate(target) {
    if (target === 'queue' && !user) return setModal({kind:'auth', next:'queue'});
    if (route() === target) window.scrollTo(0,0);
    else window.location.hash = target;
  }
  function start(lake) {
    setModal(user ? {kind:'report', lake} : {kind:'auth', next:'report', lake});
  }
  function close() {
    setModal(null);
    if (requested === 'queue' && !user) navigate('dashboard');
  }
  async function signedIn(person) {
    const { next, lake, returnId } = modal;
    setSession(prev => ({ ...prev, user:person }));
    setReports([]);
    setModal(null);
    setSelected('');
    if (!person) {
      navigate('dashboard');
      notify('Signed out');
    } else if (next === 'report' && person.role === 'citizen') {
      setModal({kind:'report',lake});
    } else if (returnId) setSelected(returnId);
    else if (next === 'queue' || person.role !== 'citizen') navigate('queue');
    else if (requested === 'queue') navigate('dashboard');
    await refresh();
  }
  function saved(item, message) {
    ++readId.current;
    setReports(rows => rows.some(r => r.id === item.id)
      ? rows.map(r => r.id === item.id ? item : r) : [item, ...rows]);
    if (modal?.kind === 'report' && !selected) setModal(null);
    setSelected(item.id);
    notify(message);
  }

  const props = { user, navigate, start, reports, show:setSelected };
  return <>
    <Header user={user} page={page} navigate={navigate} guide={() => setModal({kind:'guide'})}
      account={() => setModal({kind:'auth'})}/>
    <main className="wrap">
      {error && <div role="alert" className="error reconnect">{error}<button className="link" onClick={refresh}><RotateCw size={16}/>Retry</button></div>}
      {!session ? !error && <div className="loading">Loading KereWatch…</div> :
        <div key={path} className="page">
          {page === 'lakes' ? <LakeDirectory {...props}/> :
            page === 'reports' || page === 'queue' ?
              <Explore {...props} queueOnly={page === 'queue'} reports={page === 'queue' ? queue : reports} query={query}/> :
              <Dashboard {...props} queue={queue}/>}
        </div>}
      <footer>
        <span>{session?.demo ? 'Local demo · Sample data' : 'KereWatch · Bengaluru'}</span>
        <button onClick={() => setModal({kind:'guide'})}>About this community project</button>
      </footer>
    </main>
    {modal?.kind === 'auth' && <Auth account={user} demo={session?.demo} close={close} success={signedIn}
      reason={modal.next === 'report' ? 'Sign in as a citizen to report a lake issue.' : modal.returnId ? 'Sign in as a citizen to support this sighting.' : ''}/>}
    {modal?.kind === 'guide' && <Guide demo={session?.demo} close={close}/>}
    {modal?.kind === 'report' && <ReportForm reports={reports} initialLake={modal.lake} close={close} saved={saved} inspect={setSelected} hidden={!!report}/>}
    {report && <Details report={report} toast={toast} user={user} saved={saved} refresh={refresh} close={() => setSelected('')}
      login={() => { setSelected(''); setModal({kind:'auth',returnId:report.id}); }}/>}
    {toast && !modal && !report && <div role="status" className="toast"><CircleCheck size={17}/>{toast}</div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
