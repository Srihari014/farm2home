import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleDollarSign, Clock3, Package, Sprout, Star, TrendingDown, Wallet } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const money = (value) => '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const daysUntilExpiry = (product) => {
  if (!product.harvest_date || !product.shelf_life_days) return null;
  const expiry = new Date(product.harvest_date + 'T12:00:00');
  expiry.setDate(expiry.getDate() + Number(product.shelf_life_days));
  return Math.ceil((expiry.getTime() - Date.now()) / 86400000);
};

export const SellerDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [appliedMarkdowns, setAppliedMarkdowns] = useState({});
  const markdownKey = "f2h_markdowns_" + (user?.seller_profile_id || user?.id || "farm");

  const refresh = async () => {
    const results = await Promise.allSettled([
      api.get('/seller/dashboard-stats'), api.get('/seller/orders'), api.get('/seller/wallet'),
      api.get('/products/?seller_id=' + user?.seller_profile_id + '&available_only=false&limit=100')
    ]);
    if (results[0].status === 'fulfilled') setStats(results[0].value.data);
    if (results[1].status === 'fulfilled') setOrders((results[1].value.data || []).slice(0, 5));
    if (results[2].status === 'fulfilled') setWallet(results[2].value.data);
    if (results[3].status === 'fulfilled') setProducts(results[3].value.data.items || []);
    setLoading(false);
  };
  useEffect(() => { refresh(); }, [user?.seller_profile_id]);
  useEffect(() => { try { setAppliedMarkdowns(JSON.parse(localStorage.getItem(markdownKey) || "{}")); } catch { setAppliedMarkdowns({}); } }, [markdownKey]);

  const rescue = useMemo(() => products.map((product) => {
    const days = daysUntilExpiry(product);
    const discount = days == null || days > 3 || days < 0 ? 0 : days <= 1 ? 25 : days === 2 ? 18 : 10;
    return { ...product, days_remaining: days, discount, suggested_price: Math.round(Number(product.price_per_unit) * (1 - discount / 100) * 100) / 100 };
  }).filter((product) => product.discount > 0 && product.stock_quantity > 0 && Math.abs(Number(appliedMarkdowns[product.id] || 0) - Number(product.price_per_unit)) >= 0.005), [products, appliedMarkdowns]);

  const applyMarkdown = async (product) => {
    try { await api.put('/products/' + product.id, { price_per_unit: product.suggested_price }); const next = { ...appliedMarkdowns, [product.id]: product.suggested_price }; setAppliedMarkdowns(next); localStorage.setItem(markdownKey, JSON.stringify(next)); await refresh(); }
    catch (error) { window.alert(error.response?.data?.detail || 'Could not update this harvest price.'); }
  };
  const updateOrder = async (order, status) => {
    try { await api.put('/seller/orders/' + order.id + '/status', { status }); await refresh(); }
    catch (error) { window.alert(error.response?.data?.detail || 'Could not update this order.'); }
  };

  if (loading) return <div className="py-24 text-center text-gray-500">Loading your farm…</div>;
  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
    <section className="rounded-[28px] bg-[#173b30] text-white p-7 sm:p-9 flex flex-col md:flex-row md:items-end justify-between gap-5"><div><span className="text-[10px] uppercase tracking-[.2em] text-[#ddc77a]">THE FARM DESK</span><h1 className="font-serif text-4xl mt-2">{stats?.farm_name || 'Your farm'}</h1><p className="text-sm text-emerald-100/80 mt-2">Good morning, {user?.full_name}. Your harvest is moving.</p></div><div className="flex gap-2"><Link to="/seller/products?add=1" className="rounded-xl bg-[#e3c875] text-[#294536] px-4 py-3 text-xs font-bold">Add harvest</Link><Link to="/seller/ai-insights" className="rounded-xl bg-white/10 border border-white/20 px-4 py-3 text-xs font-bold">Market insights</Link></div></section>
    <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Metric icon={<Sprout size={17} />} label="Active listings" value={stats?.total_products || 0} />
      <Metric icon={<Package size={17} />} label="Orders in progress" value={stats?.pending_orders || 0} tint="amber" />
      <Metric icon={<CircleDollarSign size={17} />} label="Delivered earnings" value={money(wallet?.earned_total)} />
      <Metric icon={<Star size={17} />} label="Grower rating" value={(stats?.average_rating || '5.0') + ' ★'} tint="gold" />
    </section>
    <section className="grid lg:grid-cols-2 gap-5">
      <div className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><div className="flex items-center justify-between mb-4"><div><span className="text-[10px] uppercase tracking-widest text-[#82917e]">ORDER VALUE LEDGER</span><h2 className="font-serif text-2xl text-[#244735] mt-1">Farmer wallet</h2></div><Wallet className="text-[#738765]" /></div>
        <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-[#edf2e8] p-4"><span className="text-[10px] uppercase text-[#71816a]">Delivered earnings</span><strong className="block text-2xl text-[#2a4937] mt-1">{money(wallet?.earned_total)}</strong></div><div className="rounded-xl bg-[#f5efe1] p-4"><span className="text-[10px] uppercase text-[#96805c]">Active order value</span><strong className="block text-2xl text-[#685338] mt-1">{money(wallet?.pending_total)}</strong></div></div>
        <p className="text-[10px] text-gray-400 mt-3">Order-value view from produce subtotals. Bank payouts are not connected.</p><div className="mt-4 divide-y divide-gray-100">{(wallet?.transactions || []).slice(0, 4).map((row) => <div key={row.order_id} className="py-2.5 flex items-center justify-between text-xs"><span><strong className="text-gray-700">#{row.order_number}</strong><small className="block text-gray-400 mt-1">{row.date} · {row.status.replace(/_/g, ' ')}</small></span><strong className="text-[#31533d]">{money(row.amount)}</strong></div>)}</div>{!wallet?.transactions?.length && <p className="text-xs text-gray-400 py-4">Order transactions will appear here.</p>}<Link to="/seller/orders" className="inline-flex items-center gap-1 text-[10px] font-bold text-[#a76349] mt-2">View all orders <ArrowRight size={13} /></Link>
      </div>
      <div className="bg-[#f0e9dc] rounded-2xl p-5 sm:p-6"><div className="flex items-center gap-2"><TrendingDown className="text-[#a5684d]" size={19} /><div><span className="text-[10px] uppercase tracking-widest text-[#96765a]">WASTE LESS, SELL FRESH</span><h2 className="font-serif text-2xl text-[#624c3d] mt-1">Harvest rescue</h2></div></div><p className="text-[10px] text-[#8f765f] mt-2">Suggested markdowns for produce nearing its best window. You approve each price change.</p>
        {rescue.length ? <div className="mt-4 space-y-2">{rescue.map((product) => <div key={product.id} className="bg-white/80 rounded-xl p-3 flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-[#efe4d7] grid place-items-center text-[#a56d4d]"><Sprout size={17} /></div><div className="flex-1 min-w-0"><strong className="block text-xs text-[#654e3e] truncate">{product.name}</strong><small className="text-[10px] text-gray-500">{product.days_remaining} days left · {product.stock_quantity} {product.unit} · suggest {product.discount}% off</small><small className="block text-[10px] text-[#a25e43]">New price {money(product.suggested_price)} / {product.unit}</small></div><button onClick={() => applyMarkdown(product)} className="rounded-lg bg-[#9e6549] text-white px-3 py-2 text-[10px] font-bold">Apply</button></div>)}</div> : <div className="mt-5 rounded-xl bg-white/60 p-5 text-xs text-[#806d5c]">No active listings are close to their shelf-life date.</div>}
      </div>
    </section>
    {stats?.low_stock_alerts?.length > 0 && <section className="rounded-2xl bg-[#f5ead0] p-4"><strong className="text-xs text-[#7a6038]">Stock needs attention</strong><p className="text-xs text-[#806e50] mt-1">{stats.low_stock_alerts.map((item) => item.name + ' (' + item.stock_quantity + ' ' + item.unit + ')').join(' · ')}</p></section>}
    <section className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><div className="flex justify-between items-center mb-4"><div><span className="text-[10px] uppercase tracking-widest text-[#82917e]">FULFILLMENT</span><h2 className="font-serif text-2xl text-[#244735] mt-1">Latest orders</h2></div><Link to="/seller/orders" className="text-[10px] font-bold text-[#a76349]">All orders →</Link></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="text-gray-400 border-b"><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Delivery</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3"></th></tr></thead><tbody className="divide-y">{orders.map((order) => <tr key={order.id}><td className="p-3 font-bold">#{order.order_number}</td><td className="p-3">{order.consumer_name}</td><td className="p-3">{order.scheduled_delivery_date}</td><td className="p-3 font-bold">{money(order.subtotal)}</td><td className="p-3">{order.status.replace(/_/g, ' ')}</td><td className="p-3 text-right">{order.status === 'ORDER_PLACED' && <button onClick={() => updateOrder(order, 'ACCEPTED_BY_SELLER')} className="rounded-lg bg-[#244938] text-white px-3 py-2">Accept</button>}{order.status === 'ACCEPTED_BY_SELLER' && <button onClick={() => updateOrder(order, 'PREPARING')} className="rounded-lg bg-[#244938] text-white px-3 py-2">Prepare</button>}{order.status === 'PREPARING' && <button onClick={() => updateOrder(order, 'OUT_FOR_DELIVERY')} className="rounded-lg bg-[#244938] text-white px-3 py-2">Dispatch</button>}{order.status === 'OUT_FOR_DELIVERY' && <button onClick={() => updateOrder(order, 'DELIVERED')} className="rounded-lg bg-[#244938] text-white px-3 py-2">Delivered</button>}</td></tr>)}</tbody></table></div>
      {!orders.length && <div className="py-8 text-center text-xs text-gray-400"><Clock3 size={18} className="mx-auto mb-2" />No orders yet.</div>}
    </section>
  </div>;
};

const Metric = ({ icon, label, value, tint }) => <div className="bg-white rounded-2xl border border-[#e8e8df] p-4"><span className="text-[#83917f]">{icon}</span><span className="block text-[10px] uppercase tracking-wide text-gray-400 mt-2">{label}</span><strong className={'block mt-1 text-xl ' + (tint === 'amber' ? 'text-amber-700' : tint === 'gold' ? 'text-[#a47a2f]' : 'text-[#254233]')}>{value}</strong></div>;