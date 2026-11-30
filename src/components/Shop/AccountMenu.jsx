// ── ACCOUNT MENU (2tume header) ───────────────────────────────────────────────
// Signed out: "Sign in". Signed in: the account's name and where to go —
// the back office for admins (Exchange: warehouses, receipts, members, OTC),
// membership, OTC market, saved lots, sign out.
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, LayoutDashboard, BadgeCheck, Handshake, Heart, LogOut, ChevronDown } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { tokenIdentity } from '../main/TumeLogin';
import { INK, MUTED, BORDER, sans, EASE } from './storefront';

const readAuth = () => {
  const token = localStorage.getItem('token');
  return token ? tokenIdentity(token) : null;
};

const AccountMenu = ({ night = false }) => {
  const [identity, setIdentity] = useState(readAuth);
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  // Follow sign-in / sign-out, in this tab and in others.
  useEffect(() => {
    const sync = () => setIdentity(readAuth());
    window.addEventListener('tm-auth', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('tm-auth', sync); window.removeEventListener('storage', sync); };
  }, []);

  // A friendly name: the member's organisation when there is one.
  useEffect(() => {
    if (!identity) { setName(''); return; }
    axiosInstance.get('/api/membership/me')
      .then(r => { const m = r.data.membership; setName(m ? (m.company_name || m.legal_name || m.contact_name || '') : ''); })
      .catch(() => setName(''));
  }, [identity]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pill = {
    ...sans, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 14px', borderRadius: 100,
    fontSize: 13, fontWeight: 600, textDecoration: 'none', cursor: 'pointer', background: 'transparent',
    border: `1px solid ${night ? 'rgba(255,255,255,0.3)' : BORDER}`, color: night ? '#fff' : INK,
    transition: `all .3s ${EASE}`, whiteSpace: 'nowrap',
  };

  if (!identity) {
    return <Link to="/login" style={pill}><User size={15} /> <span className="am-label">Sign in</span></Link>;
  }

  const signOut = () => {
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('tm-auth'));
    setOpen(false);
    navigate('/');
  };
  const items = [
    ...(identity.is_admin ? [{ to: '/2tume/dashboard', icon: LayoutDashboard, label: 'Admin dashboard', hint: 'Warehouses, receipts, members, OTC' }] : []),
    { to: '/membership/apply', icon: BadgeCheck, label: 'My membership' },
    { to: '/otc', icon: Handshake, label: 'OTC market' },
    { to: '/shop?category=saved', icon: Heart, label: 'Saved lots' },
  ];

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu" style={pill}>
        <User size={15} />
        <span className="am-label" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name || 'My account'}</span>
        <ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }} />
      </button>
      {open && (
        <div role="menu" className="am-menu">
          {items.map(({ to, icon: Icon, label, hint }) => (
            <Link key={to} to={to} role="menuitem" className="am-item" onClick={() => setOpen(false)}>
              <Icon size={16} />
              <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
            </Link>
          ))}
          <button type="button" role="menuitem" className="am-item am-out" onClick={signOut}>
            <LogOut size={16} /><span><b>Sign out</b></span>
          </button>
        </div>
      )}
      <style>{`
        .am-menu { position: absolute; right: 0; top: calc(100% + 8px); z-index: 50; width: 250px; background: #fff; border: 1px solid ${BORDER};
          border-radius: 14px; box-shadow: 0 20px 50px rgba(11,27,43,0.18); padding: 6px; animation: amIn .18s ease; }
        .am-item { all: unset; box-sizing: border-box; width: 100%; cursor: pointer; display: flex; align-items: flex-start; gap: 10px;
          padding: 10px 12px; border-radius: 10px; font-family: 'Inter', sans-serif; font-size: 14px; color: ${INK}; }
        .am-item:hover { background: rgba(11,27,43,0.05); }
        .am-item svg { flex-shrink: 0; margin-top: 2px; color: ${MUTED}; display: inline-block; }
        .am-item b { font-weight: 600; display: block; }
        .am-item small { display: block; font-size: 12px; color: ${MUTED}; margin-top: 2px; }
        .am-out { border-top: 1px solid ${BORDER}; border-radius: 0 0 10px 10px; margin-top: 4px; }
        @keyframes amIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
        @media (max-width: 760px) { .am-label { display: none; } }
      `}</style>
    </div>
  );
};

export default AccountMenu;
