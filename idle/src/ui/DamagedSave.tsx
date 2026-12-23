import { useState } from 'react';
import { importCode } from '../rules/saveCode.ts';
import type { Backup } from '../rules/saveSafe.ts';
import type { Shade } from '../rules/shade.ts';
import { replaceSave } from '../state/store.ts';

/** Shown instead of "Your gladiator" when the save is there but can't be read. */
export function DamagedSave({ raw, backup, onStartOver }: { raw: string; backup: Backup | null; onStartOver: () => void }) {
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState('');
  const [shown, setShown] = useState(false);
  const restore = (shade: Shade) => {
    if (!replaceSave(shade)) { setMessage('Could not save the gladiator. Check your browser storage.'); return; }
    location.reload();
  };
  const restoreCode = () => {
    const shade = importCode(pasted);
    if (typeof shade === 'string') setMessage(shade);
    else restore(shade);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(raw); setMessage('Damaged save copied. Paste it somewhere safe.'); }
    catch { setShown(true); setMessage('Could not copy automatically. Select the text in the box and copy it.'); }
  };
  return (
    <main className="grind">
      <a className="back" href="#">&larr; Menu</a>
      <div className="card create damaged-save">
        <h1>Your save could not be read</h1>
        {backup ? <>
          <p>{backup.shade.name}, level {backup.shade.level}, is in a backup copy. Anything gained after it was made is lost.</p>
          <button className="primary" onClick={() => restore(backup.shade)}>Restore the copy from {new Date(backup.at).toLocaleDateString()}</button>
        </> : <p>There is no backup copy that can be read. A save code brings your gladiator back.</p>}
        <label>Restore from a save code <textarea rows={3} value={pasted} onChange={e => setPasted(e.target.value)} placeholder="AO1.…" spellCheck={false} /></label>
        <button disabled={!pasted.trim()} onClick={restoreCode}>Restore from code</button>
        <button onClick={copy}>Copy the damaged save</button>
        {shown && <textarea rows={4} readOnly value={raw} aria-label="Damaged save text" onFocus={e => e.target.select()} />}
        {message && <p className="warn" role="status">{message}</p>}
        <button className="danger" onClick={() => { if (confirm('Start over? The unreadable save and its backup copy are deleted for good.')) onStartOver(); }}>Start over</button>
      </div>
    </main>
  );
}
