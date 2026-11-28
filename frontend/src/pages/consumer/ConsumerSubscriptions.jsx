import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Pause, Play, ShoppingBasket, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { CartDrawer } from '../../components/CartDrawer';

export const ConsumerSubscriptions = () => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [loadedBasketName, setLoadedBasketName] = useState('');
  const { addItemsToCart } = useCart();

  const load = async () => {
    setLoading(true);
    const results = await Promise.allSettled([api.get('/subscriptions/'), api.get('/products/?limit=100')]);
    if (results[0].status === 'fulfilled') setSubscriptions(results[0].value.data || []);
    else setError(results[0].reason.response?.data?.detail || 'Could not load recurring baskets.');
    if (results[1].status === 'fulfilled') setProducts(results[1].value.data.items || []);
    setLoading(false);
    setBusyId(null);
  };

  useEffect(() => { load(); }, []);

  const setStatus = async (subscription, status) => {
    setBusyId(subscription.id);
    setError('');
    try {
      await api.put('/subscriptions/' + subscription.id, { status });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not update this recurring basket.');
      setBusyId(null);
    }
  };

  const deleteBasket = async (subscription) => {
    const basketName = (subscription.cadence === 'DAILY' ? 'Daily' : 'Weekly') + ' basket';
    if (!window.confirm('Delete this ' + basketName.toLowerCase() + ' from ' + subscription.farm_name + '?')) return;
    setBusyId(subscription.id);
    setError('');
    try {
      await api.delete('/subscriptions/' + subscription.id);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not delete this recurring basket.');
      setBusyId(null);
    }
  };

  const loadBasket = (subscription) => {
    const basketItems = subscription.items || [];
    const entries = basketItems.map((item) => ({
      product: products.find((product) => String(product.id) === String(item.product_id)),
      quantity: Number(item.quantity),
    }));
    if (!entries.length || entries.some((entry) => !entry.product)) {
      setError('Some products in this recurring basket are no longer available, so it was not added.');
      return;
    }
    if (!addItemsToCart(entries)) {
      setError('Could not add this recurring basket. Please try again.');
      return;
    }
    setError('');
    setLoadedBasketName((subscription.cadence === 'DAILY' ? 'Daily' : 'Weekly') + ' basket added to your cart.');
  };

  return <><main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
    <Link to="/consumer/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500"><ArrowLeft size={14} />Back to your dashboard</Link>
    <header className="flex flex-wrap items-end justify-between gap-3"><div><span className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-700">Your planned baskets</span><h1 className="mt-1 font-serif text-3xl text-[#244735]">Recurring baskets</h1><p className="mt-2 text-sm text-gray-500">View, load, pause or remove your saved farm baskets.</p></div><Link to="/consumer/dashboard" className="rounded-xl bg-[#244938] px-4 py-2.5 text-xs font-bold text-white">Build a recurring basket</Link></header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {loadedBasketName && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><span>{loadedBasketName}</span><button onClick={() => setCartOpen(true)} className="rounded-lg bg-[#244938] px-4 py-2 text-xs font-bold text-white">View cart</button></div>}
    {loading ? <div className="rounded-2xl border bg-white py-16 text-center text-sm text-gray-500">Loading your recurring baskets...</div> : !subscriptions.length ? <section className="rounded-2xl border border-gray-200 bg-white p-10 text-center"><ShoppingBasket className="mx-auto text-[#718768]" size={30} /><h2 className="mt-3 font-semibold text-gray-900">No recurring baskets yet</h2><p className="mt-1 text-xs text-gray-500">Build a daily or weekly basket from a nearby farm on your dashboard.</p><Link to="/consumer/dashboard" className="mt-4 inline-block text-xs font-bold text-emerald-800">Create a basket</Link></section> :
      <div className="grid gap-4 md:grid-cols-2">{subscriptions.map((subscription) => <article key={subscription.id} className="rounded-2xl border border-[#e7e8df] bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#80907b]"><CalendarDays size={13} />{subscription.cadence}</span><h2 className="mt-1 text-sm font-bold text-[#294536]">{subscription.farm_name}</h2><p className="mt-1 text-[10px] text-gray-400">Next basket date: {subscription.next_delivery_date}</p></div><span className={'rounded-full px-2.5 py-1 text-[9px] font-bold ' + (subscription.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-800' : 'bg-gray-100 text-gray-600')}>{subscription.status}</span></div>
        <div className="mt-4 space-y-2">{(subscription.items || []).map((item) => <div key={item.product_id} className="flex items-center gap-3 rounded-xl bg-[#f7f8f3] p-2.5"><img src={item.primary_image || ''} alt="" className="h-10 w-10 rounded-lg bg-white object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /><span className="min-w-0 flex-1"><strong className="block truncate text-xs text-gray-800">{item.product_name}</strong><small className="text-[10px] text-gray-500">{item.quantity} {item.unit}</small></span></div>)}</div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-4"><button disabled={busyId === subscription.id} onClick={() => loadBasket(subscription)} className="rounded-lg bg-[#244938] px-3 py-2 text-[10px] font-bold text-white">Load basket</button><button disabled={busyId === subscription.id} onClick={() => setStatus(subscription, subscription.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-[10px] font-bold text-gray-600 disabled:opacity-50">{subscription.status === 'ACTIVE' ? <Pause size={12} /> : <Play size={12} />}{subscription.status === 'ACTIVE' ? 'Pause' : 'Resume'}</button><button disabled={busyId === subscription.id} onClick={() => deleteBasket(subscription)} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-100 px-3 py-2 text-[10px] font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 size={12} />Delete basket</button></div>
      </article>)}</div>}
  </main>{cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}</>;
};
