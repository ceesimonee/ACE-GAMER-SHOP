import { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Trash2, X } from 'lucide-react';
import { money } from '../lib/catalog.js';

const statuses = [
  ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['paid', 'Paid'],
  ['shipped', 'Shipped'], ['completed', 'Completed'], ['cancelled', 'Cancelled'],
];

const dateLabel = value => value ? new Date(value).toLocaleString() : 'Date unavailable';
const currentManilaMonth = () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit' }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}`;
};

function OrderDetails({ order, onClose }) {
  const items = order.items || [];
  const games = items.filter(item => item.item_type === 'game');
  const addons = items.filter(item => item.item_type === 'addon');
  const used = games.reduce((sum, item) => sum + Number(item.size_gb || 0), 0);

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal order-detail-modal" role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
      <button className="close" aria-label="Close order details" onClick={onClose}><X/></button>
      <div className="eyebrow">CUSTOMER ORDER / {order.status || 'pending'}</div>
      <h2 id="order-detail-title">{order.code}</h2>
      <p className="modal-sub">Received {dateLabel(order.created_at)}</p>
      <div className="order-detail-grid">
        <section className="order-detail-section"><h3>Customer</h3><dl><dt>Name</dt><dd>{order.customer_name || '—'}</dd><dt>Facebook name</dt><dd>{order.facebook_name || 'Not provided'}</dd><dt>Contact number</dt><dd>{order.contact_number || '—'}</dd><dt>Facebook profile</dt><dd>{order.facebook_profile_url ? <a href={order.facebook_profile_url} target="_blank" rel="noopener noreferrer">Open buyer profile ↗</a> : 'Not provided'}</dd><dt>Address</dt><dd>{order.address || '—'}</dd><dt>Barangay</dt><dd>{order.barangay || '—'}</dd><dt>Landmark</dt><dd>{order.landmark || 'None provided'}</dd></dl></section>
        <section className="order-detail-section"><h3>Delivery and payment</h3><dl><dt>Drive</dt><dd>{order.drive_label || '—'} · {Number(order.drive_usable_gb || 0).toLocaleString()} GB usable</dd><dt>Shipping</dt><dd>{order.shipping_method || '—'}</dd><dt>Preferred payment</dt><dd>{order.payment_method || '—'}</dd><dt>Order total</dt><dd className="order-detail-total">{money(order.total)}</dd><dt>Payment state</dt><dd>{order.status === 'paid' ? 'Marked paid by staff' : 'Not marked paid'}</dd></dl></section>
      </div>
      <section className="order-detail-section order-items-section"><h3>Selected games <span>{games.length} · {used.toFixed(1)} GB</span></h3>{games.length ? <ul>{games.map((item, index) => <li key={`${item.item_name}-${index}`}><span>{item.item_name}</span><small>{Number(item.size_gb).toFixed(1)} GB</small></li>)}</ul> : <p className="empty-inline">No game line items were saved.</p>}</section>
      <section className="order-detail-section order-items-section"><h3>Add-ons <span>{addons.length}</span></h3>{addons.length ? <ul>{addons.map((item, index) => <li key={`${item.item_name}-${index}`}><span>{item.item_name} × {item.quantity}</span><small>{money(Number(item.unit_price) * Number(item.quantity))}</small></li>)}</ul> : <p className="empty-inline">No add-ons selected.</p>}</section>
      <p className="order-payment-reminder">Payment is handled directly with the customer. Verify funds before marking the order paid.</p>
      <button className="outline full" onClick={onClose}>Close details</button>
    </section>
  </div>;
}

export default function AdminOrders({ orders, onStatus, onDeleteOrder, onMonthChange, loading, error, onDownloadPdf }) {
  const [month, setMonth] = useState(currentManilaMonth);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [openedOrder, setOpenedOrder] = useState(null);
  useEffect(() => { onMonthChange(month); }, []);
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return orders.filter(order => (statusFilter === 'all' || (order.status || 'pending') === statusFilter)
      && (!needle || [order.code, order.customer_name, order.facebook_name, order.contact_number, order.facebook_profile_url, order.barangay, order.address]
        .some(value => String(value || '').toLowerCase().includes(needle))));
  }, [orders, search, statusFilter]);

  return <>
    <div className="orders-toolbar"><label className="orders-search">Search code, customer, phone, or address<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="e.g. AGS-ABC123 or Juan"/></label><label className="orders-filter">Month<input type="month" value={month} onChange={event => { setMonth(event.target.value); setOpenedOrder(null); if (event.target.value) onMonthChange(event.target.value); else onMonthChange(''); }}/></label><label className="orders-filter">Status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button className="primary small report-download" disabled={!month || loading || Boolean(error)} onClick={() => onDownloadPdf(month, orders)}><Download size={15}/>{loading ? 'Loading month…' : 'Download month PDF'}</button></div>
    {error && <div className="error-panel orders-error"><b>Could not load orders</b><p>{error}</p><button className="outline" onClick={() => onMonthChange(month)}>Retry this month</button></div>}
    <div className={`orders-list ${loading ? 'orders-loading' : ''}`}>{filtered.map(order => {
      const games = (order.items || []).filter(item => item.item_type === 'game');
      const addons = (order.items || []).filter(item => item.item_type === 'addon');
      return <article className="order-card" key={order.id}>
        <div className="order-card-main"><div className="order-card-title"><div><b>{order.code}</b><strong>{order.customer_name}</strong></div><span className={`order-status-pill status-${order.status || 'pending'}`}>{(order.status || 'pending').toUpperCase()}</span></div>
          <div className="order-card-facts"><span><b>Contact</b>{order.contact_number || '—'}</span><span><b>Drive</b>{order.drive_label || '—'}</span><span><b>Games</b>{games.length} · {games.reduce((sum, item) => sum + Number(item.size_gb || 0), 0).toFixed(1)} GB</span><span><b>Delivery</b>{order.barangay || order.address || '—'}</span><span><b>Payment</b>{order.payment_method || '—'}</span><span><b>Total</b>{money(order.total)}</span></div>
          <p className="order-card-date">{dateLabel(order.created_at)} · {addons.length} add-on line{addons.length === 1 ? '' : 's'}</p>
        </div>
        <div className="order-card-actions"><label className="field">UPDATE STATUS<select value={order.status || 'pending'} onChange={event => onStatus(order, event.target.value, month)}>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button className="outline" onClick={() => setOpenedOrder(order)}><Eye size={15}/> View details</button><button className="outline danger" onClick={() => onDeleteOrder(order, month)} aria-label={`Delete order ${order.code}`} title="Delete order"><Trash2 size={15}/> Delete</button></div>
      </article>;
    })}{!error && !filtered.length && <div className="empty">{orders.length ? 'No orders match these filters.' : 'No orders have been received yet.'}</div>}</div>
    <p className="orders-count">{error ? 'Monthly order data is unavailable.' : loading ? 'Loading orders for this month…' : month ? `Showing ${filtered.length} of ${orders.length} orders for ${month}.` : `Showing ${filtered.length} of the latest ${orders.length} orders.`}</p>
    {openedOrder && <OrderDetails order={openedOrder} onClose={() => setOpenedOrder(null)}/>}
  </>;
}
