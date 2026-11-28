import React, { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const statuses = [
  'ALL', 'PAYMENT_PENDING', 'ORDER_PLACED', 'CONFIRMED', 'ACCEPTED_BY_SELLER',
  'PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED',
  'CANCELLED', 'REFUNDED', 'REJECTED_BY_SELLER',
];
const money = (amount) => 'Rs. ' + Number(amount || 0).toFixed(2);

export const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/orders?status_filter=' + encodeURIComponent(filter));
      setOrders(response.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not load order records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filter]);

  const visibleOrders = orders.filter((order) =>
    [order.order_number, order.consumer_name, order.farmer_name]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
    <Link to="/admin/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500"><ArrowLeft size={14} />Back to operations</Link>
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><span className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-700">Marketplace operations</span><h1 className="mt-1 text-3xl font-extrabold text-gray-900">Order oversight</h1><p className="mt-2 text-sm text-gray-500">Track fulfillment, payments and farm-to-customer handoffs.</p></div>
      <button onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-bold text-gray-600 disabled:opacity-50"><RefreshCw size={14} />Refresh</button>
    </header>
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-w-56 flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2"><Search size={15} className="text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order, customer or farm" className="w-full text-xs outline-none" /></label>
        <select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold">{statuses.map((status) => <option key={status} value={status}>{status === 'ALL' ? 'All order statuses' : status.replace(/_/g, ' ')}</option>)}</select>
        <span className="rounded-full bg-[#eef2e9] px-3 py-2 text-[10px] font-bold text-[#46633f]">{visibleOrders.length} orders</span>
      </div>
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {loading ? <p className="py-14 text-center text-sm text-gray-500">Loading order records...</p> : !visibleOrders.length ? <p className="py-14 text-center text-sm text-gray-500">No matching orders.</p> :
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[850px] text-left text-xs">
          <thead className="border-y bg-[#f7f8f3] text-[10px] uppercase tracking-wide text-gray-500"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Farm</th><th className="p-3">Created / delivery</th><th className="p-3">Payment</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3"></th></tr></thead>
          <tbody className="divide-y divide-gray-100">{visibleOrders.map((order) => <tr key={order.id} className="hover:bg-gray-50">
            <td className="p-3 font-bold text-gray-900">#{order.order_number}</td><td className="p-3">{order.consumer_name}</td><td className="p-3 text-emerald-800">{order.farmer_name}</td>
            <td className="p-3 text-gray-500">{order.created_at ? new Date(order.created_at).toLocaleDateString() : '-'}<small className="block">{order.scheduled_date || 'No delivery date'}</small></td>
            <td className="p-3">{String(order.payment_method || '').replace(/_/g, ' ')}<small className="block text-gray-400">{String(order.payment_status || 'PENDING').replace(/_/g, ' ')}</small></td>
            <td className="p-3 font-bold">{money(order.total_amount)}</td><td className="p-3"><span className="rounded-full bg-[#eef2e9] px-2.5 py-1 text-[9px] font-bold text-[#46633f]">{String(order.status).replace(/_/g, ' ')}</span></td>
            <td className="p-3"><Link to={'/consumer/orders/' + order.id} aria-label={'View order ' + order.order_number} className="text-emerald-700"><ExternalLink size={14} /></Link></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </main>;
};
