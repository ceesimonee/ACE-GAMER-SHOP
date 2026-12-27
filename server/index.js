import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';

const app = express();
const port = Number(process.env.PORT || 3001);
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmails = new Set((process.env.ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean));
const supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } }) : null;

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
    fontSrc: ["'self'", 'data:', 'https:'],
    imgSrc: ["'self'", 'data:', 'https:'],
    connectSrc: ["'self'", 'https:'],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'self'"],
  } },
}));
app.use(cors({ origin: allowedOrigin.split(',').map(x => x.trim()), methods: ['GET','POST','PATCH','DELETE','OPTIONS'] }));
app.use(express.json({ limit: '2mb' }));
const orderLimiter = rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false });

function db(req, res, next) {
  if (!supabase) return res.status(503).json({ error: 'Supabase is not configured. Set server environment variables.' });
  next();
}
async function requireAdmin(req, res, next) {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase is not configured.' });
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sign in required.' });
    const { data, error } = await supabase.auth.getUser(token);
    const email = data?.user?.email?.toLowerCase();
    if (error || !email || !adminEmails.has(email)) return res.status(403).json({ error: 'This account is not an authorized shop administrator.' });
    req.admin = data.user;
    next();
  } catch (e) { next(e); }
}
function fail(res, error, status = 400) { return res.status(status).json({ error: error?.message || String(error) }); }
const rows = async (table, query = q => q) => query(supabase.from(table).select('*'));

app.get('/api/health', (_req,res) => res.json({ ok: true, configured: !!supabase }));
app.get('/api/store', db, async (_req,res) => {
  const [games, drives, addons, shipping] = await Promise.all([
    rows('games', q => q.order('name')),
    rows('drive_tiers', q => q.eq('enabled',true).order('total_gb')),
    rows('addons', q => q.eq('enabled',true).order('name')),
    rows('shipping_methods', q => q.eq('enabled',true).order('name'))
  ]);
  const error = [games,drives,addons,shipping].find(x => x.error)?.error;
  if (error) return fail(res,error,500);
  res.json({ games:games.data, drives:drives.data, addons:addons.data, shipping:shipping.data, messengerUrl:process.env.FACEBOOK_MESSENGER_URL || '' });
});

