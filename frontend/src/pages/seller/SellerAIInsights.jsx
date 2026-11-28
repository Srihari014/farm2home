import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, CircleDollarSign, Package, Sprout, TrendingDown, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../services/api';

const money = (value) => String.fromCodePoint(8377) + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const priceLabel = { IN_RANGE: 'Within suggested range', BELOW_RANGE: 'Below suggested range', ABOVE_RANGE: 'Above suggested range' };

export const SellerAIInsights = () => {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/seller/market-insights')
      .then((response) => { if (active) setInsights(response.data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.detail || 'Could not load your market insights.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const summary = insights?.summary;
  const products = insights?.products || [];

  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
    <Link to="/seller/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-800"><ArrowLeft size={14} />Back to farmer dashboard</Link>
    <header className="rounded-3xl bg-gradient-to-r from-emerald-950 to-teal-900 p-6 text-white shadow-sm sm:p-8"><span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-emerald-200"><BarChart3 size={15} />Your farm's market view</span><h1 className="mt-2 font-serif text-3xl sm:text-4xl">Harvest market insights</h1><p className="mt-2 max-w-2xl text-xs leading-5 text-emerald-100/80">{insights?.farm_name ? insights.farm_name + ' · ' : ''}Track your own listings, delivered sales, remaining stock, and how your prices compare with suggested local market ranges.</p></header>

    {loading ? <div className="rounded-2xl border bg-white py-16 text-center text-sm text-gray-500">Loading your harvest insights...</div> : error ? <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div> : !products.length ? <section className="rounded-2xl border border-gray-200 bg-white p-10 text-center"><Sprout size={30} className="mx-auto text-emerald-700" /><h2 className="mt-3 font-semibold text-gray-900">Add a harvest to see its market insights</h2><p className="mt-1 text-xs text-gray-500">Your crop price range, stock, and sales will appear here after you publish a listing.</p><Link to="/seller/products?add=1" className="mt-4 inline-flex rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white">Add harvest</Link></section> : <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={<Sprout size={17} />} label="Active harvest listings" value={`${summary?.active_listings || 0} / ${summary?.total_listings || 0}`} detail="Approved and in stock" />
        <Metric icon={<Package size={17} />} label="Orders in progress" value={summary?.active_orders || 0} detail={`${summary?.delivered_orders || 0} delivered orders`} />
        <Metric icon={<CircleDollarSign size={17} />} label="Delivered produce sales" value={money(summary?.delivered_revenue_inr)} detail="Produce subtotal, excluding delivery" />
        <Metric icon={<BarChart3 size={17} />} label="Price check" value={summary?.products_with_price_outside_range || 0} detail="Listings outside suggested ranges" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6"><div className="mb-4"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">Recent performance</span><h2 className="mt-1 font-serif text-2xl text-[#244735]">Monthly delivered sales</h2><p className="mt-1 text-[11px] text-gray-500">Your farm's last six months of completed orders.</p></div><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={insights?.monthly_trend || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#edf0e8" /><XAxis dataKey="month" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} tickFormatter={(value) => value >= 1000 ? `${String.fromCodePoint(8377)}${Math.round(value / 1000)}k` : `${String.fromCodePoint(8377)}${value}`} /><Tooltip formatter={(value) => [money(value), 'Delivered sales']} /><Bar dataKey="delivered_revenue_inr" name="Delivered sales" fill="#15966c" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
        <div className="rounded-2xl border border-[#e8e8df] bg-[#f3f5ee] p-5 sm:p-6"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#81907e]">Harvest leaders</span><h2 className="mt-1 font-serif text-2xl text-[#244735]">Your best performers</h2><div className="mt-4 space-y-2">{products.slice(0, 4).map((product, index) => <div key={product.id} className="flex items-center gap-3 rounded-xl bg-white p-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50 text-xs font-bold text-emerald-800">{index + 1}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs text-gray-800">{product.name}</strong><small className="text-[10px] text-gray-500">{product.quantity_sold} {product.unit} sold</small></span><strong className="text-xs text-[#31533d]">{money(product.revenue_inr)}</strong></div>)}</div><p className="mt-3 text-[10px] text-gray-500">Ranked by completed sales revenue.</p></div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"><div className="border-b border-gray-100 px-5 py-4"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">Listing-level insight</span><h2 className="mt-1 font-serif text-2xl text-[#244735]">Your harvest and market prices</h2><p className="mt-1 text-[11px] text-gray-500">Market ranges are advisory estimates for {insights?.district || 'your district'}, {insights?.state || 'your state'}.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[930px] text-left text-xs"><thead className="bg-gray-50 text-[10px] font-bold uppercase tracking-wide text-gray-400"><tr><th className="px-4 py-3">Harvest</th><th className="px-4 py-3">Your price</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Suggested range</th><th className="px-4 py-3">Price check</th><th className="px-4 py-3">30-day sales</th><th className="px-4 py-3">Stock remaining</th><th className="px-4 py-3">Trend</th></tr></thead><tbody className="divide-y divide-gray-100">{products.map((product) => <tr key={product.id} className="hover:bg-gray-50/50"><td className="px-4 py-3"><strong className="block text-gray-900">{product.name}</strong><small className="text-gray-400">{product.category_name || 'Harvest'}</small></td><td className="px-4 py-3 font-bold">{money(product.current_price)} / {product.unit}</td><td className="px-4 py-3">{money(product.market_reference_price)} / {product.unit}</td><td className="px-4 py-3">{money(product.suggested_min_price)} to {money(product.suggested_max_price)}</td><td className="px-4 py-3"><span className={'rounded-full px-2 py-1 text-[9px] font-bold ' + (product.price_position === 'IN_RANGE' ? 'bg-emerald-50 text-emerald-800' : product.price_position === 'BELOW_RANGE' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700')}>{priceLabel[product.price_position]}</span></td><td className="px-4 py-3">{product.quantity_sold_30d} {product.unit}</td><td className="px-4 py-3">{product.stock_quantity} {product.unit}</td><td className="px-4 py-3"><span className="inline-flex items-center gap-1">{product.trend_direction === 'RISING' ? <TrendingUp size={13} className="text-emerald-700" /> : <TrendingDown size={13} className="text-amber-700" />}{product.trend_direction.toLowerCase()}</span></td></tr>)}</tbody></table></div></section>
    </>}
  </main>;
};

const Metric = ({ icon, label, value, detail }) => <article className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"><span className="text-emerald-700">{icon}</span><span className="mt-2 block text-[10px] font-bold uppercase tracking-wide text-gray-400">{label}</span><strong className="mt-1 block text-xl text-[#244735]">{value}</strong><small className="mt-1 block text-[10px] text-gray-500">{detail}</small></article>;
