import { X } from 'lucide-react';

export default function HvRequirements({ setModal, onAccept }) {
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="hv-title"><button className="close" aria-label="Close HV requirements" onClick={() => setModal('')}><X/></button><div className="eyebrow warning">⚡ TECHNICAL REQUIREMENT / HV GAMES</div><h2 id="hv-title">Advanced setup required</h2><p className="modal-sub">HV games are not plug-and-play. Please confirm you have:</p><ul className="requirements"><li>Windows 11</li><li>Experience navigating BIOS settings (Hyper-V, Secure Boot, BitLocker)</li><li>A gaming PC or laptop with a dedicated GPU and at least 4GB VRAM</li></ul><div className="modal-actions"><button className="outline" onClick={() => setModal('')}>BUMALIK</button><button className="primary" onClick={onAccept}>ALAM KO NA, TINGNAN ANG HV GAMES</button></div></div></div>;
}