app.post('/api/orders', db, orderLimiter, async (req,res) => {
  try {
    const { customer = {}, driveTierId, gameIds = [], addons = [], shippingMethod, paymentMethod } = req.body || {};
    const required = ['name','phone','address','barangay'];
    if (required.some(k => !String(customer[k] || '').trim()) || !driveTierId || !shippingMethod || !paymentMethod) return res.status(400).json({ error:'Fill in all required customer, drive, shipping, and payment fields.' });
    const customerLimits = { name:100, phone:30, address:500, barangay:120, landmark:250, facebook_profile_url:2048 };
    if (Object.entries(customerLimits).some(([key, limit]) => String(customer[key] || '').trim().length > limit)) return res.status(400).json({ error:'One or more customer details are too long.' });
    const facebookProfileUrl = String(customer.facebook_profile_url || '').trim();
    if (facebookProfileUrl) {
      let profile;
      try { profile = new URL(facebookProfileUrl); } catch { return res.status(400).json({error:'Enter a valid Facebook profile link or leave it blank.'}); }
      if (profile.protocol !== 'https:' || !['facebook.com','www.facebook.com','m.facebook.com','fb.com','www.fb.com','m.me'].includes(profile.hostname.toLowerCase())) return res.status(400).json({error:'Enter a valid Facebook profile link or leave it blank.'});
    }
    if (!Array.isArray(gameIds) || gameIds.length < 1 || gameIds.length > 300 || new Set(gameIds).size !== gameIds.length || !Array.isArray(addons) || addons.some(a => !Number.isInteger(Number(a.quantity)) || Number(a.quantity) < 1 || Number(a.quantity) > 20)) return res.status(400).json({ error:'Choose at least one game and verify your add-on selection.' });
    if (new Set(addons.map(a => a.id)).size !== addons.length) return res.status(400).json({ error:'An add-on was selected more than once.' });
    if (!['GCash','Maya','Bank Transfer','COD'].includes(String(paymentMethod).trim())) return res.status(400).json({ error:'Choose a supported payment method.' });
    const [drive, games, addonRows, shipping] = await Promise.all([
      supabase.from('drive_tiers').select('*').eq('id',driveTierId).eq('enabled',true).single(),
      gameIds.length ? supabase.from('games').select('*').in('id',gameIds) : Promise.resolve({data:[],error:null}),
      addons.length ? supabase.from('addons').select('*').in('id',addons.map(a => a.id)).eq('enabled',true) : Promise.resolve({data:[],error:null}),
      supabase.from('shipping_methods').select('id,name').eq('name',shippingMethod).eq('enabled',true).single()
    ]);
    if (drive.error || shipping.error || games.error || addonRows.error) return res.status(400).json({error:'One or more selected store items are unavailable. Refresh and try again.'});
    if (Number(drive.data.price) <= 0) return res.status(409).json({error:'This drive has no configured price yet. Contact the shop administrator.'});
    if ((games.data || []).length !== new Set(gameIds).size) return res.status(400).json({error:'A selected game is no longer available.'});
    const used = games.data.reduce((n,g) => n + Number(g.size_gb),0);
    if (used > Number(drive.data.usable_gb)) return res.status(400).json({error:'Selected games exceed this drive’s usable capacity.'});
    const addById = new Map(addonRows.data.map(a => [a.id,a]));
    let total = Number(drive.data.price);
    const addonLineItems = [];
    for (const picked of addons) {
      const item = addById.get(picked.id), qty = Number(picked.quantity);
      if (!item || (item.stock !== null && qty > item.stock)) return res.status(400).json({error:'An add-on is out of stock or unavailable.'});
      total += Number(item.price) * qty;
      addonLineItems.push({item_type:'addon',item_id:item.id,item_name:item.name,quantity:qty,size_gb:0,unit_price:item.price});
    }
    let code, codeAvailable = false;
    for (let i=0;i<5;i++) {
      code = `AGS-${randomInt(0,36**6).toString(36).toUpperCase().padStart(6,'0')}`;
      const {data:exists} = await supabase.from('orders').select('id').eq('code',code).maybeSingle();
      if (!exists) { codeAvailable = true; break; }
    }
    if (!codeAvailable) return res.status(503).json({error:'Could not generate an order code. Please try again.'});
    const orderData = {code, customer_name:String(customer.name).trim(),contact_number:String(customer.phone).trim(),address:String(customer.address).trim(),barangay:String(customer.barangay).trim(),landmark:String(customer.landmark || '').trim() || null,facebook_profile_url:facebookProfileUrl || null,drive_tier_id:drive.data.id,drive_label:drive.data.label,drive_usable_gb:drive.data.usable_gb,shipping_method:shipping.data.name,payment_method:String(paymentMethod).trim(),total};
    const {data:order,error:orderError} = await supabase.from('orders').insert(orderData).select('id,code,total,drive_label,created_at').single();
    if (orderError) throw orderError;
    const lineItems = [
      ...games.data.map(g => ({item_type:'game',item_id:g.id,item_name:g.name,quantity:1,size_gb:g.size_gb,unit_price:0})),
      ...addonLineItems
    ];
    if (lineItems.length) {
      const {error} = await supabase.from('order_items').insert(lineItems.map(x => ({...x,order_id:order.id})));
      if (error) { await supabase.from('orders').delete().eq('id',order.id); throw error; }
    }
    const summary = [
      `ACE GAMER SHOP ORDER ${order.code}`,`Name: ${orderData.customer_name}`,`Contact: ${orderData.contact_number}`,
      `Facebook profile: ${orderData.facebook_profile_url || 'Not provided'}`,
      `Address: ${orderData.address}, ${orderData.barangay}${orderData.landmark ? ` (${orderData.landmark})` : ''}`,
      `Drive: ${drive.data.label} · ${drive.data.usable_gb}GB usable`,`Games (${games.data.length}, ${used.toFixed(1)}GB):`,
      ...(games.data.length ? games.data.map(g => `• ${g.name} — ${g.size_gb}GB`) : ['• No games selected']),
      `Add-ons: ${addonLineItems.length ? addonLineItems.map(a => `${a.item_name} x${a.quantity}`).join(', ') : 'None'}`,
      `Shipping: ${shipping.data.name}`,`Payment: ${orderData.payment_method}`,`Total: ₱${total.toLocaleString('en-PH',{minimumFractionDigits:2})}`
    ].join('\n');
    let telegramSent = false;
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      try {
        const alert = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:process.env.TELEGRAM_CHAT_ID,text:summary})});
        telegramSent = alert.ok;
      } catch (e) { console.error('Telegram alert failed:',e.message); }
    }
    res.status(201).json({order,summary,telegramSent});
  } catch(e) { console.error(e); fail(res,e,500); }
});

