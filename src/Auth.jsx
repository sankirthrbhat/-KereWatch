import { useState } from 'react';
import { KeyRound, MapPin, ClipboardCheck, UsersRound, Eye, EyeOff, LogOut } from 'lucide-react';
import { api, roles } from './data';
import { Dialog, ErrorText } from './widgets';

export function Auth({ demo, close, success, reason, account }) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(path, data) {
    setBusy(true);
    setError('');
    try {
      const { user } = await api(path, 'POST', data);
      await success(user || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const heading = account ? 'Your account' : register ? 'Create an account' : 'Sign in';
  return <Dialog title={heading} close={() => !busy && close()}>
    {account ? <>
      <p className="profile"><strong>{account.name} · {roles[account.role]}</strong>{account.email}</p>
      <button className="secondary full" disabled={busy} onClick={() => send('logout',{})}><LogOut size={17}/>Sign out</button>
    </> : <>
      <p className="intro">{register ? 'Sign up as a citizen to share and support reports.' : reason || 'See your reports and follow field updates.'}</p>
      <form onSubmit={e => {
        e.preventDefault();
        send(register ? 'register' : 'login', Object.fromEntries(new FormData(e.currentTarget)));
      }}>
        {register && <label>Full name<input name="name" autoComplete="name" minLength="2" maxLength="60" required/></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength="254" required/></label>
        <label>Password
          <span className="password">
            <input name="password" type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={register ? 'At least 10 characters' : 'Enter your password'} minLength={register ? 10 : 1} maxLength="128" required/>
            <button type="button" className="icon-btn" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
            </button>
          </span>
        </label>
        <button className="primary full" disabled={busy}>{busy ? 'Please wait…' : heading}</button>
      </form>
      <button className="link full" disabled={busy} onClick={() => { setRegister(!register); setError(''); setVisible(false); }}>
        {register ? 'Already registered? Sign in' : 'New to KereWatch? Create an account'}
      </button>
    </>}
    <ErrorText message={error}/>
    {demo && !register && <div className="demo">
      <strong><KeyRound size={15}/> {account ? 'Switch demo role' : 'Try a demo role'}</strong>
      <div className="demo-roles">
        {Object.entries(roles).map(([key,label]) => <button key={key} disabled={busy || account?.email === key + '@kere.test'}
          onClick={() => send('login', {email:key + '@kere.test', password:'LakeDemo!2026'})}>{label}</button>)}
      </div>
    </div>}
  </Dialog>;
}

export function Guide({ close, demo }) {
  return <Dialog title="How KereWatch works" close={close}>
    <div className="guide">
      <p>KereWatch is a student project for Bengaluru lake groups. It does not send complaints to the city.</p>
      {[
        [MapPin, 'Report a sighting', 'Search by lake or landmark. Sign in as a citizen to support an existing issue or file a new one. Report text, photos and field notes are public.'],
        [UsersRound, 'Coordinate field work', 'An admin assigns an open report to a field officer. The assigned officer posts an update when work starts and explains what changed when it’s resolved.'],
        [ClipboardCheck, 'Review the outcome', 'Check the timeline in My reports. If the issue remains, the original reporter can reopen it and explain why.']
      ].map(([Icon,title,body]) => <div key={title}><Icon/><p><strong>{title}</strong>{body}</p></div>)}
      <p>Active issues include open, assigned and in-progress cases. The eight lake illustrations and default category images are illustrative.</p>
      {demo && <p className="demo">Demo mode uses fictional reports. Select a role under Sign in or switch roles from your account.</p>}
    </div>
  </Dialog>;
}
