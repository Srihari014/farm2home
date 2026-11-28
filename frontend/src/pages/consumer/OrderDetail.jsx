import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, MapPin, MessageCircle, Package, Phone, RefreshCw, Truck } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const steps = [
  { key: 'ORDER_PLACED', title: 'Order received', note: 'Your basket is with the farm.' },
  { key: 'ACCEPTED_BY_SELLER', title: 'Farm confirmed', note: 'The grower is preparing your produce.' },
  { key: 'PREPARING', title: 'Harvest & pack', note: 'Fresh produce is being gathered.' },
  { key: 'READY_FOR_PICKUP', title: 'Packed fresh', note: 'Your basket is ready to leave the farm.' },
  { key: 'OUT_FOR_DELIVERY', title: 'On the way', note: 'Your delivery is travelling to you.' },
  { key: 'DELIVERED', title: 'At your door', note: 'Enjoy your farm-fresh order.' },
];
const statuses = ['ORDER_PLACED', 'CONFIRMED', 'ACCEPTED_BY_SELLER', 'PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const OrderDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');
  const [showComplaintForm, setShowComplaintForm] = useState(false);
  const [complaintSubject, setComplaintSubject] = useState('Product quality');
  const [complaintDescription, setComplaintDescription] = useState('');
  const [complaintMessage, setComplaintMessage] = useState('');
  const [complaintBusy, setComplaintBusy] = useState(false);

  useEffect(() => {
    let timer;
    let active = true;
    const refresh = async () => {
      try { const result = await api.get('/orders/' + id); if (active) { setOrder(result.data); setError(''); setLastUpdated(new Date()); } }
      catch (requestError) { if (active) setError(requestError.response?.data?.detail || 'Could not load this order.'); }
      finally { if (active) setLoading(false); }
    };
    refresh();
    if (!['DELIVERED', 'CANCELLED', 'REJECTED_BY_SELLER'].includes(order?.status)) timer = window.setInterval(refresh, 15000);
    return () => { active = false; if (timer) window.clearInterval(timer); };
  }, [id, order?.status]);

  const submitComplaint = async (event) => {
    event.preventDefault();
    setComplaintBusy(true);
    setComplaintMessage('');
    try {
      await api.post('/complaints/', { order_id: order.id, subject: complaintSubject, description: complaintDescription });
      setComplaintDescription('');
      setShowComplaintForm(false);
      setComplaintMessage('Your report was sent to the marketplace admin for review.');
    } catch (requestError) {
      setComplaintMessage(requestError.response?.data?.detail || 'Could not send your report.');
    } finally {
      setComplaintBusy(false);
    }
  };

  const cancelOrder = async () => {
    const reason = window.prompt('Please specify a reason for cancelling:');
    if (!reason) return;
    try { await api.post('/orders/' + id + '/cancel', { reason }); const result = await api.get('/orders/' + id); setOrder(result.data); }
    catch (requestError) { window.alert(requestError.response?.data?.detail || 'Cancellation failed.'); }
  };

  if (loading) return <div className="py-24 text-center text-gray-500">Loading your delivery…</div>;
  if (!order) return <div className="max-w-xl mx-auto p-12 text-center">{error || 'Order not found'}<Link to={allOrdersPath} className="block mt-3 text-emerald-700">Back to orders</Link></div>;
  const current = order.status === 'CONFIRMED' ? 0 : statuses.indexOf(order.status);
  const cancelled = ['CANCELLED', 'REJECTED_BY_SELLER'].includes(order.status);
  const shipped = ['OUT_FOR_DELIVERY', 'DELIVERED', 'REFUNDED'].includes(order.status)
    || ['PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.delivery?.status || '');
  const partner = order.delivery?.partner;
  const partnerPhoneDigits = partner?.phone?.replace(/\D/g, '') || '';
  const allOrdersPath = user?.role === 'ADMIN' ? '/admin/orders' : user?.role === 'SELLER' ? '/seller/orders' : '/consumer/orders';

  return <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
    <Link to={allOrdersPath} className="inline-flex items-center gap-2 text-xs text-gray-500"><ArrowLeft size={15} />All orders</Link>
    <section className="rounded-[28px] bg-[#173b30] text-white p-6 sm:p-9"><div className="flex justify-between gap-4 items-start"><div><span className="text-[10px] uppercase tracking-[.18em] text-[#d9c77f]">FARM TO DOOR</span><h1 className="font-serif text-3xl sm:text-4xl mt-2">Order #{order.order_number}</h1><p className="text-xs text-emerald-100/70 mt-2">{order.seller?.farm_name} · {order.scheduled_delivery_date} · {order.scheduled_delivery_time_slot}</p></div><span className="rounded-full bg-white/10 px-3 py-2 text-[10px] font-bold">{order.status.replace(/_/g, ' ')}</span></div>
      <div className="mt-6 flex items-center gap-2 text-[10px] text-emerald-100"><RefreshCw size={13} />Live updates every 15 seconds{lastUpdated && <span className="text-white/50">· checked {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}</div>
      {!cancelled ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-7">{steps.map((step) => { const index = statuses.indexOf(step.key); const done = current >= index; const activeStep = current === index || (step.key === 'ORDER_PLACED' && order.status === 'CONFIRMED'); return <div key={step.key} className={'rounded-xl p-3 min-h-28 ' + (done ? 'bg-[#dce6cf] text-[#284532]' : 'bg-white/10 text-white/55')}><span className={'w-7 h-7 rounded-full grid place-items-center ' + (done ? 'bg-[#849a70] text-white' : 'bg-white/10')}>{done ? <Check size={15} /> : <span className="text-[10px]">{index + 1}</span>}</span><strong className={'block text-[11px] mt-3 ' + (activeStep ? 'font-extrabold' : '')}>{step.title}</strong><small className="block text-[9px] mt-1 opacity-75">{step.note}</small></div>; })}</div> : <div className="mt-6 bg-white/10 rounded-xl p-4 text-sm">This order was {order.status.replace(/_/g, ' ').toLowerCase()}. {order.cancellation_reason || order.rejected_reason || ''}</div>}
    </section>
    <div className="grid lg:grid-cols-[1.1fr_.9fr] gap-5">
      <section className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><h2 className="font-serif text-2xl text-[#244735]">Your harvest</h2><div className="divide-y mt-3">{order.items.map((item) => <div key={item.id} className="py-3 flex justify-between text-xs"><span><strong className="block text-gray-800">{item.product_name}</strong><small className="text-gray-500">{item.quantity} {item.unit} × ₹{item.unit_price}</small></span><strong>₹{item.total_price}</strong></div>)}</div><div className="border-t pt-3 text-xs space-y-2"><p className="flex justify-between"><span>Produce subtotal</span><span>₹{order.subtotal}</span></p><p className="flex justify-between"><span>Delivery</span><span>{Number(order.delivery_fee) === 0 ? 'FREE' : 'Rs. ' + order.delivery_fee}</span></p>{Number(order.discount_amount) > 0 && <p className="flex justify-between text-emerald-700"><span>Basket discount</span><span>-Rs. {Number(order.discount_amount).toFixed(2)}</span></p>}<p className="flex justify-between font-bold text-sm"><span>Total</span><span>₹{order.total_amount}</span></p><p className="pt-2 text-gray-500">Payment: {String(order.payment?.method || '').replace(/_/g, ' ')} | {String(order.payment?.status || 'PENDING').replace(/_/g, ' ')}</p>{order.payment?.method === 'CASH_ON_DELIVERY' && order.status === 'CANCELLED' && <p className="rounded-lg bg-emerald-50 p-2 text-emerald-800">No refund is due. Cash was not collected before cancellation.</p>}{order.refund && <p className="text-amber-700">Refund status: {String(order.refund.status).replace(/_/g, ' ')} | Rs. {order.refund.amount}</p>}</div></section>
      <div className="space-y-5"><section className="bg-[#e9eee3] rounded-2xl p-5"><div className="flex items-center gap-2 text-[#627d57]"><Truck size={17} /><h2 className="font-serif text-xl text-[#244735]">Journey details</h2></div><p className="text-xs text-gray-600 mt-3"><strong>Tracking code:</strong> {order.delivery?.tracking_number || 'Being assigned'}</p><p className="text-xs text-gray-600 mt-2"><strong>Distance:</strong> {order.delivery?.distance_km || '—'} km from the farm</p><p className="text-xs text-gray-600 mt-2"><strong>Estimated delivery:</strong> {order.delivery?.estimated_delivery_time || order.scheduled_delivery_time_slot}</p><p className="text-xs text-gray-600 mt-2 flex gap-2"><MapPin size={14} />{order.delivery_address?.address_line}</p></section>
        <section className="rounded-2xl border border-[#e8e8df] bg-white p-5"><h2 className="font-serif text-xl text-[#244735]">Your delivery partner</h2>{partner ? <div className="mt-3 flex items-center gap-3"><div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e9eee3] text-base font-bold text-[#35543d]"><span>{partner.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>{partner.profile_image_url && <img src={partner.profile_image_url} alt={partner.name} className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</div><div className="min-w-0 flex-1"><strong className="block text-sm text-gray-900">{partner.name}</strong><span className="text-xs text-gray-500">{partner.phone}</span></div></div> : <p className="mt-2 text-xs text-gray-500">A delivery partner will be assigned as soon as one is available.</p>}{partner && <div className="mt-4 flex gap-2"><a href={'tel:' + partner.phone} className="inline-flex items-center gap-2 rounded-lg bg-[#244938] px-3 py-2 text-xs font-bold text-white no-underline"><Phone size={14} />Call</a>{partnerPhoneDigits && <a href={'https://wa.me/' + partnerPhoneDigits} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 no-underline"><MessageCircle size={14} />WhatsApp</a>}</div>}</section>
        <section className="bg-white rounded-2xl border border-[#e8e8df] p-5"><div className="flex items-center gap-2"><Package size={16} className="text-[#718768]" /><h2 className="font-serif text-xl text-[#244735]">From your grower</h2></div><p className="text-xs font-bold mt-3">{order.seller?.farm_name}</p><p className="text-[11px] text-gray-500 mt-1">{order.seller?.farm_address}</p>{user?.role === 'CONSUMER' && !shipped && !cancelled && <button onClick={cancelOrder} className="mt-4 text-[10px] text-red-600 font-bold">Cancel order</button>}</section>
        {user?.role === 'CONSUMER' && <section className="bg-white rounded-2xl border border-[#e8e8df] p-5"><h2 className="font-serif text-xl text-[#244735]">Report an issue</h2><p className="text-[11px] text-gray-500 mt-1">Your report will be linked to this order and the farm.</p>{complaintMessage && <p className="text-xs text-emerald-700 mt-3">{complaintMessage}</p>}{!showComplaintForm ? <button onClick={() => setShowComplaintForm(true)} className="mt-3 rounded-lg bg-[#244938] px-3 py-2 text-xs font-bold text-white">Report a harvest or delivery issue</button> : <form onSubmit={submitComplaint} className="mt-3 space-y-3"><select value={complaintSubject} onChange={(event) => setComplaintSubject(event.target.value)} className="w-full rounded-lg border border-gray-200 p-2 text-xs"><option>Product quality</option><option>Delivery issue</option><option>Farmer conduct</option><option>Other</option></select><textarea required minLength={5} value={complaintDescription} onChange={(event) => setComplaintDescription(event.target.value)} placeholder="Describe what happened..." className="w-full min-h-24 rounded-lg border border-gray-200 p-3 text-xs" /><div className="flex gap-2"><button disabled={complaintBusy} className="rounded-lg bg-amber-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{complaintBusy ? 'Sending...' : 'Send report'}</button><button type="button" onClick={() => setShowComplaintForm(false)} className="rounded-lg border px-3 py-2 text-xs">Cancel</button></div></form>}</section>}
      </div>
    </div>
  </div>;
};