app.post('/api/orders/restore', db, orderLimiter, async (req,res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!/^AGS-[A-Z0-9]{6}$/.test(code)) return res.status(400).json({error:'Enter a valid order code.'});
  const {data:order,error} = await supabase.from('orders').select('id,code,drive_tier_id,drive_label,drive_usable_gb,created_at').eq('code',code).single();
  if (error || !order) return res.status(404).json({error:'No order was found for that code.'});
  const {data:items,error:itemError} = await supabase.from('order_items').select('item_type,item_id,item_name,quantity,size_gb').eq('order_id',order.id);
  if (itemError) return fail(res,itemError,500);
  res.json({order,gameIds:(items||[]).filter(x=>x.item_type==='game').map(x=>x.item_id),addons:(items||[]).filter(x=>x.item_type==='addon').map(x=>({id:x.item_id,quantity:x.quantity}))});
});

const tableMap = { games:'games', drives:'drive_tiers', addons:'addons', shipping:'shipping_methods', orders:'orders' };
app.get('/api/admin/orders', db, requireAdmin, async (_req,res) => {
  try {
    const month = String(_req.query.month || '');
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({error:'Choose a valid year and month.'});
    const orders = [];
    const pageSize = 1000;
    let offset = 0;
    let start, end;
    if (month) {
      const [year,monthNumber] = month.split('-').map(Number);
      // The shop operates in Philippine time (UTC+8), so month edges use that calendar.
      start = new Date(Date.UTC(year,monthNumber-1,1) - 8*60*60*1000).toISOString();
      end = new Date(Date.UTC(year,monthNumber,1) - 8*60*60*1000).toISOString();
    }
    while (true) {
      let query = supabase.from('orders').select('*').order('created_at',{ascending:false}).order('id',{ascending:true});
      if (month) query = query.gte('created_at',start).lt('created_at',end).range(offset,offset+pageSize-1);
      else query = query.limit(500);
      const {data,error} = await query;
      if(error) return fail(res,error,500);
      orders.push(...(data || []));
      if (!month || !data || data.length < pageSize) break;
      offset += pageSize;
    }
    if(!orders.length) return res.json([]);
    const byOrder = new Map(orders.map(order => [order.id,{...order,items:[]}]));
    for (let startIndex=0; startIndex<orders.length; startIndex+=100) {
      const ids = orders.slice(startIndex,startIndex+100).map(order => order.id);
      let itemOffset = 0;
      while (true) {
        const {data:items,error:itemError} = await supabase.from('order_items')
          .select('id,order_id,item_type,item_name,quantity,size_gb,unit_price')
          .in('order_id',ids).order('order_id').order('id').range(itemOffset,itemOffset+pageSize-1);
        if(itemError) return fail(res,itemError,500);
        for(const item of items || []) byOrder.get(item.order_id)?.items.push(item);
        if (!items || items.length < pageSize) break;
        itemOffset += pageSize;
      }
    }
    res.json(orders.map(order => byOrder.get(order.id)));
  } catch(error) { fail(res,error,500); }
});
app.get('/api/admin/:resource', db, requireAdmin, async (req,res) => {
  const table=tableMap[req.params.resource]; if(!table) return res.sendStatus(404);
  const {data,error}=await supabase.from(table).select('*').order('created_at',{ascending:false});
  if(error) return fail(res,error,500); res.json(data);
});
app.post('/api/admin/:resource', db, requireAdmin, async (req,res) => {
  const table=tableMap[req.params.resource]; if(!table) return res.sendStatus(404);
  const body=req.body?.row; if(!body || typeof body!=='object') return res.status(400).json({error:'Missing record.'});
  const {data,error}=await supabase.from(table).insert(body).select('*').single();
  if(error) return fail(res,error); res.status(201).json(data);
});
app.post('/api/admin/games/import', db, requireAdmin, async (req,res) => {
  const records=req.body?.rows; if(!Array.isArray(records) || records.length>1000) return res.status(400).json({error:'Provide up to 1,000 game records.'});
  const cleaned=records.map(g=>{const rawTier=String(g.tier||'medium').toLowerCase();return {name:String(g.name||'').trim(),size_gb:Number(g.size_gb ?? g.size),category:g.category||'Action / Adventure',tier:({low:'light',mid:'medium',medium:'medium',light:'light',high:'high'})[rawTier],tags:Array.isArray(g.tags)?g.tags:String(g.tags||'').split('|').filter(Boolean),is_new:!!(g.is_new ?? g.new),is_hv:!!g.is_hv,image_url:g.image_url||g.image||null}}).filter(g=>g.name && Number.isFinite(g.size_gb) && g.size_gb>0 && ['light','medium','high'].includes(g.tier));
  if(!cleaned.length) return res.status(400).json({error:'No valid game rows found.'});
  const {data,error}=await supabase.from('games').upsert(cleaned,{onConflict:'name'}).select('id');
  if(error) return fail(res,error); res.json({imported:data.length});
});
app.get('/api/admin/landscape/search', db, requireAdmin, async (req,res) => {
  const term = String(req.query.q || '').trim().slice(0,100);
  const apiKey = process.env.STEAMGRIDDB_API_KEY;
  if (!apiKey) return res.status(503).json({error:'Landscape search is not configured. Add STEAMGRIDDB_API_KEY to the server environment.'});
  if (term.length < 2) return res.status(400).json({error:'Enter at least two characters to search.'});
  const headers = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' };
  try {
    const search = await fetch(`https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(term)}`, {headers, signal:AbortSignal.timeout(12000)});
    if (!search.ok) return res.status(search.status === 401 ? 502 : 503).json({error:search.status === 401 ? 'SteamGridDB rejected the API key. Check STEAMGRIDDB_API_KEY.' : 'SteamGridDB search is temporarily unavailable.'});
    const matches = (await search.json()).data || [];
    const results = await Promise.all(matches.slice(0,6).map(async match => {
      // Heroes are SteamGridDB's wide landscape artwork; keep them separate from portrait grids.
      const response = await fetch(`https://www.steamgriddb.com/api/v2/heroes/game/${encodeURIComponent(match.id)}?types=static&nsfw=false&humor=false`, {headers, signal:AbortSignal.timeout(12000)});
      if (!response.ok) return [];
      const images = (await response.json()).data || [];
      return images.slice(0,6).map(image => ({gameName:match.name, url:image.url, width:image.width, height:image.height}));
    }));
    res.set('Cache-Control','private, max-age=300');
    res.json({results:results.flat().slice(0,24)});
  } catch (error) {
    console.error('SteamGridDB landscape search failed:',error.message);
    res.status(503).json({error:'Could not reach SteamGridDB for landscape artwork. Try again shortly.'});
  }
});

