import { useState } from 'react';
import Field from '../../components/Field.jsx';
import { money } from '../../lib/catalog.js';

const GCashNumber = '09996896394';
const shippingChoices = [
  { id: 'JNT / LBC (Nationwide)', title: '📦 JNT (Nationwide)', detail: 'Order today, ship tomorrow · ₱100+' },
  { id: 'Lalamove', title: '🔴 Lalamove', detail: 'Metro Manila only · ₱150–₱350' },
  { id: 'Pick-up', title: '🏠 Pick-up', detail: ' 269 Samonte St., Holy Spirit, Quezon City' },
];
const paymentChoices = {
  'JNT / LBC (Nationwide)': [
    { id: 'GCash', title: '📱 GCash', detail: 'Online payment · Payment first before shipping' },
  ],
  Lalamove: [
    { id: 'GCash', title: '📱 GCash', detail: 'Online payment' },
    { id: 'COD', title: '💵 COD', detail: 'Cash on Delivery' },
  ],
  'Pick-up': [
    { id: 'Cash', title: '🏠 Cash', detail: 'Bayad sa pick-up' },
    { id: 'GCash', title: '📱 GCash', detail: 'Online payment' },
  ],
};

export default function Checkout({ setModal, store, drive, selected, customer, setCustomer, total, onSubmit, submitting, canCheckout }) {
  const shippingOption = shippingChoices.some(item => item.id === customer.shippingOption)
    ? customer.shippingOption : shippingChoices[0].id;
  const allowedPayments = paymentChoices[shippingOption];
  const paymentMethod = allowedPayments.some(item => item.id === customer.paymentMethod)
    ? customer.paymentMethod : '';
  const [copied, setCopied] = useState(false);

  function chooseShipping(value) {
    setCustomer(current => ({ ...current, shippingOption: value, paymentMethod: '' }));
  }
  function choosePayment(value) {
    setCustomer(current => ({ ...current, shippingOption, paymentMethod: value }));
  }
  async function copyGCash() {
    try {
      await navigator.clipboard.writeText(GCashNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return <div className="modal-backdrop"><form className="modal checkout" onSubmit={event => {
    if (!paymentMethod) { event.preventDefault(); return; }
    onSubmit(event);
  }} role="dialog" aria-modal="true" aria-labelledby="checkout-title">
    <button type="button" className="close" aria-label="Close checkout" onClick={() => setModal('')}><span aria-hidden="true">×</span></button>
    <div className="eyebrow">ORDER REQUEST / SECURE CHECKOUT</div>
    <h2 id="checkout-title">Delivery details</h2>
    <p className="modal-sub">Your chosen drive: <b>{drive?.label}</b> · {selected.length} games · {money(total)}</p>
    <input type="hidden" name="shipping" value={shippingOption}/>
    <input type="hidden" name="payment" value={paymentMethod}/>
    <div className="checkout-grid">
      <Field name="name" label="FULL NAME" autoComplete="name" required value={customer.name} onChange={event => setCustomer({ ...customer, name: event.target.value })}/>
      <Field name="facebook_name" label="FACEBOOK NAME" autoComplete="off" placeholder="Enter your Facebook name" value={customer.facebook_name || ''} onChange={event => setCustomer({ ...customer, facebook_name: event.target.value })}/>
      <Field name="phone" label="CONTACT NUMBER (REQUIRED)" type="tel" autoComplete="tel" inputMode="tel" minLength="7" maxLength="18" required value={customer.phone} onChange={event => setCustomer({ ...customer, phone: event.target.value })}/>
      <Field name="address" label="COMPLETE ADDRESS (REQUIRED)" autoComplete="street-address" required value={customer.address} onChange={event => setCustomer({ ...customer, address: event.target.value })}/>
      <Field name="barangay" label="BARANGAY (REQUIRED)" required value={customer.barangay} onChange={event => setCustomer({ ...customer, barangay: event.target.value })}/>
      <Field name="landmark" label="LANDMARK (OPTIONAL)" value={customer.landmark} onChange={event => setCustomer({ ...customer, landmark: event.target.value })}/>
      <Field name="facebook_profile_url" label="FACEBOOK PROFILE LINK (REQUIRED)" type="url" autoComplete="url" maxLength={2048} placeholder="https://www.facebook.com/your.profile" required value={customer.facebook_profile_url} onChange={event => setCustomer({ ...customer, facebook_profile_url: event.target.value })}/>
    </div>


    <section className="checkout-choice-section" aria-labelledby="shipping-title">
      <div className="checkout-section-label" id="shipping-title">SHIPPING OPTION</div>
      <div className="checkout-choice-list" role="radiogroup" aria-label="Shipping option">
        {shippingChoices.map(choice => <button type="button" key={choice.id} role="radio" aria-checked={shippingOption === choice.id}
          className={`checkout-choice-card${shippingOption === choice.id ? ' is-selected' : ''}`}
          onClick={() => chooseShipping(choice.id)}>
          <span className="choice-radio" aria-hidden="true"/><span className="choice-copy"><b>{choice.title}</b><small>{choice.detail}</small></span>
        </button>)}
      </div>
    </section>

    <section className="checkout-choice-section payment-choice-section" aria-labelledby="payment-title">
      <div className="checkout-section-label" id="payment-title">PAYMENT METHOD</div>
      {shippingOption === 'Lalamove' && <div className="lalamove-rush-card"><b>🔴 RUSH — Order today, received tomorrow</b><small>Choose GCash (payment first) or COD · Delivered via Lalamove</small></div>}
      <div className="checkout-choice-list payment-choice-list" role="radiogroup" aria-label="Payment method">
        {allowedPayments.map(choice => <button type="button" key={choice.id} role="radio" aria-checked={paymentMethod === choice.id}
          className={`checkout-choice-card${paymentMethod === choice.id ? ' is-selected' : ''}`}
          onClick={() => choosePayment(choice.id)}>
          <span className="choice-radio" aria-hidden="true"/><span className="choice-copy"><b>{choice.title}</b><small>{choice.detail}</small></span>
        </button>)}
      </div>
      <div className={`gcash-drawer${paymentMethod === 'GCash' ? ' is-open' : ''}`} aria-hidden={paymentMethod !== 'GCash'}>
        <div className="gcash-drawer-inner">
          <div className="gcash-account-row"><b>📱 0999 689 6394 (AL***N S.)</b><button type="button" className="gcash-copy-button" onClick={copyGCash}>{copied ? 'COPIED!' : 'COPY'}</button></div>
          <p>I-send ang payment at screenshot to confirm your order.</p>
          <div className="gcash-qr-frame"><img src="/gcash-qr.png" alt="GCash payment QR code" onError={event => { event.currentTarget.style.display = 'none'; event.currentTarget.nextElementSibling.hidden = false; }}/><div className="gcash-qr-placeholder" hidden>GCash QR image not found.<br/>Add your QR image as <code>client/public/gcash-qr.png</code>.</div></div>
        </div>
      </div>
    </section>


    {!selected.length && <p className="form-error">Choose at least one game before requesting this drive.</p>}
    {!canCheckout && <p className="form-error">This drive has no configured price yet. Ask the shop administrator to set a drive price.</p>}
    {!paymentMethod && <p className="form-error">Choose a payment method to continue.</p>}
    <div className="payment-note"><b>Payment is arranged with the shop.</b><span>This form records your preferred method; it does not charge your account. Confirm payment instructions through the shop’s official Messenger page.</span></div>
    <button className="primary full" disabled={!selected.length || !canCheckout || !paymentMethod || submitting}>{submitting ? 'SENDING REQUEST…' : <><span>💬</span> SUBMIT ORDER REQUEST</>}</button>
    <p className="fine-print">Your order is a request. The shop will confirm availability, delivery, and payment.</p>
  </form></div>;
}
