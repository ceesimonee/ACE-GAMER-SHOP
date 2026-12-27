import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, ShieldCheck } from 'lucide-react';
import AdminConsole from './features/AdminConsole.jsx';
import ShopDialogs from './features/ShopDialogs.jsx';
import Storefront from './features/Storefront.jsx';
import Brand from './components/Brand.jsx';
import { api, importRowsFromFile } from './lib/api.js';
import { authClient } from './lib/supabase.js';
import { blankCustomer } from './lib/catalog.js';
import { createMonthlyOrdersPdf } from './lib/monthlyReport.js';
import './style.css';

const emptyStore = { games: [], drives: [], addons: [], shipping: [], messengerUrl: '' };

export default function App() {
  const [store, setStore] = useState(emptyStore);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [drive, setDrive] = useState(null);
  const [selected, setSelected] = useState([]);
  const [addonQty, setAddonQty] = useState({});
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All Games');
  const [tier, setTier] = useState('all');
  const [newOnly, setNewOnly] = useState(false);
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [hvOK, setHvOK] = useState(false);
  const [modal, setModal] = useState('');
  const [notice, setNotice] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [customer, setCustomer] = useState(blankCustomer);
  const [order, setOrder] = useState(null);
  const [restoreCode, setRestoreCode] = useState('');
  const [session, setSession] = useState(null);
  const [adminTab, setAdminTab] = useState('games');
  const [adminRows, setAdminRows] = useState([]);
  const [adminOrdersLoading, setAdminOrdersLoading] = useState(false);
  const [adminOrdersError, setAdminOrdersError] = useState('');
  const [editRow, setEditRow] = useState(null);
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  async function reload() {
    setLoading(true);
    try {
      const data = await api('/api/store');
      setStore(data);
      setLoadError('');
      const stored = localStorage.getItem('ags-build');
      if (stored) {
        try {
          const saved = JSON.parse(stored);
          const validIds = new Set(data.games.map(game => game.id));
          setDrive(saved.drive || null);
          setSelected((saved.selected || []).filter(id => validIds.has(id)));
          setAddonQty(saved.addonQty || {});
        } catch { localStorage.removeItem('ags-build'); }
      }
    } catch (error) {
      setLoadError(error.message || 'Could not load the store.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    if (!authClient) return undefined;
    authClient.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = authClient.auth.onAuthStateChange((_event, currentSession) => setSession(currentSession));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!loading && !loadError && !drive && store.drives.length) setModal('drive');
  }, [loading, loadError, drive, store.drives.length]);

  useEffect(() => {
    localStorage.setItem('ags-build', JSON.stringify({ drive, selected, addonQty }));
  }, [drive, selected, addonQty]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  const selectedGames = useMemo(() => store.games.filter(game => selected.includes(game.id)), [selected, store.games]);
  const used = useMemo(() => selectedGames.reduce((sum, game) => sum + Number(game.size_gb), 0), [selectedGames]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const games = store.games.filter(game =>
      (category === 'All Games' || (category === '⚡ HV Games' ? game.is_hv : game.category === category))
      && (!newOnly || game.is_new)
      && (tier === 'all' || game.tier === tier)
      && (`${game.name} ${(game.tags || []).join(' ')}`.toLocaleLowerCase().includes(needle))
    );
    games.sort((left, right) => sort === 'name' ? left.name.localeCompare(right.name)
      : sort === 'z' ? right.name.localeCompare(left.name)
      : sort === 'sizeup' ? Number(left.size_gb) - Number(right.size_gb)
      : Number(right.size_gb) - Number(left.size_gb));
    return games;
  }, [store.games, category, newOnly, tier, query, sort]);
  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const addonsTotal = store.addons.reduce((sum, addon) => sum + Number(addonQty[addon.id] || 0) * Number(addon.price), 0);
  const total = Number(drive?.price || 0) + addonsTotal;
  const canCheckout = Number(drive?.price || 0) > 0;

  function pickDrive(nextDrive) {
    const keep = [];
    let capacity = 0;
    for (const game of selectedGames) {
      if (capacity + Number(game.size_gb) <= Number(nextDrive.usable_gb)) {
        keep.push(game.id);
        capacity += Number(game.size_gb);
      }
    }
    setDrive(nextDrive);
    setSelected(keep);
    setModal('');
    setDrawer(false);
    if (keep.length !== selected.length) setNotice('Games that exceeded the new drive size were removed from your build.');
  }

  function toggleGame(game) {
    if (game.is_hv && !hvOK) { setModal('hv'); return; }
    if (selected.includes(game.id)) { setSelected(current => current.filter(id => id !== game.id)); return; }
    if (!drive) { setModal('drive'); return; }
    if (used + Number(game.size_gb) > Number(drive.usable_gb)) {
      setNotice(`Not enough space for ${game.name}. Choose a larger drive or remove games.`);
      return;
    }
    setSelected(current => [...current, game.id]);
  }

  function selectAll() {
    if (!drive) { setModal('drive'); return; }
    const ids = [...selected];
    let size = used;
    for (const game of filtered) {
      if (!ids.includes(game.id) && size + Number(game.size_gb) <= Number(drive.usable_gb)) {
        ids.push(game.id);
        size += Number(game.size_gb);
      }
    }
    setSelected(ids);
  }

  function updateAddon(addon, delta) {
    const maximum = addon.stock === null ? 20 : Math.min(20, Number(addon.stock));
    setAddonQty(current => ({ ...current, [addon.id]: Math.max(0, Math.min(maximum, Number(current[addon.id] || 0) + delta)) }));
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); setNotice('Copied to clipboard.'); }
    catch { setNotice('Clipboard unavailable. Select and copy the text.'); }
  }

  async function restore() {
    try {
      const result = await api('/api/orders/restore', { method: 'POST', body: JSON.stringify({ code: restoreCode.trim() }) });
      const restoredDrive = store.drives.find(item => item.id === result.order.drive_tier_id)
        || { id: result.order.drive_tier_id, label: result.order.drive_label, usable_gb: result.order.drive_usable_gb, price: 0 };
      setDrive(restoredDrive);
      setSelected(result.gameIds.filter(id => store.games.some(game => game.id === id)));
      setAddonQty(Object.fromEntries(result.addons.map(item => [item.id, item.quantity])));
      setModal('');
      setNotice(`Build restored from ${result.order.code}.`);
    } catch (error) { setNotice(error.message); }
  }

  async function placeOrder(event) {
    event.preventDefault();
    if (submittingRef.current) return;
    const form = event.currentTarget;
    const shippingMethod = form.elements.shipping.value;
    const paymentMethod = form.elements.payment.value;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer, driveTierId: drive?.id, gameIds: selected,
          addons: Object.entries(addonQty).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ id, quantity: Number(quantity) })),
          shippingMethod, paymentMethod }),
      });
      setOrder(result);
      setModal('success');
    } catch (error) { setNotice(error.message); }
    finally { submittingRef.current = false; setSubmitting(false); }
  }

  async function login(event) {
    event.preventDefault();
    setAuthError('');
    try {
      if (!authClient) throw new Error('Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the client environment, then restart.');
      const { data, error } = await authClient.auth.signInWithPassword({ email: event.currentTarget.email.value, password: event.currentTarget.password.value });
      if (error) throw error;
      setSession(data.session);
      setAdmin(true);
      setModal('');
      await loadAdmin('games', data.session);
    } catch (error) { setAuthError(error.message); }
  }

  async function logout() {
    await authClient?.auth.signOut();
    setSession(null);
    setAdmin(false);
    setAdminRows([]);
  }

  async function loadAdmin(tab = adminTab, currentSession = session, options = {}) {
    if (tab === 'orders') { setAdminOrdersLoading(true); setAdminOrdersError(''); setAdminRows([]); }
    try {
      const monthQuery = tab === 'orders' && options.month ? `?month=${encodeURIComponent(options.month)}` : '';
      const rows = await api(`/api/admin/${tab}${monthQuery}`, { headers: { authorization: `Bearer ${currentSession?.access_token || ''}` } });
      setAdminRows(rows);
      setAdminTab(tab);
      return rows;
    } catch (error) {
      if (/unauthorized|not an authorized|sign in required/i.test(error.message)) setAdmin(false);
      if (tab === 'orders') setAdminOrdersError(error.message || 'Could not load orders.');
      setNotice(error.message);
    } finally { if (tab === 'orders') setAdminOrdersLoading(false); }
  }

  async function saveAdmin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const row = Object.fromEntries(form.entries());
    row.enabled = form.has('enabled');
    if (adminTab === 'games') {
      row.size_gb = Number(row.size_gb);
      row.tags = String(row.tags || '').split(',').map(item => item.trim()).filter(Boolean);
      row.is_new = form.has('is_new');
      row.is_hv = form.has('is_hv');
      delete row.enabled;
    }
    if (adminTab === 'drives') { row.total_gb = Number(row.total_gb); row.usable_gb = Number(row.usable_gb); row.price = Number(row.price); }
    if (adminTab === 'addons') { row.price = Number(row.price); row.stock = row.stock === '' ? null : Number(row.stock); }
    try {
      await api(`/api/admin/${adminTab}${editRow?.id ? `/${editRow.id}` : ''}`, {
        method: editRow?.id ? 'PATCH' : 'POST', headers: { authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify(editRow?.id ? row : { row }),
      });
      setEditRow(null);
      await loadAdmin();
      if (adminTab !== 'games') await reload();
    } catch (error) { setNotice(error.message); }
  }

  async function searchGameCovers(term) {
    const data = await api(`/api/admin/covers/search?q=${encodeURIComponent(term)}`, {
      headers: { authorization: `Bearer ${session?.access_token || ''}` },
    });
    return data.results || [];
  }

  async function searchLandscapeCovers(term) {
    const data = await api(`/api/admin/landscape/search?q=${encodeURIComponent(term)}`, {
      headers: { authorization: `Bearer ${session?.access_token || ''}` },
    });
    return data.results || [];
  }

  async function scanBulkGameCovers({ offset = 0, onProgress } = {}) {
    let cursor = Math.max(0, Number(offset) || 0);
    let total = null;
    const scanned = [];
    while (total === null || cursor < total) {
      const batch = await api('/api/admin/covers/bulk-suggest', {
        method: 'POST',
        headers: { authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ offset: cursor, limit: 10 }),
      });
      total = batch.total;
      scanned.push(...(batch.items || []));
      cursor = batch.nextOffset;
      onProgress?.({ done: cursor, total, items: [...scanned], hasMore: batch.hasMore });
      if (!batch.hasMore) break;
      if (!batch.items?.length) throw new Error('The cover scan did not advance. Resume it from the current progress.');
    }
    return scanned;
  }

  async function applyBulkGameCovers(covers) {
    if (!Array.isArray(covers) || !covers.length) return { updated: 0, failed: 0 };
    let updated = 0;
    let failed = 0;
    let skipped = 0;
    for (let index = 0; index < covers.length; index += 100) {
      const result = await api('/api/admin/covers/apply', {
        method: 'POST',
        headers: { authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ covers: covers.slice(index, index + 100) }),
      });
      updated += result.updated || 0;
      failed += result.failed || 0;
      skipped += result.skipped || 0;
    }
    await Promise.all([loadAdmin('games'), reload()]);
    setNotice(`Saved ${updated} game covers${skipped ? `; skipped ${skipped} that already had a cover` : ''}${failed ? `; ${failed} could not be saved` : ''}.`);
    return { updated, failed, skipped };
  }

  async function scanBulkLandscapeArt({ offset = 0, onProgress } = {}) {
    let cursor = Math.max(0, Number(offset) || 0);
    let total = null;
    const scanned = [];
    while (total === null || cursor < total) {
      const batch = await api('/api/admin/landscape/bulk-suggest', {
        method: 'POST', headers: { authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ offset: cursor, limit: 10 }),
      });
      total = batch.total; scanned.push(...(batch.items || [])); cursor = batch.nextOffset;
      onProgress?.({ done: cursor, total, items: [...scanned], hasMore: batch.hasMore });
      if (!batch.hasMore) break;
      if (!batch.items?.length) throw new Error('The landscape scan did not advance. Resume from the current progress.');
    }
    return scanned;
  }

  async function applyBulkLandscapeArt(covers) {
    if (!Array.isArray(covers) || !covers.length) return { updated: 0, failed: 0 };
    let updated=0, failed=0, skipped=0;
    for (let index=0; index<covers.length; index+=100) {
      const result=await api('/api/admin/landscape/apply', {method:'POST',headers:{authorization:`Bearer ${session?.access_token || ''}`},body:JSON.stringify({covers:covers.slice(index,index+100)})});
      updated+=result.updated||0; failed+=result.failed||0; skipped+=result.skipped||0;
    }
    await Promise.all([loadAdmin('games'),reload()]);
    setNotice(`Saved ${updated} landscape game images${skipped?`; skipped ${skipped} already updated`:''}${failed?`; ${failed} could not be saved`:''}.`);
    return {updated,failed,skipped};
  }

  async function deleteAdmin(row) {
    if (!window.confirm(`Delete ${row.name || row.label}?`)) return;
    try {
      await api(`/api/admin/${adminTab}/${row.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${session?.access_token || ''}` } });
      await loadAdmin();
      await reload();
    } catch (error) { setNotice(error.message); }
  }

  async function updateOrderStatus(row, status, month) {
    if (status === 'paid' && !window.confirm(`Mark ${row.code} as paid? Confirm that the shop received the funds first.`)) return;
    if (status === 'cancelled' && !window.confirm(`Cancel order ${row.code}?`)) return;
    try {
      await api(`/api/admin/orders/${row.id}/status`, {
        method: 'PATCH', headers: { authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ status }),
      });
      await loadAdmin('orders', session, { month });
      setNotice(`Order ${row.code} updated to ${status}.`);
    } catch (error) { setNotice(error.message); }
  }

  async function importGames(event) {
    const file = event?.target?.files?.[0];
    if (!file) {
      try {
        const response = await fetch('/catalog/games.json');
        if (!response.ok) throw new Error('Could not read the bundled project catalog.');
        const rows = await response.json();
        const result = await api('/api/admin/games/import', { method: 'POST', headers: { authorization: `Bearer ${session?.access_token || ''}` }, body: JSON.stringify({ rows }) });
        setNotice(`Imported ${result.imported} games from the project catalog.`);
        await Promise.all([loadAdmin('games'), reload()]);
      } catch (error) { setNotice(error.message); }
      return;
    }
    try {
      const rows = await importRowsFromFile(file);
      const result = await api('/api/admin/games/import', { method: 'POST', headers: { authorization: `Bearer ${session?.access_token || ''}` }, body: JSON.stringify({ rows }) });
      setNotice(`Imported ${result.imported} games.`);
      await Promise.all([loadAdmin('games'), reload()]);
    } catch (error) { setNotice(error.message); }
    finally { event.target.value = ''; }
  }

  function exportGames() {
    const file = new Blob([JSON.stringify(adminRows, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = 'ace-gamer-shop-games.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  async function downloadMonthlyReport(month, orders) {
    try {
      await createMonthlyOrdersPdf(month, orders);
      setNotice('Monthly inventory and order PDF downloaded.');
    } catch (error) { setNotice(error.message || 'Could not create the monthly PDF.'); }
  }

  return <>
    <header className="topbar"><Brand onHome={() => { setAdmin(false); setDrawer(false); }}/><div className="top-actions"><button className="utility" onClick={() => setModal('restore')}><ArrowUpDown size={16}/> ENTER CODE</button><button className="utility" onClick={() => session ? (admin ? setAdmin(false) : (setAdmin(true), loadAdmin('games'))) : setModal('login')}><ShieldCheck size={16}/> ADMIN</button></div></header>
    {admin ? <AdminConsole tab={adminTab} rows={adminRows} editRow={editRow} setEditRow={setEditRow} onSearchCovers={searchGameCovers} onSearchLandscapeCovers={searchLandscapeCovers} onBulkSearchCovers={scanBulkGameCovers} onBulkApplyCovers={applyBulkGameCovers} onBulkSearchLandscape={scanBulkLandscapeArt} onBulkApplyLandscape={applyBulkLandscapeArt} onTab={loadAdmin} onSave={saveAdmin} onDelete={deleteAdmin} onImport={importGames} onExport={exportGames} onSignOut={logout} onStatus={updateOrderStatus} onOrdersMonth={month => loadAdmin('orders', session, { month })} ordersLoading={adminOrdersLoading} ordersError={adminOrdersError} onDownloadOrders={downloadMonthlyReport}/> : <Storefront
      store={store} loadError={loadError} reload={reload} query={query} setQuery={setQuery} tier={tier} setTier={setTier} sort={sort} setSort={setSort}
      category={category} setCategory={setCategory} newOnly={newOnly} setNewOnly={setNewOnly} filtered={filtered} page={page} setPage={setPage}
      pageSize={pageSize} totalPages={totalPages} selected={selected} selectedGames={selectedGames} drive={drive} used={used} total={total}
      onToggleGame={toggleGame} onSelectAll={selectAll} onClear={() => setSelected([])} onRemove={id => setSelected(current => current.filter(item => item !== id))}
      addonQty={addonQty} onAddonQty={updateAddon} onChooseDrive={() => setModal('drive')} onCheckout={() => { setDrawer(false); setModal('checkout'); }}
      onOpenDrawer={() => setDrawer(true)} drawer={drawer} onCloseDrawer={() => setDrawer(false)} onRequireHv={() => hvOK ? (setCategory('⚡ HV Games'), setPage(1)) : setModal('hv')} canCheckout={canCheckout}
    />}
    <ShopDialogs modal={modal} setModal={setModal} store={store} drive={drive} onPickDrive={pickDrive}
      onAcceptHv={() => { setHvOK(true); setCategory('⚡ HV Games'); setPage(1); setModal(''); }}
      restoreCode={restoreCode} setRestoreCode={setRestoreCode} onRestore={restore} onLogin={login} authError={authError}
      customer={customer} setCustomer={setCustomer} selected={selected} total={total} onPlaceOrder={placeOrder} canCheckout={canCheckout}
      order={order} onCopy={copy} notice={notice} submitting={submitting}/>
  </>;
}
