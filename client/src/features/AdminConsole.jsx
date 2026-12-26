import { Download, LogOut, PackagePlus, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import Field from '../components/Field.jsx';
import { categories, money } from '../lib/catalog.js';
import AdminOrders from './AdminOrders.jsx';
import './CoverSearch.css';

const tabs = [['games', '🎮 Games'], ['drives', '💾 Drives'], ['addons', '🛒 Add-ons'], ['shipping', '🚚 Shipping'], ['orders', '📦 Orders']];

export default function AdminConsole({ tab, rows, editRow, setEditRow, onSearchCovers, onTab, onSave, onDelete, onImport, onExport, onSignOut, onStatus, onOrdersMonth, ordersLoading, ordersError, onDownloadOrders }) {
  const [gameSearch, setGameSearch] = useState('');
  const [appliedGameSearch, setAppliedGameSearch] = useState('');
  const [coverQuery, setCoverQuery] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverResults, setCoverResults] = useState([]);
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverError, setCoverError] = useState('');
  useEffect(() => {
    setCoverUrl(editRow?.image_url || '');
    setCoverQuery(editRow?.name || '');
    setCoverResults([]);
    setCoverError('');
  }, [editRow]);
  const normalizedGameSearch = appliedGameSearch.trim().toLocaleLowerCase();
  const visibleRows = tab === 'games' && normalizedGameSearch
    ? rows.filter(row => [row.name, row.category, row.tier, ...(row.tags || [])].filter(Boolean).join(' ').toLocaleLowerCase().includes(normalizedGameSearch))
    : rows;

  return <main className="admin-page">
    <div className="page-head"><div><div className="eyebrow">SHOP OPERATIONS / AUTHORIZED</div><h1>Admin console</h1></div><button className="outline" onClick={onSignOut}><LogOut size={16}/> Sign out</button></div>
    <div className="admin-tabs">{tabs.map(([key, label]) => <button className={tab === key ? 'active' : ''} key={key} onClick={() => onTab(key)}>{label}</button>)}</div>
    <section className="admin-card"><div className="admin-list-head"><div><h2>{tab[0].toUpperCase() + tab.slice(1)}</h2><p>{tab === 'orders' ? 'Review customer requests and update their progress.' : 'Changes are saved to Supabase immediately.'}</p></div>
      <div className="admin-actions">{tab === 'games' && <><button className="outline" onClick={onImport}><PackagePlus size={15}/> Import project list</button><label className="outline file-btn"><Upload size={15}/> Import JSON<input type="file" accept=".json,application/json" onChange={onImport}/></label><button className="outline" onClick={onExport}><Download size={15}/> Export JSON</button></>}
        {tab !== 'orders' && <button className="primary small" onClick={() => setEditRow({})}><Plus size={16}/> Add</button>}</div></div>
      {tab === 'orders' ? <AdminOrders orders={rows} onStatus={onStatus} onMonthChange={onOrdersMonth} loading={ordersLoading} error={ordersError} onDownloadPdf={onDownloadOrders}/> : <>
        {tab === 'games' && <form className="admin-game-search-row" role="search" onSubmit={event => { event.preventDefault(); setAppliedGameSearch(gameSearch); }}><label className="admin-game-search"><Search size={17} aria-hidden="true"/><input type="search" value={gameSearch} onChange={event => setGameSearch(event.target.value)} placeholder="Search games by title, category, tier, or tag" aria-label="Search games by title, category, tier, or tag"/></label><button className="outline admin-game-search-button" type="submit"><Search size={15}/> Search</button>{normalizedGameSearch && <button className="outline admin-game-clear" type="button" onClick={() => { setGameSearch(''); setAppliedGameSearch(''); }}>Clear</button>}<span className="admin-game-count" aria-live="polite">{normalizedGameSearch ? `${visibleRows.length} of ${rows.length} games` : `${rows.length} games`}</span></form>}
        <div className="admin-table">{visibleRows.map(row => <div className="admin-row" key={row.id}><div><b>{row.name || row.label}</b><small>{tab === 'games' ? `${row.size_gb} GB · ${row.category} · ${row.tier}` : tab === 'drives' ? `${row.usable_gb}GB usable · ${money(row.price)}` : tab === 'addons' ? `${money(row.price)} · Stock ${row.stock ?? '∞'}` : row.enabled ? 'Enabled' : 'Disabled'}</small></div><div className="row-actions"><button className="icon-btn" onClick={() => setEditRow(row)} aria-label={`Edit ${row.name || row.label}`}><Pencil size={16}/></button><button className="icon-btn danger" onClick={() => onDelete(row)} aria-label={`Delete ${row.name || row.label}`}><Trash2 size={16}/></button></div></div>)}{!visibleRows.length && <div className="empty">{normalizedGameSearch ? 'No games match your search.' : 'No records yet.'}</div>}</div>
      </>}
    </section>
    {editRow && tab !== 'orders' && <div className="modal-backdrop"><form className="modal admin-form" onSubmit={onSave}>
      <button type="button" className="close" onClick={() => setEditRow(null)} aria-label="Close"><X/></button><div className="eyebrow">ADMIN / {editRow.id ? 'EDIT' : 'CREATE'}</div><h2>{editRow.id ? 'Edit' : 'Add'} {tab === 'addons' ? 'add-on' : tab.slice(0, -1)}</h2>
      {tab === 'games' ? <><Field name="name" label="Game title" required defaultValue={editRow.name}/><div className="form-grid"><Field name="size_gb" label="Size (GB)" type="number" min="0.1" step="0.1" required defaultValue={editRow.size_gb}/><label className="field">Category<select name="category" defaultValue={editRow.category || categories[2]}>{categories.filter(x => x !== 'All Games' && x !== '⚡ HV Games').map(x => <option key={x}>{x}</option>)}</select></label></div><div className="form-grid"><label className="field">Hardware tier<select name="tier" defaultValue={editRow.tier || 'medium'}><option value="light">LOW</option><option value="medium">MID</option><option value="high">HIGH</option></select></label><Field name="tags" label="Tags (comma-separated)" defaultValue={(editRow.tags || []).join(', ')}/></div><label className="field">Cover image URL<input name="image_url" type="url" value={coverUrl} onChange={event => setCoverUrl(event.target.value)} placeholder="Choose a cover below or paste an image URL"/></label><div className="cover-search-tools"><input value={coverQuery} onChange={event => setCoverQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); document.getElementById('search-game-covers')?.click(); } }} aria-label="Search cover art" placeholder="Search SteamGridDB artwork"/><button id="search-game-covers" className="outline" type="button" disabled={coverLoading || coverQuery.trim().length < 2} onClick={async () => { setCoverLoading(true); setCoverError(''); setCoverResults([]); try { const result = await onSearchCovers(coverQuery.trim()); setCoverResults(result); if (!result.length) setCoverError('No portrait covers found. Try a shorter or alternate title.'); } catch (error) { setCoverError(error.message || 'Cover search failed.'); } finally { setCoverLoading(false); } }}>{coverLoading ? 'Searching…' : 'Find covers'}</button></div>{coverError && <p className="cover-search-message" role="status">{coverError}</p>}{coverResults.length > 0 && <div className="cover-results" aria-label="Cover search results">{coverResults.map((result, index) => <button key={`${result.url}-${index}`} type="button" className={`cover-result ${coverUrl === result.url ? 'selected' : ''}`} onClick={() => setCoverUrl(result.url)} title={`Use cover for ${result.gameName}`}><img src={result.url} alt={`${result.gameName} cover option`} loading="lazy"/><span>{result.gameName}</span></button>)}</div>}<p className="cover-search-note">Choose the correct game artwork, then save. The cover URL is stored with this game.</p><div className="checkline"><label><input type="checkbox" name="is_new" defaultChecked={editRow.is_new}/> New release</label><label><input type="checkbox" name="is_hv" defaultChecked={editRow.is_hv}/> HV game</label></div></>
        : tab === 'drives' ? <><Field name="label" label="Drive label" required defaultValue={editRow.label}/><div className="form-grid"><Field name="total_gb" label="Total GB" type="number" min="1" required defaultValue={editRow.total_gb}/><Field name="usable_gb" label="Usable GB" type="number" min="1" required defaultValue={editRow.usable_gb}/></div><Field name="price" label="Price (₱)" type="number" min="0" required defaultValue={editRow.price}/><label className="checkline"><input name="enabled" type="checkbox" defaultChecked={editRow.enabled !== false}/> Enabled</label></>
        : tab === 'addons' ? <><Field name="name" label="Add-on name" required defaultValue={editRow.name}/><div className="form-grid"><Field name="price" label="Price (₱)" type="number" min="0" required defaultValue={editRow.price}/><Field name="stock" label="Stock (blank = unlimited)" type="number" min="0" defaultValue={editRow.stock ?? ''}/></div><label className="checkline"><input name="enabled" type="checkbox" defaultChecked={editRow.enabled !== false}/> Enabled</label></>
        : <><Field name="name" label="Shipping method" required defaultValue={editRow.name}/><label className="checkline"><input name="enabled" type="checkbox" defaultChecked={editRow.enabled !== false}/> Enabled</label></>}
      <button className="primary full">Save to Supabase</button>
    </form></div>}
  </main>;
}
