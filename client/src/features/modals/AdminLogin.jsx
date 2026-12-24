import { LogIn, X } from 'lucide-react';
import Field from '../../components/Field.jsx';

export default function AdminLogin({ setModal, onSubmit, error }) {
  return <div className="modal-backdrop"><form className="modal compact" onSubmit={onSubmit} role="dialog" aria-modal="true" aria-labelledby="login-title"><button type="button" className="close" aria-label="Close admin sign in" onClick={() => setModal('')}><X/></button><div className="eyebrow">RESTRICTED ACCESS</div><h2 id="login-title">Admin login</h2><p className="modal-sub">Sign in with an allowlisted Supabase Auth account.</p><Field name="email" label="EMAIL" type="email" autoComplete="username" required/><Field name="password" label="PASSWORD" type="password" autoComplete="current-password" required/><p className="form-error" role="alert">{error}</p><button className="primary full"><LogIn size={16}/> SIGN IN</button></form></div>;
}
