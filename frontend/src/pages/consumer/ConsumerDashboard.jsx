import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Heart, MapPin, Package, Pause, Play, Plus, ShoppingBasket, Star } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { CartDrawer } from '../../components/CartDrawer';

const money = (value) => '₹' + Number(value || 0).toFixed(0);
const formatAlertTime = (value) => { const date = value ? new Date(value) : null; return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''; }

export const ConsumerDashboard = () => {
  const { user } = useAuth();
  const firstName = (user?.full_name || user?.name || user?.email?.split('@')[0] || '').trim().split(/\s+/)[0] || 'there';
  const { addItemsToCart } = useCart();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState(() => ({
    label: 'Home', recipient_name: user?.full_name || '', phone: user?.phone || '',
    house_building: '', street: '', area: '', landmark: '', city: 'Hyderabad',
    district: '', state: 'Telangana', pin_code: '', latitude: 17.4401, longitude: 78.3489,
  }));
  const [notifications, setNotifications] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [cadence, setCadence] = useState('WEEKLY');
  const [sellerId, setSellerId] = useState('');
  const [addressId, setAddressId] = useState('');
  const [basketIds, setBasketIds] = useState([]);
  const [basketQuantities, setBasketQuantities] = useState({});
  const [reviewOrder, setReviewOrder] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [loadedBasketName, setLoadedBasketName] = useState('');
  const wishlistKey = 'f2h_wishlist_' + (user?.id || 'guest');

  const load = async () => {
    const results = await Promise.allSettled([api.get('/orders/'), api.get('/locations/addresses'), api.get('/notifications/'), api.get('/subscriptions/'), api.get('/products/?limit=100')]);
    if (results[0].status === 'fulfilled') setOrders(results[0].value.data || []);
    if (results[1].status === 'fulfilled') {
      const savedAddresses = results[1].value.data || [];
      setAddresses(savedAddresses);
      setAddressId((current) => current || String(savedAddresses.find((entry) => entry.is_default)?.id || savedAddresses[0]?.id || ''));
    }
    if (results[2].status === 'fulfilled') setNotifications(results[2].value.data || []);
    if (results[3].status === 'fulfilled') setSubscriptions(results[3].value.data || []);
    if (results[4].status === 'fulfilled') setProducts(results[4].value.data.items || []);
    setBusy(false);
  };

  useEffect(() => {
    try { setSavedIds(JSON.parse(localStorage.getItem(wishlistKey) || '[]')); } catch { setSavedIds([]); }
    load();
  }, [user?.id]);

  useEffect(() => {
    if (window.location.hash === '#consumer-favorites') {
      window.requestAnimationFrame(() => document.getElementById('consumer-favorites')?.scrollIntoView({ behavior: 'smooth' }));
    }
  }, []);

  const sellers = useMemo(() => {
    const farms = new Map();
    products.filter((product) => product.category_name === 'Vegetables').forEach((product) => farms.set(product.seller_id, product.seller_farm_name));
    return Array.from(farms.entries());
  }, [products]);
  useEffect(() => { if (!sellerId && sellers.length) setSellerId(String(sellers[0][0])); }, [sellerId, sellers]);
  const basketProducts = products.filter((product) => product.category_name === 'Vegetables' && String(product.seller_id) === String(sellerId));
  const basketStep = (product) => {
    const unit = String(product.unit || '').toLowerCase();
    const minimum = Number(product.min_order_quantity) || 0;
    if (['kg', 'kilogram', 'kilograms', 'litre', 'liter', 'l'].includes(unit)) return 0.5;
    if (['gram', 'g'].includes(unit)) return minimum || 50;
    return 1;
  };
  const basketQuantity = (product) => basketQuantities[product.id] ?? Math.min(Number(product.stock_quantity) || 0, Number(product.min_order_quantity) || basketStep(product));
  const toggleBasketProduct = (product) => {
    const selected = basketIds.includes(product.id);
    setBasketIds((current) => selected ? current.filter((id) => id !== product.id) : [...current, product.id]);
    if (selected) setBasketQuantities((current) => { const next = { ...current }; delete next[product.id]; return next; });
    else setBasketQuantities((current) => ({ ...current, [product.id]: basketQuantity(product) }));
  };
  const changeBasketQuantity = (product, direction) => {
    const step = basketStep(product);
    const minimum = Math.min(Number(product.stock_quantity) || step, Number(product.min_order_quantity) || step);
    setBasketQuantities((current) => {
      const existing = current[product.id] ?? Math.min(Number(product.stock_quantity) || step, Number(product.min_order_quantity) || step);
      const next = Math.max(minimum, Math.min(Number(product.stock_quantity), existing + direction * step));
      return { ...current, [product.id]: Number(next.toFixed(3)) };
    });
  };
  const favorites = products.filter((product) => savedIds.includes(product.id));

  const addAddress = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/locations/addresses', newAddress);
      setShowAddressForm(false);
      setNewAddress((current) => ({ ...current, house_building: '', street: '', area: '', landmark: '', pin_code: '' }));
      await load();
    } catch (error) {
      window.alert(error.response?.data?.detail || 'Could not save this delivery address.');
      setBusy(false);
    }
  };
  const makeDefaultAddress = async (address) => {
    try {
      await api.put('/locations/addresses/' + address.id + '/default');
      await load();
    } catch (error) {
      window.alert(error.response?.data?.detail || 'Could not update the default address.');
    }
  };

  const createSubscription = async () => {
    if (!addressId || !basketIds.length) return;
    setBusy(true);
    try {
      await api.post('/subscriptions/', { cadence, address_id: Number(addressId), items: basketIds.map((id) => ({ product_id: id, quantity: basketQuantities[id] ?? basketQuantity(products.find((product) => product.id === id)) })) });
      setBasketIds([]);
      setBasketQuantities({});
      await load();
    } catch (error) { window.alert(error.response?.data?.detail || 'Could not save this recurring basket.'); setBusy(false); }
  };
  const updateSubscription = async (subscription, status) => { await api.put('/subscriptions/' + subscription.id, { status }); await load(); };
  const loadBasket = (subscription) => {
    const basketItems = subscription.items || [];
    const entries = basketItems.map((item) => ({
      product: products.find((entry) => String(entry.id) === String(item.product_id)),
      quantity: Number(item.quantity),
    }));
    if (!entries.length || entries.some((entry) => !entry.product)) {
      window.alert('Some products in this recurring basket are no longer available, so it was not added.');
      return;
    }
    if (!addItemsToCart(entries)) {
      window.alert('Could not add this recurring basket. Please try again.');
      return;
    }
    setLoadedBasketName((subscription.cadence === 'DAILY' ? 'Daily' : 'Weekly') + ' basket added to your cart.');
  };
  const markRead = async (notification) => {
    if (!notification.is_read) {
      await api.put('/notifications/' + notification.id + '/read');
      setNotifications((current) => current.map((entry) => entry.id === notification.id ? { ...entry, is_read: true } : entry));
    }
    if (notification.link_url) navigate(notification.link_url);
  };
  const submitReview = async (event) => {
    event.preventDefault();
    try {
      await api.post('/reviews/', { order_id: reviewOrder.id, overall_rating: rating, freshness_rating: rating, quality_rating: rating, packaging_rating: rating, communication_rating: rating, comment });
      setReviewOrder(null); setComment(''); await load();
    } catch (error) { window.alert(error.response?.data?.detail || 'Could not submit review.'); }
  };

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
    <section className="rounded-[28px] bg-[#173b30] text-white p-7 sm:p-9 flex flex-col md:flex-row md:items-end justify-between gap-5"><div><span className="text-[10px] uppercase tracking-[.2em] text-[#e0c778]">Your kitchen, closer to the field</span><h1 className="font-serif text-4xl mt-2">Welcome back, {firstName}.</h1><p className="text-sm text-emerald-100/80 mt-2">Orders, favorite growers and your next basket in one place.</p></div><div className="flex flex-wrap gap-2"><Link to="/consumer/orders" className="rounded-xl border border-white/20 px-4 py-3 text-xs font-bold text-white">Order history</Link><Link to="/consumer/subscriptions" className="rounded-xl border border-white/20 px-4 py-3 text-xs font-bold text-white">Recurring baskets</Link><Link to="/consumer/complaints" className="rounded-xl border border-white/20 px-4 py-3 text-xs font-bold text-white">Report a farmer</Link><Link to="/products" className="rounded-xl bg-[#e4c875] text-[#294536] px-4 py-3 text-xs font-bold w-fit">Explore the market</Link></div></section>

    <div className="grid lg:grid-cols-[1.45fr_.75fr] gap-6">
      <section className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><div className="flex justify-between mb-5"><div><span className="text-[10px] uppercase tracking-[.18em] text-[#81907e]">SET A RHYTHM</span><h2 className="font-serif text-2xl text-[#244735] mt-1">Vegetable subscription</h2><p className="text-xs text-gray-500 mt-1">Build a recurring basket from one nearby farm.</p></div><CalendarDays className="text-[#718768]" /></div>
        <div className="grid sm:grid-cols-3 gap-3 mb-4">
          <label className="text-[10px] font-bold text-gray-500 uppercase">Grower<select value={sellerId} onChange={(event) => { setSellerId(event.target.value); setBasketIds([]); setBasketQuantities({}); }} className="block w-full mt-1 rounded-lg border border-gray-200 p-2.5 text-xs text-gray-700">{sellers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label className="text-[10px] font-bold text-gray-500 uppercase">Repeat<select value={cadence} onChange={(event) => setCadence(event.target.value)} className="block w-full mt-1 rounded-lg border border-gray-200 p-2.5 text-xs text-gray-700"><option value="DAILY">Daily basket</option><option value="WEEKLY">Weekly basket</option></select></label>
          <label className="text-[10px] font-bold text-gray-500 uppercase">Deliver to<select value={addressId} onChange={(event) => setAddressId(event.target.value)} className="block w-full mt-1 rounded-lg border border-gray-200 p-2.5 text-xs text-gray-700">{addresses.map((address) => <option key={address.id} value={address.id}>{address.label} · {address.area || address.city}</option>)}</select></label>
        </div>
        <div className="grid sm:grid-cols-2 gap-2">{basketProducts.map((product) => { const selected = basketIds.includes(product.id); const quantity = basketQuantity(product); const step = basketStep(product); const minimum = Math.min(Number(product.stock_quantity) || step, Number(product.min_order_quantity) || step); return <div key={product.id} className="flex items-center gap-3 rounded-xl border border-[#edede6] p-3 hover:border-[#9cae8a]"><input type="checkbox" checked={selected} onChange={() => toggleBasketProduct(product)} className="accent-emerald-800" aria-label={'Select ' + product.name} /><img src={product.primary_image} alt="" className="w-10 h-10 rounded-lg object-cover bg-gray-100" /><span className="flex-1 min-w-0"><strong className="block truncate text-xs text-[#304637]">{product.name}</strong><small className="text-[10px] text-gray-500">{money(product.price_per_unit)} / {product.unit}</small></span>{selected && <div className="flex items-center rounded-lg border border-gray-200"><button type="button" disabled={quantity <= minimum} onClick={() => changeBasketQuantity(product, -1)} aria-label={'Decrease ' + product.name} className="px-2 py-1 text-xs disabled:opacity-30">-</button><span className="min-w-12 text-center text-[10px] font-bold">{quantity} {product.unit}</span><button type="button" disabled={quantity >= Number(product.stock_quantity)} onClick={() => changeBasketQuantity(product, 1)} aria-label={'Increase ' + product.name} className="px-2 py-1 text-xs disabled:opacity-30">+</button></div>}</div>; })}
          {!basketProducts.length && <p className="text-xs text-gray-500">Vegetable baskets will appear when produce is listed.</p>}</div>
        <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"><p className="text-[10px] text-gray-400 max-w-lg">The next basket date is saved. Load the basket when ready and confirm checkout; recurring payment is not enabled.</p><button onClick={createSubscription} disabled={busy || !addressId || !basketIds.length} className="rounded-xl bg-[#244938] disabled:opacity-40 text-white px-4 py-2.5 text-xs font-bold inline-flex items-center gap-2"><Plus size={15} />{busy ? 'Saving…' : 'Save recurring basket'}</button></div>
      </section>
      <section id="consumer-favorites" className="bg-[#e9eee3] rounded-2xl p-5 sm:p-6"><div className="flex items-center justify-between"><div><span className="text-[10px] uppercase tracking-[.18em] text-[#71806d]">A LITTLE LIST</span><h2 className="font-serif text-2xl text-[#244735] mt-1">Saved favorites</h2></div><Heart className="text-[#b26d55]" size={19} />
        </div>{favorites.length ? <div className="mt-4 space-y-2">{favorites.slice(0, 4).map((product) => <div key={product.id} className="bg-white/80 rounded-xl p-3 flex items-center gap-3"><img src={product.primary_image} alt="" className="w-11 h-11 rounded-lg object-cover" /><span className="flex-1 min-w-0"><strong className="block truncate text-xs">{product.name}</strong><small className="text-gray-500">{money(product.price_per_unit)} / {product.unit}</small></span><Link to={'/products/' + product.id} className="text-[#b16d51]">→</Link></div>)}</div> : <p className="mt-4 text-xs text-[#71806d]">Tap the heart on any market listing to keep it here.</p>}<Link to="/products" className="inline-block mt-4 text-[11px] font-bold text-[#9d6148]">Find something to save →</Link></section>
    </div>

    {loadedBasketName && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><span>{loadedBasketName}</span><button onClick={() => setCartOpen(true)} className="rounded-lg bg-[#244938] px-4 py-2 text-xs font-bold text-white">View cart</button></div>}

    {subscriptions.length > 0 && <section className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><div className="flex items-center gap-2 mb-4"><ShoppingBasket size={18} className="text-[#758b69]" /><h2 className="font-serif text-2xl text-[#244735]">Upcoming subscription baskets</h2></div><div className="grid md:grid-cols-2 gap-3">{subscriptions.map((subscription) => <article key={subscription.id} className="rounded-xl border border-[#e9e9e2] p-4 flex flex-col gap-3"><div className="flex justify-between gap-3"><div><strong className="text-sm text-[#2d4435]">{subscription.cadence === 'DAILY' ? 'Daily' : 'Weekly'} basket · {subscription.farm_name}</strong><p className="text-[11px] text-gray-500 mt-1">{subscription.items.map((item) => item.product_name + ' × ' + item.quantity).join(' · ')}</p><p className="text-[10px] text-gray-400 mt-2">Next reminder: {subscription.next_delivery_date}</p></div><span className={'h-fit px-2 py-1 rounded-full text-[9px] font-bold ' + (subscription.status === 'ACTIVE' ? 'bg-[#e7efdf] text-[#557247]' : 'bg-gray-100 text-gray-500')}>{subscription.status}</span></div><div className="flex gap-2"><button onClick={() => loadBasket(subscription)} className="rounded-lg bg-[#244938] text-white px-3 py-2 text-[10px] font-bold">Load this basket</button><button onClick={() => updateSubscription(subscription, subscription.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')} className="rounded-lg border border-gray-200 px-3 py-2 text-[10px] font-bold text-gray-600 inline-flex items-center gap-1">{subscription.status === 'ACTIVE' ? <Pause size={12} /> : <Play size={12} />}{subscription.status === 'ACTIVE' ? 'Pause' : 'Resume'}</button></div></article>)}</div></section>}

    <section className="grid lg:grid-cols-[1.5fr_.7fr] gap-6">
      <div className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><div className="flex justify-between items-center mb-4"><div><span className="text-[10px] uppercase tracking-[.18em] text-[#81907e]">FROM FARM TO DOOR</span><h2 className="font-serif text-2xl text-[#244735] mt-1">Live order tracking</h2></div><Package className="text-[#718768]" /></div>
        {orders.length ? <div className="space-y-3">{orders.map((order) => <article key={order.id} className="rounded-xl border border-[#edede7] p-4"><div className="flex justify-between gap-4"><div><strong className="text-xs text-[#2b4435]">#{order.order_number}</strong><p className="text-[10px] text-gray-500 mt-1">{order.farmer_name} · {order.scheduled_delivery_date} · {order.scheduled_delivery_time_slot}</p></div><span className="text-[10px] font-bold text-[#607e54]">{order.status.replace(/_/g, ' ')}</span></div><div className="flex flex-wrap gap-1 mt-3">{['ORDER_PLACED', 'ACCEPTED_BY_SELLER', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'].map((step, index) => <span key={step} className={'h-1.5 flex-1 min-w-6 rounded-full ' + (['ORDER_PLACED', 'CONFIRMED', 'ACCEPTED_BY_SELLER', 'PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED'].indexOf(order.status) >= index ? 'bg-[#729163]' : 'bg-[#e8e9e2]')} />)}</div><div className="flex justify-between items-center mt-3"><span className="text-xs font-bold">{money(order.total_amount)}</span><div className="flex gap-3"><Link to={'/consumer/orders/' + order.id} className="text-[10px] text-[#a76349] font-bold">Live progress →</Link>{order.status === 'DELIVERED' && !order.has_reviewed && <button onClick={() => setReviewOrder(order)} className="text-[10px] text-[#607e54] font-bold">Review</button>}</div></div></article>)}</div> : <div className="rounded-xl bg-[#f6f6f0] p-5 text-xs text-gray-500">Your first farm-to-door order will show up here.<Link to="/products" className="block mt-2 font-bold text-[#a76349]">Browse the market →</Link></div>}
      </div>
      <div className="bg-[#f0e9dc] rounded-2xl p-5 sm:p-6"><div className="flex items-center gap-2 mb-4"><Bell size={17} className="text-[#a97050]" /><div><span className="text-[10px] uppercase tracking-widest text-[#947658]">GOOD TO KNOW</span><h2 className="font-serif text-2xl text-[#624c3d]">Farm alerts</h2></div></div>
        {notifications.length ? <div className="space-y-2 max-h-80 overflow-auto">{notifications.slice(0, 7).map((notice) => <button key={notice.id} onClick={() => markRead(notice)} className={'w-full text-left rounded-xl p-3 ' + (notice.is_read ? 'bg-white/50' : 'bg-white')}><span className="flex justify-between text-[10px] font-bold text-[#785d48]"><span>{notice.title}</span>{!notice.is_read && <span className="text-[#b96e4e]">NEW</span>}</span><span className="block mt-1 text-[10px] leading-4 text-gray-600">{notice.message}</span>{formatAlertTime(notice.created_at) && <time dateTime={notice.created_at} className="mt-1.5 block text-[9px] text-gray-400">{formatAlertTime(notice.created_at)}</time>}</button>)}</div> : <p className="text-xs text-[#856f58]">Order updates and grower news will arrive here.</p>}
      </div>
    </section>

    <section className="bg-white rounded-2xl border border-[#e8e8df] p-5 sm:p-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><MapPin size={17} className="text-[#718768]" /><div><h2 className="font-serif text-2xl text-[#244735]">Your delivery places</h2><p className="text-[10px] text-gray-500">Choose one of these saved addresses during checkout.</p></div></div><button onClick={() => setShowAddressForm((open) => !open)} className="rounded-lg border border-[#244938] px-3 py-2 text-[10px] font-bold text-[#244938]">{showAddressForm ? 'Close form' : 'Add address'}</button></div><div className="flex flex-wrap gap-3">{addresses.map((address) => <div key={address.id} className="min-w-48 rounded-xl bg-[#f6f6f0] px-4 py-3 text-xs"><div className="flex items-center justify-between gap-2"><strong>{address.label}</strong>{address.is_default ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-800">DEFAULT</span> : <button onClick={() => makeDefaultAddress(address)} className="text-[9px] font-bold text-emerald-800">Make default</button>}</div><p className="mt-1 text-gray-500">{address.house_building}, {address.street}, {address.area || address.city}</p><small className="text-gray-400">{address.city} {address.pin_code}</small></div>)}</div>{showAddressForm && <form onSubmit={addAddress} className="mt-4 grid gap-2 rounded-xl border border-gray-100 bg-[#fafaf6] p-4 sm:grid-cols-2 lg:grid-cols-3"><label className="text-[10px] font-bold text-gray-500">Address label<select value={newAddress.label} onChange={(event) => setNewAddress({ ...newAddress, label: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-2 text-xs font-normal"><option>Home</option><option>Work</option><option>Other</option></select></label><input required placeholder="Recipient name" value={newAddress.recipient_name} onChange={(event) => setNewAddress({ ...newAddress, recipient_name: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input required placeholder="Phone number" value={newAddress.phone} onChange={(event) => setNewAddress({ ...newAddress, phone: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input required placeholder="House / building" value={newAddress.house_building} onChange={(event) => setNewAddress({ ...newAddress, house_building: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input required placeholder="Street / colony" value={newAddress.street} onChange={(event) => setNewAddress({ ...newAddress, street: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input placeholder="Area" value={newAddress.area} onChange={(event) => setNewAddress({ ...newAddress, area: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input placeholder="Landmark" value={newAddress.landmark} onChange={(event) => setNewAddress({ ...newAddress, landmark: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input required placeholder="City" value={newAddress.city} onChange={(event) => setNewAddress({ ...newAddress, city: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input required placeholder="State" value={newAddress.state} onChange={(event) => setNewAddress({ ...newAddress, state: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><input required placeholder="PIN code" value={newAddress.pin_code} onChange={(event) => setNewAddress({ ...newAddress, pin_code: event.target.value })} className="rounded-lg border border-gray-200 p-2 text-xs" /><div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3"><button type="button" onClick={() => setShowAddressForm(false)} className="rounded-lg px-3 py-2 text-[10px] text-gray-500">Cancel</button><button disabled={busy} className="rounded-lg bg-[#244938] px-4 py-2 text-[10px] font-bold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save address'}</button></div></form>}</section>

    {cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}
    {reviewOrder && <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"><form onSubmit={submitReview} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4"><div><span className="text-[10px] uppercase tracking-widest text-gray-400">Verified order #{reviewOrder.order_number}</span><h2 className="font-serif text-2xl text-[#244735]">How was your harvest?</h2></div><div className="flex gap-2">{[1,2,3,4,5].map((value) => <button type="button" key={value} onClick={() => setRating(value)}><Star size={24} className={value <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200'} /></button>)}</div><textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={3} placeholder="Share a note for the grower" className="w-full border rounded-xl p-3 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setReviewOrder(null)} className="px-3 py-2 text-xs">Cancel</button><button className="px-4 py-2 rounded-lg bg-[#244938] text-white text-xs font-bold">Send review</button></div></form></div>}
  </div>;
};
