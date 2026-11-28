import React, { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, Package, Phone, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const money = (value) => String.fromCodePoint(8377) + Number(value || 0).toFixed(2);
const displayDate = (value) => value ? new Date(value).toLocaleString() : 'Date unavailable';
const paymentLabel = (value) => {
  const method = String(value || '').toUpperCase();
  if (method === 'CASH_ON_DELIVERY' || method === 'PAY_ON_DELIVERY' || method === 'MOCK_TEST') return 'Pay on delivery';
  if (method === 'RAZORPAY') return 'Razorpay';
  return method.replace(/_/g, ' ').toLowerCase() || 'Not recorded';
};

export const ConsumerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const response = await api.get('/orders/');
      setOrders(response.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not load your order history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadOrders(); }, []);

  return <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
    <Link to="/consumer/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-900"><ArrowLeft size={14} />Back to dashboard</Link>
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><span className="text-[10px] uppercase tracking-[.18em] text-amber-700 font-bold">Every basket, in one place</span><h1 className="font-serif text-3xl sm:text-4xl text-[#244735] mt-1">Order history</h1><p className="text-sm text-gray-500 mt-2">Review orders, payment method and delivery progress.</p></div>
      <button onClick={loadOrders} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-bold text-gray-600 disabled:opacity-50"><RefreshCw size={14} />Refresh</button>
    </header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {loading ? <div className="py-16 text-center text-sm text-gray-500">Loading your orders...</div> :
      !orders.length ? <section className="rounded-2xl border bg-white p-10 text-center"><Package size={28} className="mx-auto text-emerald-700" /><h2 className="mt-3 font-bold text-gray-800">No orders yet</h2><p className="mt-1 text-xs text-gray-500">Your farm-to-home purchases will appear here.</p><Link to="/products" className="inline-block mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white">Browse produce</Link></section> :
      <div className="space-y-4">{orders.map((order) => <article key={order.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#f7f7f1] px-4 sm:px-5 py-4">
          <div><strong className="text-sm text-gray-900">Order #{order.order_number}</strong><p className="text-[11px] text-gray-500 mt-1">{displayDate(order.created_at)} | {order.farmer_name || 'Farm'}</p></div>
          <div className="flex flex-wrap gap-2 text-[10px]"><span className="rounded-full bg-white px-2.5 py-1 font-bold text-[#35543d]">{String(order.status || 'PROCESSING').replace(/_/g, ' ')}</span><span className="rounded-full bg-white px-2.5 py-1 text-gray-600">{paymentLabel(order.payment_method)}</span></div>
        </div>
        <div className="px-4 sm:px-5 py-4">
          <div className="divide-y">{(order.items || []).map((item) => <div key={item.id} className="flex justify-between gap-3 py-2 text-xs"><span>{item.product_name} <span className="text-gray-500">x {Number(item.quantity).toLocaleString()} {item.unit}</span></span><strong>{money(item.total_price)}</strong></div>)}</div>
          {order.delivery_partner && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-emerald-50 p-3">
            <div className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-sm font-bold text-emerald-800">
              <span>{order.delivery_partner.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
              {order.delivery_partner.profile_image_url && <img src={order.delivery_partner.profile_image_url} alt={order.delivery_partner.name} className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
            </div>
            <div className="min-w-0 flex-1"><strong className="block text-xs text-gray-900">Delivery partner: {order.delivery_partner.name}</strong><span className="text-[10px] text-gray-500">{order.delivery_partner.phone}</span></div>
            <a href={'tel:' + order.delivery_partner.phone} className="inline-flex items-center gap-1 rounded-lg bg-[#244938] px-2.5 py-2 text-[10px] font-bold text-white no-underline"><Phone size={13} />Call</a>
            {order.delivery_partner.phone.replace(/\D/g, '') && <a href={'https://wa.me/' + order.delivery_partner.phone.replace(/\D/g, '')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-[10px] font-bold text-emerald-800 no-underline"><MessageCircle size={13} />WhatsApp</a>}
          </div>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="text-[11px] text-gray-500">
              <span>Payment: {String(order.payment_status || 'PENDING').replace(/_/g, ' ')}</span>
              <span className="block mt-1">Estimated delivery: {order.estimated_delivery_time || (order.scheduled_delivery_date + ' (' + order.scheduled_delivery_time_slot + ')')}</span>
              {order.payment_method === 'CASH_ON_DELIVERY' && order.status === 'CANCELLED' && <span className="block mt-1 text-emerald-700">No refund due: cash was not collected.</span>}
            </div>
            <div className="flex flex-wrap items-center gap-4"><strong className="text-sm text-[#244735]">Total {money(order.total_amount)}</strong><Link to={'/consumer/orders/' + order.id} className="text-xs font-bold text-amber-800 hover:underline">View order</Link><Link to={'/consumer/complaints?order_id=' + order.id} className="text-xs font-bold text-red-700 hover:underline">Report issue</Link></div>
          </div>
        </div>
      </article>)}</div>
    }
  </main>;
};
