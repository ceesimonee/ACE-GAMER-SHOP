import { X } from 'lucide-react';
import Field from '../../components/Field.jsx';

export default function RestoreBuild({ setModal, code, setCode, onRestore }) {
  return <div className="modal-backdrop"><div className="modal compact" role="dialog" aria-modal="true" aria-labelledby="restore-title"><button className="close" aria-label="Close restore" onClick={() => setModal('')}><X/></button><div className="eyebrow">LOAD SAVED CONFIGURATION</div><h2 id="restore-title">Enter your order code</h2><p className="modal-sub">Restore the drive and game list from a previous order.</p><Field name="restore" label="ORDER CODE" placeholder="AGS-ABC123" value={code} onChange={event => setCode(event.target.value.toUpperCase())}/><button className="primary full" onClick={onRestore}>RESTORE BUILD ↗</button></div></div>;
}
