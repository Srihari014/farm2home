import React, { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';

const displayDate = (value) => value ? new Date(value).toLocaleDateString() : 'Date unavailable';
const reasons = ['Harvest quality', 'Incorrect or missing item', 'Farmer conduct', 'Delivery problem', 'Payment or pricing', 'Other'];

export const ConsumerComplaints = () => {
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [reports, setReports] = useState([]);
  const [orderId, setOrderId] = useState(() => searchParams.get('order_id') || '');
  const [reason, setReason] = useState(reasons[0]);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = async () => {
    setLoading(true);
    const [orderResult, reportResult] = await Promise.allSettled([api.get('/orders/'), api.get('/complaints/')]);
    if (orderResult.status === 'fulfilled') {
      const nextOrders = orderResult.value.data || [];
      setOrders(nextOrders);
      setOrderId((current) => nextOrders.some((order) => String(order.id) === String(current)) ? String(current) : String(nextOrders[0]?.id || ''));
    } else {
      setError(orderResult.reason.response?.data?.detail || 'Could not load your orders.');
    }
    if (reportResult.status === 'fulfilled') setReports(reportResult.value.data || []);
    else setError(reportResult.reason.response?.data?.detail || 'Could not load your complaint history.');
    if (orderResult.status === 'fulfilled' && reportResult.status === 'fulfilled') setError('');
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const submitReport = async (event) => {
    event.preventDefault();
    if (!orderId) return;
    setSending(true);
    setError('');
    setMessage('');
    try {
      await api.post('/complaints/', { order_id: Number(orderId), subject: reason, description: description.trim() });
      setDescription('');
      setMessage('Your report was sent to the Farm2Home admin team.');
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not send your report.');
    } finally {
      setSending(false);
    }
  };

  const selectedOrder = orders.find((order) => String(order.id) === String(orderId));

  return <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
    <Link to="/consumer/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-900"><ArrowLeft size={14} />Back to dashboard</Link>
    <header><span className="text-[10px] uppercase tracking-[.18em] text-amber-700 font-bold">Tell us what happened</span><h1 className="font-serif text-3xl sm:text-4xl text-[#244735] mt-1">Report a farmer or order issue</h1><p className="text-sm text-gray-500 mt-2">Choose the order and reason so the admin team can review the correct farm and harvest.</p></header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</div>}
    {loading ? <div className="py-10 text-center text-sm text-gray-500">Loading your orders...</div> :
      <div className="grid lg:grid-cols-[1fr_.9fr] gap-5 items-start">
        <form onSubmit={submitReport} className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="font-bold text-gray-900">Complaint details</h2>
          {!orders.length ? <div className="rounded-xl bg-amber-50 p-4 text-xs text-amber-900">There are no orders linked to your account yet. Place an order first so we can identify the farmer and harvest.</div> : <>
            <label className="block text-xs font-bold text-gray-700">Order and farmer<select required value={orderId} onChange={(event) => setOrderId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white p-3 text-sm font-normal"><option value="">Choose an order</option>{orders.map((order) => <option key={order.id} value={order.id}>#{order.order_number} - {order.farmer_name}</option>)}</select></label>
            {selectedOrder && <p className="rounded-lg bg-[#f5f6ef] p-3 text-xs text-gray-600">This report will be attached to <strong>{selectedOrder.farmer_name}</strong> and order <strong>#{selectedOrder.order_number}</strong>.</p>}
            <label className="block text-xs font-bold text-gray-700">Reason for complaint<select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white p-3 text-sm font-normal">{reasons.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="block text-xs font-bold text-gray-700">What happened?<textarea required minLength={5} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the issue, including the item or delivery details..." className="mt-1.5 w-full min-h-32 rounded-lg border border-gray-200 p-3 text-sm font-normal" /></label>
            <button disabled={sending || !orderId} className="inline-flex items-center gap-2 rounded-lg bg-[#244938] px-4 py-3 text-xs font-bold text-white disabled:opacity-50"><Send size={14} />{sending ? 'Sending report...' : 'Send complaint'}</button>
          </>}
        </form>
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2"><MessageCircle className="text-amber-700" size={18} /><h2 className="font-bold text-gray-900">Your reports</h2></div>
          {!reports.length ? <p className="mt-4 text-xs text-gray-500">Reports you submit will appear here with their review status.</p> : <div className="mt-4 space-y-3">{reports.map((report) => <article key={report.id} className="rounded-xl border border-gray-100 bg-[#fbfaf6] p-3"><div className="flex justify-between gap-2"><strong className="text-xs text-gray-800">{report.subject}</strong><span className="text-[9px] font-bold text-amber-800">{report.status}</span></div><p className="mt-1 text-[10px] text-gray-500">{report.farmer_name || 'Farmer'} | Order {report.order_number || 'not linked'} | {displayDate(report.created_at)}</p><p className="mt-2 text-xs text-gray-600 whitespace-pre-line">{report.description}</p>{report.admin_notes && <p className="mt-2 text-[10px] text-emerald-800">Admin response: {report.admin_notes}</p>}</article>)}</div>}
        </section>
      </div>
    }
  </main>;
};
