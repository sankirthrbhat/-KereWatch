import { useState } from 'react';
import { Camera, X, ArrowRight } from 'lucide-react';
import { api, categories, lakes } from './data';
import { Dialog, ErrorText } from './widgets';

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.readAsDataURL(file);
  });
}

export default function ReportForm({ reports, initialLake, close, saved, inspect, hidden }) {
  const [lake, setLake] = useState(initialLake || '');
  const [category, setCategory] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const similar = reports.filter(r => r.status !== 'resolved' && r.lake === lake && r.category === category);
  function selectPhoto(e) {
    setError('');
    const image = e.target.files[0];
    if (image && (!['image/jpeg','image/webp','image/png'].includes(image.type) || image.size > 2*1024*1024)) {
      setError('Choose a JPEG, WebP or PNG file up to 2 MB.');
      e.target.value = '';
      setFile(null);
    } else setFile(image);
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (file) fields.photo = await readImage(file);
      const { report } = await api('reports', 'POST', fields);
      saved(report, 'Report submitted');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <Dialog title="Report an issue" close={() => !busy && !hidden && close()} wide>
    <p className="intro">Reports and photos are public. Leave out personal details and faces.</p>
    <form onSubmit={submit}>
      <div className="pair">
        <label>Lake<select name="lake" value={lake} required onChange={e => setLake(e.target.value)}>
          <option value="">Choose a lake</option>{lakes.map(([s]) => <option key={s}>{s}</option>)}
        </select></label>
        <label>Category<select name="category" value={category} required onChange={e => setCategory(e.target.value)}>
          <option value="">Choose a category</option>{categories.map(s => <option key={s}>{s}</option>)}
        </select></label>
      </div>
      {!!similar.length && <div className="similar">
        <strong>Already reported? Check these sightings first.</strong>
        {similar.slice(0,3).map(r => <button type="button" key={r.id} onClick={() => inspect(r.id)}>{r.title}<ArrowRight size={15}/></button>)}
      </div>}
      <label>Title<input name="title" placeholder="What did you notice?" required minLength="5" maxLength="100"/></label>
      <label>Nearby landmark<input name="landmark" placeholder="For example, the north gate or walking bridge" required minLength="3" maxLength="100"/></label>
      <label>Description<textarea name="description" rows="3" placeholder="Describe what you saw and when you saw it." required minLength="10" maxLength="1200"/></label>
      <div className="photo-picker">
        <label className="upload">
          <Camera size={18}/>{file ? file.name : 'Add photo (optional)'}
          <input type="file" aria-label="Add photo" accept="image/jpeg,image/png,image/webp" onChange={selectPhoto} key={file?.name || 'empty'}/>
        </label>
        {file ? <button className="icon-btn" type="button" aria-label="Remove photo" onClick={() => setFile(null)}><X size={16}/></button>
          : <small>JPEG, PNG or WebP up to 2 MB</small>}
      </div>
      <ErrorText message={error}/>
      <div className="actions">
        <button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button>
        <button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button>
      </div>
    </form>
  </Dialog>;
}