app.get('/api/admin/covers/search', db, requireAdmin, async (req,res) => {
  const term = String(req.query.q || '').trim().slice(0,100);
  const apiKey = process.env.STEAMGRIDDB_API_KEY;
  if (!apiKey) return res.status(503).json({error:'Cover search is not configured. Add STEAMGRIDDB_API_KEY to the server environment and redeploy.'});
  if (term.length < 2) return res.status(400).json({error:'Enter at least two characters to search.'});
  const headers = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' };
  try {
    const search = await fetch(`https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(term)}`, {headers, signal:AbortSignal.timeout(12000)});
    if (!search.ok) return res.status(search.status === 401 ? 502 : 503).json({error:search.status === 401 ? 'SteamGridDB rejected the API key. Check STEAMGRIDDB_API_KEY.' : 'SteamGridDB search is temporarily unavailable.'});
    const matches = (await search.json()).data || [];
    const results = await Promise.all(matches.slice(0,6).map(async match => {
      const response = await fetch(`https://www.steamgriddb.com/api/v2/grids/game/${encodeURIComponent(match.id)}?dimensions=600x900&types=static&nsfw=false&humor=false`, {headers, signal:AbortSignal.timeout(12000)});
      if (!response.ok) return [];
      const images = (await response.json()).data || [];
      return images.slice(0,4).map(image => ({gameName:match.name, url:image.url, width:image.width, height:image.height}));
    }));
    res.set('Cache-Control','private, max-age=300');
    res.json({results:results.flat().slice(0,18)});
  } catch (error) {
    console.error('SteamGridDB cover search failed:',error.message);
    res.status(503).json({error:'Could not reach SteamGridDB. Try again shortly.'});
  }
});

function normalizeCoverTitle(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
}

