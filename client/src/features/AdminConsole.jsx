import { CheckCircle2, Download, Image as ImageIcon, LogOut, PackagePlus, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import Field from '../components/Field.jsx';
import { categories, money } from '../lib/catalog.js';
import AdminOrders from './AdminOrders.jsx';
import './CoverSearch.css';

const tabs = [['games', '🎮 Games'], ['drives', '💾 Drives'], ['addons', '🛒 Add-ons'], ['shipping', '🚚 Shipping'], ['orders', '📦 Orders']];

export default function AdminConsole({ tab, rows, editRow, setEditRow, onSearchCovers, onSearchLandscapeCovers, onBulkSearchCovers, onBulkApplyCovers, onBulkSearchLandscape, onBulkApplyLandscape, onTab, onSave, onDelete, onImport, onExport, onSignOut, onStatus, onOrdersMonth, ordersLoading, ordersError, onDownloadOrders }) {
  const [gameSearch, setGameSearch] = useState('');
  const [appliedGameSearch, setAppliedGameSearch] = useState('');
  const [coverQuery, setCoverQuery] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [landscapeUrl, setLandscapeUrl] = useState('');
  const [landscapeQuery, setLandscapeQuery] = useState('');
  const [landscapeCoverResults, setLandscapeCoverResults] = useState([]);
  const [landscapeCoverLoading, setLandscapeCoverLoading] = useState(false);
  const [landscapeCoverError, setLandscapeCoverError] = useState('');
  const [coverResults, setCoverResults] = useState([]);
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverError, setCoverError] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 });
  const [bulkResults, setBulkResults] = useState([]);
  const [bulkSelected, setBulkSelected] = useState([]);
  const [bulkError, setBulkError] = useState('');
  const [landscapeOpen, setLandscapeOpen] = useState(false);
  const [landscapeBusy, setLandscapeBusy] = useState(false);
  const [landscapeSaving, setLandscapeSaving] = useState(false);
  const [landscapeProgress, setLandscapeProgress] = useState({done:0,total:0});
  const [landscapeResults, setLandscapeResults] = useState([]);
  const [landscapeSelected, setLandscapeSelected] = useState([]);
  const [landscapeError, setLandscapeError] = useState('');
  useEffect(() => {
    setCoverUrl(editRow?.image_url || '');
    setLandscapeUrl(editRow?.landscape_image_url || '');
    setCoverQuery(editRow?.name || '');
    setLandscapeQuery(editRow?.name || '');
    setLandscapeCoverResults([]);
    setLandscapeCoverError('');
    setCoverResults([]);
    setCoverError('');
  }, [editRow]);
  const normalizedGameSearch = appliedGameSearch.trim().toLocaleLowerCase();
  const visibleRows = tab === 'games' && normalizedGameSearch
    ? rows.filter(row => [row.name, row.category, row.tier, ...(row.tags || [])].filter(Boolean).join(' ').toLocaleLowerCase().includes(normalizedGameSearch))
    : rows;

  async function runBulkCoverScan() {
    setBulkBusy(true);
    setBulkError('');
    const startOffset = bulkProgress.done;
    try {
      await onBulkSearchCovers({
        offset: startOffset,
        onProgress: progress => {
          setBulkProgress({ done: progress.done, total: progress.total });
          setBulkResults(existing => {
            const merged = new Map(existing.map(item => [item.id, item]));
            for (const item of progress.items || []) merged.set(item.id, item);
            return [...merged.values()];
          });
          setBulkSelected(existing => {
            const selected = new Set(existing);
            for (const item of progress.items || []) if (item.status === 'exact' && item.url) selected.add(item.id);
            return [...selected];
          });
        },
      });
    } catch (error) {
      setBulkError(error.message || 'The cover scan stopped. You can resume from the saved progress.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function saveBulkCoverSelection() {
    const selected = bulkResults.filter(item => bulkSelected.includes(item.id) && item.url && !item.saved);
    if (!selected.length) return;
    if (!window.confirm(`Save ${selected.length} selected game covers to Supabase? Alias matches are included only because you selected them.`)) return;
    setBulkSaving(true);
    setBulkError('');
    try {
      const result = await onBulkApplyCovers(selected.map(({ id, url }) => ({ id, url })));
      setBulkResults(existing => existing.map(item => selected.some(saved => saved.id === item.id) ? { ...item, saved: true } : item));
      setBulkSelected([]);
      if (result.failed) setBulkError(`${result.failed} cover(s) could not be saved. Check the server logs and retry those games individually.`);
    } catch (error) {
      setBulkError(error.message || 'Could not save the selected covers.');
    } finally {
      setBulkSaving(false);
    }
  }

  async function runLandscapeScan() {
    setLandscapeBusy(true); setLandscapeError('');
    try {
      await onBulkSearchLandscape({offset:landscapeProgress.done,onProgress:progress=>{
        setLandscapeProgress({done:progress.done,total:progress.total});
        setLandscapeResults(existing=>{const merged=new Map(existing.map(item=>[item.id,item]));for(const item of progress.items||[])merged.set(item.id,item);return [...merged.values()];});
        setLandscapeSelected(existing=>{const selected=new Set(existing);for(const item of progress.items||[])if(item.status==='exact'&&item.url)selected.add(item.id);return [...selected];});
      }});
    } catch(error) { setLandscapeError(error.message||'Landscape scan stopped. You can resume it.'); }
    finally { setLandscapeBusy(false); }
  }
  async function saveLandscapeSelection() {
    const selected=landscapeResults.filter(item=>landscapeSelected.includes(item.id)&&item.url&&!item.saved);
    if(!selected.length)return;
    if(!window.confirm(`Save ${selected.length} landscape HD images to Supabase?`))return;
    setLandscapeSaving(true);setLandscapeError('');
    try { const result=await onBulkApplyLandscape(selected.map(({id,url})=>({id,url})));setLandscapeResults(existing=>existing.map(item=>selected.some(saved=>saved.id===item.id)?{...item,saved:true}:item));setLandscapeSelected([]);if(result.failed)setLandscapeError(`${result.failed} image(s) could not be saved.`); }
    catch(error){setLandscapeError(error.message||'Could not save the selected landscape images.');}
    finally{setLandscapeSaving(false);}
  }
  const landscapeExactCount=landscapeResults.filter(item=>item.status==='exact'&&item.url).length;
  const landscapeMissingCount=landscapeResults.filter(item=>['unmatched','ambiguous','no-art'].includes(item.status)).length;

  const bulkExactCount = bulkResults.filter(item => item.status === 'exact' && item.url).length;
  const bulkAliasCount = bulkResults.filter(item => item.status === 'alias-review' && item.url).length;
  const bulkUnmatchedCount = bulkResults.filter(item => ['unmatched', 'ambiguous', 'no-cover', 'alias-not-found'].includes(item.status)).length;

  return <main className="admin-page">
    <div className="page-head"><div><div className="eyebrow">SHOP OPERATIONS / AUTHORIZED</div><h1>Admin console</h1></div><button className="outline" onClick={onSignOut}><LogOut size={16}/> Sign out</button></div>
    <div className="admin-tabs">{tabs.map(([key, label]) => <button className={tab === key ? 'active' : ''} key={key} onClick={() => onTab(key)}>{label}</button>)}</div>
    <section className="admin-card"><div className="admin-list-head"><div><h2>{tab[0].toUpperCase() + tab.slice(1)}</h2><p>{tab === 'orders' ? 'Review customer requests and update their progress.' : 'Changes are saved to Supabase immediately.'}</p></div>
      <div className="admin-actions">{tab === 'games' && <><button className="outline" onClick={onImport}><PackagePlus size={15}/> Import project list</button><label className="outline file-btn"><Upload size={15}/> Import JSON<input type="file" accept=".json,application/json" onChange={onImport}/></label><button className="outline" onClick={onExport}><Download size={15}/> Export JSON</button><button className="outline" onClick={() => setBulkOpen(open => !open)} aria-expanded={bulkOpen}><ImageIcon size={15}/> Bulk cover finder</button><button className="outline" onClick={() => setLandscapeOpen(open => !open)} aria-expanded={landscapeOpen}><ImageIcon size={15}/> Bulk landscape finder</button></>}
        {tab !== 'orders' && <button className="primary small" onClick={() => setEditRow({})}><Plus size={16}/> Add</button>}</div></div>
      {tab === 'orders' ? <AdminOrders orders={rows} onStatus={onStatus} onMonthChange={onOrdersMonth} loading={ordersLoading} error={ordersError} onDownloadPdf={onDownloadOrders}/> : <>
        {tab === 'games' && <form className="admin-game-search-row" role="search" onSubmit={event => { event.preventDefault(); setAppliedGameSearch(gameSearch); }}><label className="admin-game-search"><Search size={17} aria-hidden="true"/><input type="search" value={gameSearch} onChange={event => setGameSearch(event.target.value)} placeholder="Search games by title, category, tier, or tag" aria-label="Search games by title, category, tier, or tag"/></label><button className="outline admin-game-search-button" type="submit"><Search size={15}/> Search</button>{normalizedGameSearch && <button className="outline admin-game-clear" type="button" onClick={() => { setGameSearch(''); setAppliedGameSearch(''); }}>Clear</button>}<span className="admin-game-count" aria-live="polite">{normalizedGameSearch ? `${visibleRows.length} of ${rows.length} games` : `${rows.length} games`}</span></form>}
        {tab === 'games' && landscapeOpen && <section className="bulk-cover-panel" aria-label="Bulk landscape artwork finder">
          <div className="bulk-cover-head"><div><b>SteamGridDB · Bulk landscape HD finder</b><p>Finds wide landscape artwork for every catalog game, including titles already using portrait covers. Exact title matches are preselected; existing landscape images are never overwritten.</p></div><div className="bulk-cover-actions"><button className="outline" type="button" onClick={()=>{setLandscapeResults([]);setLandscapeSelected([]);setLandscapeProgress({done:0,total:0});setLandscapeError('');}} disabled={landscapeBusy||landscapeSaving}>Reset</button><button className="primary small" type="button" onClick={runLandscapeScan} disabled={landscapeBusy||landscapeSaving||(landscapeProgress.total>0&&landscapeProgress.done>=landscapeProgress.total)}>{landscapeBusy?'Scanning…':landscapeProgress.done?'Resume scan':'Scan all games'}</button></div></div>
          {landscapeProgress.total>0&&<div className="bulk-cover-progress"><progress max={landscapeProgress.total} value={landscapeProgress.done}/><span>{landscapeProgress.done} / {landscapeProgress.total} checked · {landscapeExactCount} exact · {landscapeMissingCount} need review</span></div>}
          {landscapeError&&<p className="cover-search-message" role="alert">{landscapeError}</p>}
          {landscapeResults.some(item=>item.url)&&<><div className="bulk-cover-summary"><span>{landscapeExactCount} exact matches · {landscapeMissingCount} unmatched / ambiguous</span><button className="primary small" type="button" onClick={saveLandscapeSelection} disabled={landscapeBusy||landscapeSaving||!landscapeSelected.length}>{landscapeSaving?'Saving…':`Save ${landscapeSelected.length} selected`}</button></div><div className="bulk-cover-results landscape-cover-results">{landscapeResults.filter(item=>item.url).map(item=><label className={`bulk-cover-item ${item.saved?'saved':''}`} key={item.id}><input type="checkbox" checked={landscapeSelected.includes(item.id)} disabled={item.saved||landscapeSaving||landscapeBusy} onChange={event=>setLandscapeSelected(existing=>event.target.checked?[...existing,item.id]:existing.filter(id=>id!==item.id))}/><img src={item.url} alt={`${item.name} landscape artwork`} loading="lazy"/><span className="bulk-cover-name"><b>{item.name}</b><small>{item.matchedName}</small><em>Landscape artwork · {item.width} × {item.height}</em></span>{item.saved&&<CheckCircle2 size={16}/>}</label>)}</div></>}
          {landscapeProgress.total>0&&landscapeProgress.done>=landscapeProgress.total&&<p className="cover-search-note">Scan complete. Titles without an exact landscape match remain unchanged. You can search those manually later.</p>}
          {!landscapeResults.length&&!landscapeBusy&&<p className="cover-search-note">This stores landscape artwork separately from portrait covers, so the Game List and configuration thumbnails stay portrait while the featured/random carousel uses wide images.</p>}
        </section>}
        {tab === 'games' && bulkOpen && <section className="bulk-cover-panel" aria-label="Bulk game cover finder">
          <div className="bulk-cover-head"><div><b>SteamGridDB · Bulk cover finder</b><p>Scan games that still use YouTube thumbnails. Exact title matches are preselected; abbreviated/alias matches need your review.</p></div><div className="bulk-cover-actions"><button className="outline" type="button" onClick={() => { setBulkResults([]); setBulkSelected([]); setBulkProgress({ done: 0, total: 0 }); setBulkError(''); }} disabled={bulkBusy || bulkSaving}>Reset</button><button className="primary small" type="button" onClick={runBulkCoverScan} disabled={bulkBusy || bulkSaving || (bulkProgress.total > 0 && bulkProgress.done >= bulkProgress.total)}>{bulkBusy ? 'Scanning…' : bulkProgress.done ? 'Resume scan' : 'Scan catalog'}</button></div></div>
          {bulkProgress.total > 0 && <div className="bulk-cover-progress"><progress max={bulkProgress.total} value={bulkProgress.done}/><span>{bulkProgress.done} / {bulkProgress.total} checked · {bulkExactCount} exact · {bulkAliasCount} alias review</span></div>}
          {bulkError && <p className="cover-search-message" role="alert">{bulkError}</p>}
          {bulkResults.some(item => item.url) && <><div className="bulk-cover-summary"><span>{bulkExactCount} exact matches · {bulkAliasCount} alias matches to review · {bulkUnmatchedCount} unmatched</span><button className="primary small" type="button" onClick={saveBulkCoverSelection} disabled={bulkBusy || bulkSaving || !bulkSelected.length}>{bulkSaving ? 'Saving…' : `Save ${bulkSelected.length} selected`}</button></div><div className="bulk-cover-results">{bulkResults.filter(item => item.url).map(item => <label className={`bulk-cover-item ${item.saved ? 'saved' : ''}`} key={item.id}><input type="checkbox" checked={bulkSelected.includes(item.id)} disabled={item.saved || bulkSaving || bulkBusy} onChange={event => setBulkSelected(existing => event.target.checked ? [...existing, item.id] : existing.filter(id => id !== item.id))}/><img src={item.url} alt={`${item.name} cover suggestion`} loading="lazy"/><span className="bulk-cover-name"><b>{item.name}</b><small>{item.matchedName}</small><em>{item.status === 'exact' ? 'Exact title match' : item.status === 'alias-review' ? 'Review alias / edition' : 'Suggested match'}</em></span>{item.saved && <CheckCircle2 size={16}/>}</label>)}</div></>}
          {bulkProgress.total > 0 && bulkProgress.done >= bulkProgress.total && <p className="cover-search-note">Scan complete. Titles without an exact match are left unchanged; use the individual “Find covers” tool to search those editions manually.</p>}
          {!bulkResults.length && !bulkBusy && <p className="cover-search-note">The scan checks your Supabase games table. It does not replace covers until you select and save suggestions.</p>}
        </section>}
        <div className="admin-table">{visibleRows.map(row => <div className="admin-row" key={row.id}><div><b>{row.name || row.label}</b><small>{tab === 'games' ? `${row.size_gb} GB · ${row.category} · ${row.tier}` : tab === 'drives' ? `${row.usable_gb}GB usable · ${money(row.price)}` : tab === 'addons' ? `${money(row.price)} · Stock ${row.stock ?? '∞'}` : row.enabled ? 'Enabled' : 'Disabled'}</small></div><div className="row-actions"><button className="icon-btn" onClick={() => setEditRow(row)} aria-label={`Edit ${row.name || row.label}`}><Pencil size={16}/></button><button className="icon-btn danger" onClick={() => onDelete(row)} aria-label={`Delete ${row.name || row.label}`}><Trash2 size={16}/></button></div></div>)}{!visibleRows.length && <div className="empty">{normalizedGameSearch ? 'No games match your search.' : 'No records yet.'}</div>}</div>
      </>}
    </section>
    {editRow && tab !== 'orders' && <div className="modal-backdrop"><form className="modal admin-form" onSubmit={onSave}>
      <button type="button" className="close" onClick={() => setEditRow(null)} aria-label="Close"><X/></button><div className="eyebrow">ADMIN / {editRow.id ? 'EDIT' : 'CREATE'}</div><h2>{editRow.id ? 'Edit' : 'Add'} {tab === 'addons' ? 'add-on' : tab.slice(0, -1)}</h2>
      {tab === 'games' ? <><Field name="name" label="Game title" required defaultValue={editRow.name}/><div className="form-grid"><Field name="size_gb" label="Size (GB)" type="number" min="0.1" step="0.1" required defaultValue={editRow.size_gb}/><label className="field">Category<select name="category" defaultValue={editRow.category || categories[2]}>{categories.filter(x => x !== 'All Games' && x !== '⚡ HV Games').map(x => <option key={x}>{x}</option>)}</select></label></div><div className="form-grid"><label className="field">Hardware tier<select name="tier" defaultValue={editRow.tier || 'medium'}><option value="light">LOW</option><option value="medium">MID</option><option value="high">HIGH</option></select></label><Field name="tags" label="Tags (comma-separated)" defaultValue={(editRow.tags || []).join(', ')}/></div><label className="field">Cover image URL<input name="image_url" type="url" value={coverUrl} onChange={event => setCoverUrl(event.target.value)} placeholder="Choose a cover below or paste an image URL"/></label><label className="field">Landscape image URL <span className="cover-search-note">Used only in Featured / Player Pick (16:9). Paste a direct landscape image URL or find one below.</span><input name="landscape_image_url" type="url" value={landscapeUrl} onChange={event => setLandscapeUrl(event.target.value)} placeholder="Paste a 16:9 landscape image URL"/></label><div className="cover-search-tools"><input value={landscapeQuery} onChange={event => setLandscapeQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); document.getElementById('search-game-landscape-covers')?.click(); } }} aria-label="Search landscape artwork" placeholder="Search landscape SteamGridDB artwork"/><button id="search-game-landscape-covers" className="outline" type="button" disabled={landscapeCoverLoading || landscapeQuery.trim().length < 2} onClick={async () => { setLandscapeCoverLoading(true); setLandscapeCoverError(''); setLandscapeCoverResults([]); try { const result = await onSearchLandscapeCovers(landscapeQuery.trim()); setLandscapeCoverResults(result); if (!result.length) setLandscapeCoverError('No landscape artwork found. Try a shorter or alternate title.'); } catch (error) { setLandscapeCoverError(error.message || 'Landscape search failed.'); } finally { setLandscapeCoverLoading(false); } }}>{landscapeCoverLoading ? 'Searching…' : 'Find landscape covers'}</button></div>{landscapeCoverError && <p className="cover-search-message" role="status">{landscapeCoverError}</p>}{landscapeCoverResults.length > 0 && <div className="cover-results landscape-cover-results" aria-label="Landscape search results">{landscapeCoverResults.map((result, index) => <button key={`${result.url}-${index}`} type="button" className={`cover-result ${landscapeUrl === result.url ? 'selected' : ''}`} onClick={() => setLandscapeUrl(result.url)} title={`Use landscape artwork for ${result.gameName}`}><img src={result.url} alt={`${result.gameName} landscape artwork option`} loading="lazy"/><span>{result.gameName}{result.width && result.height ? ` · ${result.width}×${result.height}` : ''}</span></button>)}</div>}{landscapeUrl && <div className="cover-search-note" style={{marginTop:-8}}>Landscape preview</div>}{landscapeUrl && <img src={landscapeUrl} alt="Landscape artwork preview" style={{display:'block',width:'100%',maxHeight:190,objectFit:'cover',borderRadius:8,border:'1px solid var(--line, #343b4a)',marginBottom:12}} onError={event => { event.currentTarget.style.display='none'; }}/>}<div className="cover-search-tools"><input value={coverQuery} onChange={event => setCoverQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); document.getElementById('search-game-covers')?.click(); } }} aria-label="Search cover art" placeholder="Search SteamGridDB artwork"/><button id="search-game-covers" className="outline" type="button" disabled={coverLoading || coverQuery.trim().length < 2} onClick={async () => { setCoverLoading(true); setCoverError(''); setCoverResults([]); try { const result = await onSearchCovers(coverQuery.trim()); setCoverResults(result); if (!result.length) setCoverError('No portrait covers found. Try a shorter or alternate title.'); } catch (error) { setCoverError(error.message || 'Cover search failed.'); } finally { setCoverLoading(false); } }}>{coverLoading ? 'Searching…' : 'Find covers'}</button></div>{coverError && <p className="cover-search-message" role="status">{coverError}</p>}{coverResults.length > 0 && <div className="cover-results" aria-label="Cover search results">{coverResults.map((result, index) => <button key={`${result.url}-${index}`} type="button" className={`cover-result ${coverUrl === result.url ? 'selected' : ''}`} onClick={() => setCoverUrl(result.url)} title={`Use cover for ${result.gameName}`}><img src={result.url} alt={`${result.gameName} cover option`} loading="lazy"/><span>{result.gameName}</span></button>)}</div>}<p className="cover-search-note">Choose the correct game artwork, then save. The cover URL is stored with this game.</p><div className="checkline"><label><input type="checkbox" name="is_new" defaultChecked={editRow.is_new}/> New release</label><label><input type="checkbox" name="is_hv" defaultChecked={editRow.is_hv}/> HV game</label></div></>
        : tab === 'drives' ? <><Field name="label" label="Drive label" required defaultValue={editRow.label}/><div className="form-grid"><Field name="total_gb" label="Total GB" type="number" min="1" required defaultValue={editRow.total_gb}/><Field name="usable_gb" label="Usable GB" type="number" min="1" required defaultValue={editRow.usable_gb}/></div><Field name="price" label="Price (₱)" type="number" min="0" required defaultValue={editRow.price}/><label className="checkline"><input name="enabled" type="checkbox" defaultChecked={editRow.enabled !== false}/> Enabled</label></>
        : tab === 'addons' ? <><Field name="name" label="Add-on name" required defaultValue={editRow.name}/><div className="form-grid"><Field name="price" label="Price (₱)" type="number" min="0" required defaultValue={editRow.price}/><Field name="stock" label="Stock (blank = unlimited)" type="number" min="0" defaultValue={editRow.stock ?? ''}/></div><label className="checkline"><input name="enabled" type="checkbox" defaultChecked={editRow.enabled !== false}/> Enabled</label></>
        : <><Field name="name" label="Shipping method" required defaultValue={editRow.name}/><label className="checkline"><input name="enabled" type="checkbox" defaultChecked={editRow.enabled !== false}/> Enabled</label></>}
      <button className="primary full">Save to Supabase</button>
    </form></div>}
  </main>;
}
