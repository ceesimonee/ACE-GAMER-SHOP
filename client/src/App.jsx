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
const STORE_CACHE_KEY = 'ags-store-cache-v2';

function readStoreCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(STORE_CACHE_KEY) || 'null');
    const data = cached?.data;
    if (!data || !Array.isArray(data.games) || !Array.isArray(data.drives)
      || !Array.isArray(data.addons) || !Array.isArray(data.shipping)) return null;
    return data;
  } catch { return null; }
}

function writeStoreCache(data) {
  try { localStorage.setItem(STORE_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data })); }
  catch { /* The live store still works when browser storage is unavailable. */ }
}

export default function App() {
  const [store, setStore] = useState(emptyStore);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [catalogReady, setCatalogReady] = useState(false);
  const [configReady, setConfigReady] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [configError, setConfigError] = useState('');
  const liveCatalogRef = useRef(false);
  const savedBuildRef = useRef(undefined);
  if (savedBuildRef.current === undefined) {
    try { savedBuildRef.current = JSON.parse(localStorage.getItem('ags-build') || 'null'); }
    catch { savedBuildRef.current = null; }
  }
  const [drive, setDrive] = useState(null);
  const [selected, setSelected] = useState([]);
  const [addonQty, setAddonQty] = useState({});
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All Games');
  const [tier, setTier] = useState('all');
  const [newOnly, setNewOnly] = useState(false);
  const [popularOnly, setPopularOnly] = useState(false);
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState('');
  const drivePickerOpenedRef = useRef(false);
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
    const cached = readStoreCache();
    if (cached && !catalogReady && !configReady) {
      // Returning visitors can browse the last successful snapshot immediately.
      setStore(cached);
      setCatalogReady(true);
      setConfigReady(true);
      liveCatalogRef.current = true;
      setLoading(false);
      const saved = savedBuildRef.current;
      if (saved) {
        const validIds = new Set(cached.games.map(game => game.id));
        setSelected((saved.selected || []).filter(id => validIds.has(id)));
        setAddonQty(saved.addonQty || {});
        setDrive(saved.drive ? (cached.drives.find(item => item.id === saved.drive.id) || saved.drive) : null);
      }
    }
    setLoadError('');
    setCatalogError('');
    setConfigError('');

    // Fetch the live game records separately from configuration. The catalog can
    // become interactive as soon as its own query finishes instead of waiting
    // for drive, add-on, and shipping queries to finish too.
    const gamesTask = api('/api/store/games').then(data => {
      const games = Array.isArray(data.games) ? data.games : [];
      liveCatalogRef.current = true;
      setStore(current => ({ ...current, games }));
      setCatalogReady(true);
      setCatalogError('');
      const saved = savedBuildRef.current;
      if (saved) {
        const validIds = new Set(games.map(game => game.id));
        setSelected((saved.selected || []).filter(id => validIds.has(id)));
        setAddonQty(saved.addonQty || {});
        if (saved.drive) setDrive(saved.drive);
      }
    }).catch(error => {
      setCatalogError(cached ? `Live catalog refresh failed. Showing saved data. ${error.message || ''}` : (error.message || 'Could not sync the live game catalog.'));
      setLoadError(error.message || 'Could not load the store.');
    });

    const configTask = api('/api/store/config').then(data => {
      setStore(current => ({ ...current, ...data }));
      setConfigReady(true);
      setConfigError('');
      setDrive(current => current ? (data.drives.find(item => item.id === current.id) || current) : current);
      const saved = savedBuildRef.current;
      if (saved?.drive) setDrive(data.drives.find(item => item.id === saved.drive.id) || null);
    }).catch(error => {
      setConfigError(cached ? `Live settings refresh failed. Showing saved settings. ${error.message || ''}` : (error.message || 'Could not load drive and store options.'));
    });

    await Promise.allSettled([gamesTask, configTask]);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    // This small, same-origin catalog lets first-time visitors browse before
    // the live database request completes. It is replaced by authoritative
    // Supabase rows as soon as the game query succeeds.
    fetch('/catalog/games.json', { cache: 'force-cache' }).then(response => {
      if (!response.ok) throw new Error(`Catalog file unavailable (${response.status}).`);
      return response.json();
    }).then(rows => {
      if (!active || liveCatalogRef.current || !Array.isArray(rows)) return;
      const previewGames = rows.map(game => ({
        ...game,
        id: `preview:${String(game.name || '').toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        tier: ({ low: 'light', mid: 'medium', medium: 'medium', light: 'light', high: 'high' })[String(game.tier || '').toLowerCase()] || game.tier || 'medium',
        is_preview: true,
      }));
      setStore(current => liveCatalogRef.current ? current : ({ ...current, games: previewGames }));
    }).catch(error => {
      if (active && !liveCatalogRef.current) setCatalogError(error.message || 'Could not load the catalog preview.');
    });

    reload();
    if (!authClient) return () => { active = false; };
    authClient.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = authClient.auth.onAuthStateChange((_event, currentSession) => setSession(currentSession));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    // Show the drive picker once on every fresh page load, including when a
    // previous build restored a drive choice. This keeps the required startup
    // step visible while preserving the saved selection as the chosen option.
    if (drivePickerOpenedRef.current) return;
    if (configReady && store.drives.length > 0) {
      drivePickerOpenedRef.current = true;
      setModal('drive');
    }
  }, [configReady, store.drives.length]);

  useEffect(() => {
    // Persist the latest successful live snapshot for returning visitors.
    if (catalogReady && configReady && store.games.length) writeStoreCache(store);
  }, [catalogReady, configReady, store]);

  useEffect(() => {
    // Do not overwrite a returning visitor's saved build until both live data
    // sources have hydrated and the saved IDs can be validated.
    if (!catalogReady || !configReady) return;
    localStorage.setItem('ags-build', JSON.stringify({ drive, selected, addonQty }));
  }, [catalogReady, configReady, drive, selected, addonQty]);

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
      (category === 'All Games' || game.category === category)
      && (!newOnly || game.is_new)
      && (!popularOnly || game.is_popular)
      && (tier === 'all' || game.tier === tier)
      && (`${game.name} ${(game.tags || []).join(' ')}`.toLocaleLowerCase().includes(needle))
    );
    games.sort((left, right) => sort === 'name' ? left.name.localeCompare(right.name)
      : sort === 'z' ? right.name.localeCompare(left.name)
      : sort === 'sizeup' ? Number(left.size_gb) - Number(right.size_gb)
      : Number(right.size_gb) - Number(left.size_gb));
    return games;
  }, [store.games, category, newOnly, popularOnly, tier, query, sort]);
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
    if (!catalogReady || game.is_preview) { setNotice('Syncing the live game catalog. Please try adding this game in a moment.'); return; }
    if (selected.includes(game.id)) { setSelected(current => current.filter(id => id !== game.id)); return; }
    if (!drive) {
      if (!configReady) { setNotice('Drive options are still loading. Please try again shortly.'); return; }
      setModal('drive'); return;
    }
    if (used + Number(game.size_gb) > Number(drive.usable_gb)) {
      setNotice(`Not enough space for ${game.name}. Choose a larger drive or remove games.`);
      return;
    }
    setSelected(current => [...current, game.id]);
  }

  function selectAll() {
    if (!catalogReady) { setNotice('The live game catalog is still syncing. Please try again in a moment.'); return; }
    if (!drive) {
      if (!configReady) { setNotice('Drive options are still loading. Please try again shortly.'); return; }
      setModal('drive'); return;
    }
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
      row.is_popular = form.has('is_popular');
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

  async function deleteAdmin(row) {
    if (!window.confirm(`Delete ${row.name || row.label}?`)) return;
    try {
      await api(`/api/admin/${adminTab}/${row.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${session?.access_token || ''}` } });
      await loadAdmin();
      await reload();
    } catch (error) { setNotice(error.message); }
  }

  async function deleteOrder(row, month) {
    const label = row.code || row.id;
    if (!window.confirm(`Permanently delete order ${label} for ${row.customer_name || 'this customer'}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/orders/${row.id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${session?.access_token || ''}` },
      });
      await loadAdmin('orders', session, { month });
      setNotice(`Order ${label} was deleted.`);
    } catch (error) {
      setNotice(`Could not delete order ${label}: ${error.message}`);
    }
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
    {admin ? <AdminConsole tab={adminTab} rows={adminRows} editRow={editRow} setEditRow={setEditRow} onSearchCovers={searchGameCovers} onSearchLandscapeCovers={searchLandscapeCovers} onBulkSearchCovers={scanBulkGameCovers} onBulkApplyCovers={applyBulkGameCovers} onTab={loadAdmin} onSave={saveAdmin} onDelete={deleteAdmin} onImport={importGames} onExport={exportGames} onSignOut={logout} onStatus={updateOrderStatus} onDeleteOrder={deleteOrder} onOrdersMonth={month => loadAdmin('orders', session, { month })} ordersLoading={adminOrdersLoading} ordersError={adminOrdersError} onDownloadOrders={downloadMonthlyReport}/> : <Storefront
      store={store} loadError={loadError} catalogReady={catalogReady} configReady={configReady} catalogError={catalogError} configError={configError} reload={reload} query={query} setQuery={setQuery} tier={tier} setTier={setTier} sort={sort} setSort={setSort}
      category={category} setCategory={setCategory} newOnly={newOnly} setNewOnly={setNewOnly} popularOnly={popularOnly} setPopularOnly={setPopularOnly} filtered={filtered} page={page} setPage={setPage}
      pageSize={pageSize} totalPages={totalPages} selected={selected} selectedGames={selectedGames} drive={drive} used={used} total={total}
      onToggleGame={toggleGame} onSelectAll={selectAll} onClear={() => setSelected([])} onRemove={id => setSelected(current => current.filter(item => item !== id))}
      addonQty={addonQty} onAddonQty={updateAddon} onCheckout={() => { setDrawer(false); setModal('checkout'); }}
      onOpenDrawer={() => setDrawer(true)} drawer={drawer} onCloseDrawer={() => setDrawer(false)} canCheckout={canCheckout}
      onChooseDrive={() => { if (!configReady) { setNotice('Drive options are still loading. Please try again shortly.'); return; } setModal('drive'); }}
    />}
    <ShopDialogs modal={modal} setModal={setModal} store={store} drive={drive} onPickDrive={pickDrive}
      restoreCode={restoreCode} setRestoreCode={setRestoreCode} onRestore={restore} onLogin={login} authError={authError}
      customer={customer} setCustomer={setCustomer} selected={selected} total={total} onPlaceOrder={placeOrder} canCheckout={canCheckout}
      order={order} onCopy={copy} notice={notice} submitting={submitting}/>
  </>;
}