// A small, conservative alias list for names commonly abbreviated in this catalog.
// Alias matches are always marked for human review; they are never auto-selected.
const coverTitleAliases = {
  gta5legacy: 'Grand Theft Auto V',
  gta4: 'Grand Theft Auto IV',
  gta6: 'Grand Theft Auto VI',
  acshadows: "Assassin's Creed Shadows",
};

app.post('/api/admin/covers/bulk-suggest', db, requireAdmin, async (req,res) => {
  const offset = Math.max(0, Math.floor(Number(req.body?.offset) || 0));
  const limit = Math.min(15, Math.max(1, Math.floor(Number(req.body?.limit) || 10)));
  const apiKey = process.env.STEAMGRIDDB_API_KEY;
  if (!apiKey) return res.status(503).json({error:'Cover search is not configured. Add STEAMGRIDDB_API_KEY to the server environment and redeploy.'});
  const headers = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' };
  try {
    const {data:allGames,error} = await supabase.from('games').select('id,name,image_url').order('name',{ascending:true});
    if (error) return fail(res,error,500);
    const needsCover = (allGames || []).filter(game => {
      const url = String(game.image_url || '').toLowerCase();
      return !url || url.includes('img.youtube.com') || url.includes('ytimg.com');
    });
    const batch = needsCover.slice(offset, offset + limit);
    let cursor = 0;
    const worker = async () => {
      const results = [];
      while (cursor < batch.length) {
        const game = batch[cursor++];
        const originalKey = normalizeCoverTitle(game.name);
        const aliasQuery = coverTitleAliases[originalKey];
        const searchTerm = aliasQuery || game.name;
        const searchResponse = await fetch(`https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(searchTerm)}`, {headers, signal:AbortSignal.timeout(15000)});
        if (!searchResponse.ok) {
          const error = new Error(searchResponse.status === 429 ? 'SteamGridDB rate limit reached. Resume the scan shortly.' : `SteamGridDB search failed (${searchResponse.status}).`);
          error.status = searchResponse.status === 429 ? 429 : 503;
          throw error;
        }
        const searchMatches = (await searchResponse.json()).data || [];
        const exactMatches = searchMatches.filter(match => normalizeCoverTitle(match.name) === normalizeCoverTitle(searchTerm));
        if (exactMatches.length !== 1) {
          results.push({ id:game.id, name:game.name, status: exactMatches.length > 1 ? 'ambiguous' : (aliasQuery ? 'alias-not-found' : 'unmatched'), candidates: searchMatches.slice(0,3).map(match => match.name) });
          continue;
        }
        const match = exactMatches[0];
        const gridResponse = await fetch(`https://www.steamgriddb.com/api/v2/grids/game/${encodeURIComponent(match.id)}?dimensions=600x900&types=static&nsfw=false&humor=false`, {headers, signal:AbortSignal.timeout(15000)});
        if (!gridResponse.ok) {
          results.push({id:game.id,name:game.name,status:'no-cover',matchedName:match.name});
          continue;
        }
        const grids = ((await gridResponse.json()).data || []).filter(grid => grid.url && (!grid.width || !grid.height || grid.height > grid.width));
        grids.sort((a,b) => Number(b.score || b.likes || 0) - Number(a.score || a.likes || 0));
        const best = grids[0];
        if (!best) {
          results.push({id:game.id,name:game.name,status:'no-cover',matchedName:match.name});
          continue;
        }
        results.push({
          id:game.id,
          name:game.name,
          status:aliasQuery ? 'alias-review' : 'exact',
          matchedName:match.name,
          url:best.url,
          width:best.width || 600,
          height:best.height || 900,
        });
      }
      return results;
    };
    const workerCount = Math.min(3,batch.length);
    const chunks = await Promise.all(Array.from({length:workerCount},worker));
    const items = chunks.flat();
    res.set('Cache-Control','no-store');
    res.json({items, total:needsCover.length, offset, nextOffset:offset+batch.length, hasMore:offset+batch.length<needsCover.length});
  } catch (error) {
    console.error('SteamGridDB bulk cover scan failed:',error.message);
    res.status(error.status || 503).json({error:error.message || 'Could not complete the cover scan. Try again.'});
  }
});

