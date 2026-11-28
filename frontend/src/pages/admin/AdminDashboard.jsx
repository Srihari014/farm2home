import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, FileText, PackageCheck, ShieldCheck, Sprout, Users, Wallet } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import api from '../../services/api';

const money = (value) => 'Rs. ' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const paymentMethodLabel = (method) => {
  const normalized = String(method || '').toUpperCase();
  if (normalized === 'CASH_ON_DELIVERY' || normalized === 'PAY_ON_DELIVERY') return 'Cash on delivery';
  if (normalized === 'RAZORPAY') return 'Razorpay';
  if (normalized === 'MOCK_TEST') return 'Pay on delivery';
  return normalized.replace(/_/g, ' ').toLowerCase();
};

const actions = [
  { to: '/admin/orders', icon: ClipboardList, title: 'Order oversight', note: 'Fulfillment, payments and delivery status', tone: 'bg-emerald-50 text-emerald-800' },
  { to: '/admin/complaints', icon: FileText, title: 'Consumer reports', note: 'Review complaints and support farm issues', tone: 'bg-amber-50 text-amber-800' },
  { to: '/admin/farmers', icon: Sprout, title: 'Farmer management', note: 'Review applications and selling access', tone: 'bg-lime-50 text-lime-800' },
  { to: '/admin/delivery-partners', icon: PackageCheck, title: 'Delivery partners', note: 'Verify riders and manage assignments', tone: 'bg-sky-50 text-sky-800' },
  { to: '/admin/products', icon: ShieldCheck, title: 'Listing oversight', note: 'Moderate product listings', tone: 'bg-violet-50 text-violet-800' },
  { to: '/admin/reviews', icon: FileText, title: 'Reported reviews', note: 'Resolve customer review reports', tone: 'bg-rose-50 text-rose-800' },
];

