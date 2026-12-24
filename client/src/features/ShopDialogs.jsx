import DrivePicker from './modals/DrivePicker.jsx';
import HvRequirements from './modals/HvRequirements.jsx';
import RestoreBuild from './modals/RestoreBuild.jsx';
import AdminLogin from './modals/AdminLogin.jsx';
import Checkout from './modals/Checkout.jsx';
import OrderSuccess from './modals/OrderSuccess.jsx';

export default function ShopDialogs(props) {
  const { modal, setModal } = props;
  let dialog = null;
  if (modal === 'drive') dialog = <DrivePicker store={props.store} drive={props.drive} setModal={setModal} onPickDrive={props.onPickDrive}/>;
  if (modal === 'hv') dialog = <HvRequirements setModal={setModal} onAccept={props.onAcceptHv}/>;
  if (modal === 'restore') dialog = <RestoreBuild setModal={setModal} code={props.restoreCode} setCode={props.setRestoreCode} onRestore={props.onRestore}/>;
  if (modal === 'login') dialog = <AdminLogin setModal={setModal} onSubmit={props.onLogin} error={props.authError}/>;
  if (modal === 'checkout') dialog = <Checkout setModal={setModal} store={props.store} drive={props.drive} selected={props.selected} customer={props.customer} setCustomer={props.setCustomer} total={props.total} onSubmit={props.onPlaceOrder} submitting={props.submitting} canCheckout={props.canCheckout}/>;
  if (modal === 'success' && props.order) dialog = <OrderSuccess order={props.order} store={props.store} onCopy={props.onCopy} setModal={setModal}/>;
  return <>{dialog}{props.notice && <div className="toast" role="status">{props.notice}</div>}</>;
}