app.post('/api/admin/landscape/bulk-suggest', db, requireAdmin, async (req,res) => {
  const offset = Math.max(0, Math.floor(Number(req.body?.offset) || 0));
  const limit = Math.min(15, Math.max(1, Math.floor(Number(req.body?.limit) || 10)));
  const apiKey = process.env.STEAMGRIDDB_API_KEY;
  if (!apiKey) return res.status(503).json({error:'Landscape artwork search is not configured. Add STEAMGRIDDB_API_KEY to the server environment.'});
  const headers = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' };
  try {
    const {data:allGames,error} = await supabase.from('games').select('id,name,landscape_image_url').order('name',{ascending:true});
    if (error) return fail(res,error,500);
    const needsArt = (allGames || []).filter(game => !String(game.landscape_image_url || '').trim());
    const batch = needsArt.slice(offset, offset + limit);
    let cursor = 0;
    const worker = async () => {
      const results = [];
      while (cursor < batch.length) {
        const game = batch[cursor++];
        const searchResponse = await fetch(`https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(game.name)}`, {headers, signal:AbortSignal.timeout(15000)});
        if (!searchResponse.ok) {
          const error = new Error(searchResponse.status === 429 ? 'SteamGridDB rate limit reached. Resume the landscape scan shortly.' : `SteamGridDB search failed (${searchResponse.status}).`);
          error.status = searchResponse.status === 429 ? 429 : 503;
          throw error;
        }
        const matches = (await searchResponse.json()).data || [];
        const exact = matches.filter(match => normalizeCoverTitle(match.name) === normalizeCoverTitle(game.name));
        if (exact.length !== 1) {
          results.push({id:game.id,name:game.name,status:exact.length > 1 ? 'ambiguous' : 'unmatched',candidates:matches.slice(0,3).map(match=>match.name)});
          continue;
        }
        const match = exact[0];
        const response = await fetch(`https://www.steamgriddb.com/api/v2/heroes/game/${encodeURIComponent(match.id)}?dimensions=1920x620&types=static&nsfw=false&humor=false`, {headers, signal:AbortSignal.timeout(15000)});
        if (!response.ok) { results.push({id:game.id,name:game.name,status:'no-art',matchedName:match.name}); continue; }
        const heroes = ((await response.json()).data || []).filter(item => item.url && Number(item.width || 0) > Number(item.height || 0));
        heroes.sort((a,b) => Number(b.score || b.likes || 0) - Number(a.score || a.likes || 0));
        const best = heroes[0];
        if (!best) { results.push({id:game.id,name:game.name,status:'no-art',matchedName:match.name}); continue; }
        results.push({id:game.id,name:game.name,status:'exact',matchedName:match.name,url:best.url,width:best.width || 1920,height:best.height || 620});
      }
      return results;
    };
    const chunks = await Promise.all(Array.from({length:Math.min(3,batch.length)},worker));
    const items = chunks.flat();
    res.set('Cache-Control','no-store');
    res.json({items,total:needsArt.length,offset,nextOffset:offset+batch.length,hasMore:offset+batch.length<needsArt.length});
  } catch (error) {
    console.error('SteamGridDB landscape scan failed:',error.message);
    res.status(error.status || 503).json({error:error.message || 'Could not complete the landscape artwork scan. Try again.'});
  }
});

app.post('/api/admin/landscape/apply', db, requireAdmin, async (req,res) => {
  const covers = req.body?.covers;
  if (!Array.isArray(covers) || covers.length < 1 || covers.length > 100) return res.status(400).json({error:'Select between 1 and 100 landscape images per save.'});
  const validated = [];
  for (const cover of covers) {
    const id = String(cover?.id || '').trim();
    let url;
    try { url = new URL(String(cover?.url || '')); } catch { return res.status(400).json({error:'A selected landscape image has an invalid URL.'}); }
    if (!id || url.protocol !== 'https:' || !(url.hostname === 'steamgriddb.com' || url.hostname.endsWith('.steamgriddb.com'))) return res.status(400).json({error:'Only HTTPS SteamGridDB landscape artwork URLs can be saved.'});
    validated.push({id,url:url.toString()});
  }
  const outcomes=[]; let cursor=0;
  const worker=async()=>{while(cursor<validated.length){const item=validated[cursor++];
    const {data:current,error:readError}=await supabase.from('games').select('id,landscape_image_url').eq('id',item.id).maybeSingle();
    if(readError||!current){outcomes.push({id:item.id,ok:false,error:readError?.message||'Game record not found.'});continue;}
    if(String(current.landscape_image_url||'').trim()){outcomes.push({id:item.id,ok:false,skipped:true,error:'Landscape artwork was added after the scan.'});continue;}
    const {error}=await supabase.from('games').update({landscape_image_url:item.url}).eq('id',item.id);
    outcomes.push({id:item.id,ok:!error,error:error?.message});
  }};
  try { await Promise.all(Array.from({length:Math.min(6,validated.length)},worker));
    res.json({updated:outcomes.filter(x=>x.ok).length,failed:outcomes.filter(x=>!x.ok&&!x.skipped).length,skipped:outcomes.filter(x=>x.skipped).length});
  } catch(error) { fail(res,error,500); }
});