export const AdminDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMetrics = async () => {
    setLoading(true);
    const results = await Promise.allSettled([api.get('/admin/metrics'), api.get('/admin/complaints')]);
    if (results[0].status === 'fulfilled') {
      setMetrics(results[0].value.data);
      setError('');
    } else {
      setError(results[0].reason.response?.data?.detail || 'Could not load platform metrics.');
    }
    if (results[1].status === 'fulfilled') {
      const reportData = results[1].value.data || {};
      const reports = [
        ...(reportData.farmers || []).flatMap((group) => (group.complaints || []).map((complaint) => ({ ...complaint, farm_name: group.farmer?.farm_name || 'Farm' }))),
        ...(reportData.unassigned || []).map((complaint) => ({ ...complaint, farm_name: 'Farm not linked' })),
      ].sort((left, right) => new Date(right.created_at || 0) - new Date(left.created_at || 0));
      setComplaints(reports);
    } else {
      setComplaints([]);
    }
    setLoading(false);
  };
  useEffect(() => { fetchMetrics(); }, []);

  if (loading) return <div className="flex justify-center py-24"><div className="h-10 w-10 animate-spin rounded-full border-b-2 border-emerald-700" /></div>;

  const kpis = [
    { label: 'Registered farmers', value: metrics?.total_farmers || 0, note: 'Growers on the marketplace', icon: Sprout, color: 'text-emerald-700' },
    { label: 'Consumers', value: metrics?.total_consumers || 0, note: 'Customer accounts', icon: Users, color: 'text-blue-700' },
    { label: 'All orders', value: metrics?.total_orders || 0, note: (metrics?.pending_orders || 0) + ' currently in progress', icon: ClipboardList, color: 'text-amber-700' },
    { label: 'Delivered sales', value: money(metrics?.total_sales_inr), note: money(metrics?.platform_revenue_inr) + ' platform fees', icon: Wallet, color: 'text-violet-700' },
  ];

  return <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
    <header className="overflow-hidden rounded-3xl bg-[#173b30] px-6 py-7 text-white shadow-sm sm:px-9 sm:py-9"><div className="flex flex-wrap items-end justify-between gap-5"><div><span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#e2cb7e]">Farm2Home operations</span><h1 className="mt-2 font-serif text-3xl sm:text-4xl">Marketplace control center</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-100/75">Oversee orders, customer reports, farmer access, listings and verified delivery partners.</p></div><button onClick={fetchMetrics} className="rounded-xl border border-white/20 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10">Refresh dashboard</button></div></header>

    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{actions.map((action) => { const Icon = action.icon; return <Link key={action.to} to={action.to} className="group flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 no-underline shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span className={'grid h-10 w-10 shrink-0 place-items-center rounded-xl ' + action.tone}><Icon size={18} /></span><span className="min-w-0 flex-1"><strong className="block text-sm text-gray-900">{action.title}</strong><small className="mt-1 block text-[11px] leading-4 text-gray-500">{action.title === 'Consumer reports' ? complaints.length + ' submitted reports to review' : action.note}</small></span><ArrowRight size={15} className="mt-1 text-gray-400 transition group-hover:translate-x-1" /></Link>; })}</section>

    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{kpis.map((item) => { const Icon = item.icon; return <article key={item.label} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-wide text-gray-500">{item.label}</span><Icon size={17} className={item.color} /></div><strong className="mt-3 block text-2xl font-extrabold text-gray-900">{item.value}</strong><span className="mt-1 block text-[10px] text-gray-500">{item.note}</span></article>; })}</section>

    <section className="grid gap-5 lg:grid-cols-[1.4fr_.8fr]">
      <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">Recent performance</span><h2 className="mt-1 text-base font-bold text-gray-900">Orders and delivered sales</h2></div><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[9px] font-bold text-emerald-800">Last six months</span></div><div className="mt-4 h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={metrics?.sales_trend_monthly || []} margin={{ top: 8, right: 10, left: 0, bottom: 2 }}><CartesianGrid strokeDasharray="3 3" stroke="#edf0eb" /><XAxis dataKey="month" tick={{ fontSize: 10 }} /><YAxis yAxisId="sales" tick={{ fontSize: 10 }} /><YAxis yAxisId="orders" orientation="right" tick={{ fontSize: 10 }} /><Tooltip formatter={(value, name) => name === 'Delivered sales' ? money(value) : value} /><Legend /><Line yAxisId="sales" type="monotone" dataKey="sales" name="Delivered sales" stroke="#16845c" strokeWidth={2.5} dot={{ r: 3 }} /><Line yAxisId="orders" type="monotone" dataKey="orders" name="Orders" stroke="#6687bc" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div></article>
      <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"><div><span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">Live workload</span><h2 className="mt-1 text-base font-bold text-gray-900">Order status</h2></div><div className="mt-4 space-y-3">{Object.entries(metrics?.order_status_distribution || {}).map(([status, count]) => <div key={status}><div className="flex justify-between gap-2 text-[10px]"><span className="text-gray-600">{status.replace(/_/g, ' ')}</span><strong>{count}</strong></div><div className="mt-1 h-1.5 rounded-full bg-gray-100"><div className="h-full rounded-full bg-[#5e8b65]" style={{ width: Math.min(100, Math.max(count ? 4 : 0, (count / Math.max(metrics?.total_orders || 1, 1)) * 100)) + '%' }} /></div></div>)}</div></article>
    </section>

    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4"><div><span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">Customer support queue</span><h2 className="mt-1 text-base font-bold text-gray-900">Recent consumer reports</h2></div><Link to="/admin/complaints" className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 no-underline">Review all reports<ArrowRight size={13} /></Link></div>{complaints.length ? <div className="divide-y divide-gray-100">{complaints.slice(0, 4).map((complaint) => <article key={complaint.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong className="text-xs text-gray-900">{complaint.subject}</strong><span className="rounded-full bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-800">{complaint.status}</span></div><p className="mt-1 text-[10px] text-gray-500">{complaint.customer_name} | {complaint.farm_name}{complaint.order_number ? ' | Order #' + complaint.order_number : ''}</p><p className="mt-2 line-clamp-2 text-xs text-gray-600">{complaint.description}</p></div><span className="shrink-0 text-[10px] text-gray-400">{complaint.created_at ? new Date(complaint.created_at).toLocaleDateString() : ''}</span></article>)}</div> : <p className="px-5 py-8 text-center text-xs text-gray-500">No consumer reports have been submitted.</p>}</section>

    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4"><div><span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">Marketplace finance</span><h2 className="mt-1 text-base font-bold text-gray-900">Recent transactions</h2></div><Link to="/admin/orders" className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 no-underline">Open order oversight<ArrowRight size={13} /></Link></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#f7f8f5] text-[10px] uppercase tracking-wide text-gray-500"><tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Farm</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-gray-100">{metrics?.recent_transactions?.length ? metrics.recent_transactions.map((transaction) => <tr key={transaction.id} className="hover:bg-gray-50"><td className="px-4 py-3 font-bold text-gray-900">{transaction.order_number || transaction.transaction_id}</td><td className="px-4 py-3">{transaction.customer}</td><td className="px-4 py-3 text-emerald-800">{transaction.farmer}</td><td className="px-4 py-3 font-bold">{money(transaction.amount)}</td><td className="px-4 py-3 text-gray-500">{paymentMethodLabel(transaction.method)}</td><td className="px-4 py-3"><span className="rounded-full bg-gray-100 px-2 py-1 text-[9px] font-bold text-gray-700">{transaction.status}</span></td></tr>) : <tr><td className="px-4 py-8 text-center text-gray-500" colSpan="6">No transactions to show yet.</td></tr>}</tbody></table></div></section>
  </main>;
};