app.post('/api/admin/covers/apply', db, requireAdmin, async (req,res) => {
  const covers = req.body?.covers;
  if (!Array.isArray(covers) || covers.length < 1 || covers.length > 100) return res.status(400).json({error:'Select between 1 and 100 cover suggestions per save.'});
  const validated = [];
  for (const cover of covers) {
    const id = String(cover?.id || '').trim();
    let url;
    try { url = new URL(String(cover?.url || '')); } catch { return res.status(400).json({error:'A selected cover has an invalid URL.'}); }
    if (!id || url.protocol !== 'https:' || !(url.hostname === 'steamgriddb.com' || url.hostname.endsWith('.steamgriddb.com'))) {
      return res.status(400).json({error:'Only HTTPS SteamGridDB artwork URLs can be saved by the bulk tool.'});
    }
    validated.push({id,url:url.toString()});
  }
  const outcomes = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < validated.length) {
      const item = validated[cursor++];
      const {data:current,error:readError} = await supabase.from('games').select('id,image_url').eq('id',item.id).maybeSingle();
      if (readError || !current) {
        outcomes.push({id:item.id,ok:false,error:readError?.message || 'Game record not found.'});
        continue;
      }
      const existingUrl = String(current.image_url || '').toLowerCase();
      if (existingUrl && !existingUrl.includes('img.youtube.com') && !existingUrl.includes('ytimg.com')) {
        outcomes.push({id:item.id,ok:false,skipped:true,error:'Existing cover was changed after the scan.'});
        continue;
      }
      const {error} = await supabase.from('games').update({image_url:item.url}).eq('id',item.id);
      outcomes.push({id:item.id,ok:!error,error:error?.message});
    }
  };
  try {
    await Promise.all(Array.from({length:Math.min(6,validated.length)},worker));
    const updated = outcomes.filter(item=>item.ok).length;
    const skipped = outcomes.filter(item=>item.skipped).length;
    res.json({updated,failed:outcomes.filter(item=>!item.ok && !item.skipped).length,skipped,errors:outcomes.filter(item=>!item.ok && !item.skipped).slice(0,5)});
  } catch (error) { fail(res,error,500); }
});

app.patch('/api/admin/:resource/:id', db, requireAdmin, async (req,res) => {
  const table=tableMap[req.params.resource]; if(!table) return res.sendStatus(404);
  const {id,...patch}=req.body||{}; const {data,error}=await supabase.from(table).update(patch).eq('id',req.params.id).select('*').single();
  if(error) return fail(res,error); res.json(data);
});
app.patch('/api/admin/orders/:id/status', db, requireAdmin, async (req,res) => {
  const allowed = new Set(['pending','confirmed','paid','shipped','completed','cancelled']);
  const status = String(req.body?.status || '').toLowerCase();
  if (!allowed.has(status)) return res.status(400).json({error:'Choose a valid order status.'});
  const {data,error}=await supabase.from('orders').update({status}).eq('id',req.params.id).select('id,code,status').single();
  if(error) return fail(res,error); res.json(data);
});
app.delete('/api/admin/:resource/:id', db, requireAdmin, async (req,res) => {
  const table=tableMap[req.params.resource]; if(!table) return res.sendStatus(404);
  const {error}=await supabase.from(table).delete().eq('id',req.params.id); if(error) return fail(res,error); res.sendStatus(204);
});

const here=path.dirname(fileURLToPath(import.meta.url));
const dist=path.resolve(here,'../dist');
app.use(express.static(dist));
app.get(/.*/,(req,res,next)=>req.path.startsWith('/api/')?next():res.sendFile(path.join(dist,'index.html'),err=>err&&next()));
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Unexpected server error.'});});
app.listen(port,()=>console.log(`Ace Gamer Shop API listening on http://localhost:${port}`));
