import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, Heart, LayoutGrid, List, MapPin, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import api from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const fallbackImage = 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600';
const money = (value) => { const amount = Number(value || 0); return String.fromCodePoint(8377) + (amount > 0 && amount < 1 ? amount.toFixed(2) : amount.toFixed(0)); };
const quantityStep = (product) => {
  const unit = String(product.unit || '').toLowerCase();
  const minimum = Number(product.min_order_quantity || 0);
  if (['kg', 'kilogram', 'kilograms', 'litre', 'liter', 'l'].includes(unit)) return 0.5;
  if (['gram', 'g'].includes(unit)) return minimum > 0 ? minimum : 50;
  return 1;
};
const initialQuantity = (product) => {
  const stock = Number(product.stock_quantity) || 0;
  const step = quantityStep(product);
  const minimum = Number(product.min_order_quantity) > 0 ? Number(product.min_order_quantity) : step;
  return Number(Math.min(stock, Math.max(step, minimum)).toFixed(3));
};
const tidyQuantity = (value) => Number(Number(value).toFixed(3));
const distance = (product) => {
  if (product.seller_latitude == null || product.seller_longitude == null) return null;
  const rad = (value) => value * Math.PI / 180;
  const a = Math.sin(rad(product.seller_latitude - 17.4401) / 2) ** 2 + Math.cos(rad(17.4401)) * Math.cos(rad(product.seller_latitude)) * Math.sin(rad(product.seller_longitude - 78.3489) / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};
const markdown = (product) => {
  if (!product.harvest_date || !product.shelf_life_days) return 0;
  const expiry = new Date(product.harvest_date + 'T12:00:00');
  expiry.setDate(expiry.getDate() + Number(product.shelf_life_days));
  const days = Math.ceil((expiry.getTime() - Date.now()) / 86400000);
  return days < 0 || days > 3 ? 0 : days <= 1 ? 25 : days === 2 ? 18 : 10;
};

export const Products = () => {
  const [params] = useSearchParams();
  const sellerId = params.get('seller_id') || '';
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState(params.get('search') || '');
  const [category, setCategory] = useState(params.get('category_id') || '');
  const [categorySlug, setCategorySlug] = useState(params.get('category_slug') || '');
  const [sort, setSort] = useState('newest');
  const [layout, setLayout] = useState('grid');
  const [selectedQuantities, setSelectedQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState([]);
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const { items, addToCart, updateQuantity } = useCart();
  const { user, loading: authLoading } = useAuth();
  const canShop = !authLoading && user?.role === 'CONSUMER';
  const savedKey = 'f2h_wishlist_' + (user?.id || 'guest');

  useEffect(() => {
    try { setSavedIds(JSON.parse(localStorage.getItem(savedKey) || '[]')); } catch { setSavedIds([]); }
  }, [savedKey]);

  useEffect(() => { api.get('/categories/').then((response) => setCategories(response.data || [])).catch(() => {}); }, []);
  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      const query = new URLSearchParams();
      if (sellerId) query.set('seller_id', sellerId);
      if (category) query.set('category_id', category);
      else if (categorySlug) query.set('category_slug', categorySlug);
      if (search.trim()) query.set('search', search.trim());
      query.set('sort_by', sort);
      query.set('limit', '100');
      api.get('/products/?' + query.toString()).then((response) => {
        if (alive) setProducts(response.data.items || []);
      }).catch(() => { if (alive) setProducts([]); }).finally(() => { if (alive) setLoading(false); });
    }, 220);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [category, categorySlug, search, sort, sellerId]);

  const compared = useMemo(() => compareIds.map((id) => products.find((product) => product.id === id)).filter(Boolean), [compareIds, products]);
  const saveProduct = (id) => {
    const next = savedIds.includes(id) ? savedIds.filter((entry) => entry !== id) : [...savedIds, id];
    setSavedIds(next);
    localStorage.setItem(savedKey, JSON.stringify(next));
  };
  const toggleCompare = (id) => setCompareIds((current) => current.includes(id) ? current.filter((entry) => entry !== id) : current.length < 3 ? [...current, id] : current);
  const setCategoryFilter = (value) => { setCategory(value); setCategorySlug(''); };
  const quantityFor = (product) => selectedQuantities[product.id] ?? Number(items.find((item) => String(item.product_id) === String(product.id))?.quantity ?? initialQuantity(product));
  const changeQuantity = (product, direction) => {
    const stock = Number(product.stock_quantity) || 0;
    const step = quantityStep(product);
    const minimum = Math.min(stock, Number(product.min_order_quantity) > 0 ? Number(product.min_order_quantity) : step);
    setSelectedQuantities((current) => {
      const quantity = current[product.id] ?? initialQuantity(product);
      const next = Math.max(minimum, Math.min(stock, quantity + direction * step));
      return { ...current, [product.id]: tidyQuantity(next) };
    });
  };

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
    <section className="rounded-[28px] bg-[#173b30] text-white p-7 sm:p-10 relative overflow-hidden">
      <div className="absolute -right-10 -top-20 w-72 h-72 rounded-full border border-white/10" /><div className="absolute right-20 -bottom-32 w-80 h-80 rounded-full border border-white/10" />
      <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl"><span className="text-[10px] uppercase tracking-[.2em] text-[#d8c77e] font-bold">A market with a farm behind every label</span><h1 className="font-serif text-4xl sm:text-5xl mt-3 tracking-tight">The good stuff, <em className="text-[#e4aa7d]">in season.</em></h1><p className="text-sm text-emerald-100/80 mt-3 max-w-xl leading-6">Compare growers, save your favorites and find a harvest that fits today’s table.</p></div>
        <form onSubmit={(event) => event.preventDefault()} className="flex bg-white rounded-xl p-1.5 w-full lg:max-w-sm"><Search className="w-4 h-4 text-gray-400 my-auto ml-2" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search fruit, greens, pantry…" className="min-w-0 flex-1 px-3 py-2 text-sm text-gray-800 outline-none rounded-xl" /></form>
      </div>
      <div className="relative mt-8 flex flex-wrap gap-2"><button onClick={() => { setCategory(''); setCategorySlug(''); }} className={'px-4 py-2 rounded-full text-xs ' + (!category && !categorySlug ? 'bg-[#d7dfbc] text-[#254233] font-bold' : 'bg-white/10 text-white')}>Everything</button>
        {categories.map((item) => <button key={item.id} onClick={() => setCategoryFilter(String(item.id))} className={'px-4 py-2 rounded-full text-xs ' + (category === String(item.id) ? 'bg-[#d7dfbc] text-[#254233] font-bold' : 'bg-white/10 text-white')}>{item.name}</button>)}
      </div>
    </section>
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><span className="text-xs text-gray-500">THE MARKET TODAY</span><h2 className="font-serif text-2xl text-[#254233] mt-1">{sellerId ? (products.length + " harvests from " + (products[0]?.seller_farm_name || "this farmer")) : (products.length + " harvests to explore")}</h2></div><div className="flex flex-wrap items-center gap-2 text-xs text-gray-600"><SlidersHorizontal size={15} /><label htmlFor="product-sort">Sort</label><select id="product-sort" value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2"><option value="newest">Recently listed</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select><div className="flex items-center rounded-lg border border-gray-200 bg-white p-1"><button type="button" aria-label="Grid view" title="Grid view" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")} className={"rounded-md p-1.5 " + (layout === "grid" ? "bg-[#e9eee3] text-[#244938]" : "text-gray-500")}><LayoutGrid size={16} /></button><button type="button" aria-label="List view" title="List view" aria-pressed={layout === "list"} onClick={() => setLayout("list")} className={"rounded-md p-1.5 " + (layout === "list" ? "bg-[#e9eee3] text-[#244938]" : "text-gray-500")}><List size={16} /></button></div></div></div>

    {loading ? <div className="py-20 text-center text-gray-500">Gathering today’s listings…</div> : !products.length ? <div className="rounded-2xl bg-white p-12 text-center"><p className="font-semibold">Nothing in this harvest yet.</p><button onClick={() => { setCategory(''); setCategorySlug(''); setSearch(''); }} className="mt-3 text-sm text-emerald-700">Clear filters</button></div> : <div className={layout === "list" ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"}>
      {products.map((product) => {
        const rescue = markdown(product);
        const saved = savedIds.includes(product.id);
        const quantity = quantityFor(product);
        const existingItem = items.find((item) => String(item.product_id) === String(product.id));
        const alreadyAdded = !!existingItem;
        const quantityChanged = existingItem && Math.abs(Number(existingItem.quantity) - Number(quantity)) > 0.0001;
        const step = quantityStep(product);
        const minimum = Math.min(Number(product.stock_quantity) || 0, Number(product.min_order_quantity) > 0 ? Number(product.min_order_quantity) : step);
        const stockQuantity = Math.max(0, Number(product.stock_quantity) || 0);
        const stockLabel = stockQuantity <= 0
          ? 'Out of stock'
          : stockQuantity <= 5
            ? 'Selling fast — only ' + stockQuantity.toLocaleString(undefined, { maximumFractionDigits: 3 }) + ' ' + product.unit + ' left'
            : 'Remaining stock: ' + stockQuantity.toLocaleString(undefined, { maximumFractionDigits: 3 }) + ' ' + product.unit;
        const stockClass = stockQuantity <= 0 ? 'text-red-600' : stockQuantity <= 5 ? 'text-amber-700' : 'text-emerald-700';
        return <article key={product.id} className={"bg-white rounded-2xl border border-[#e9e8df] overflow-hidden group shadow-sm hover:shadow-lg transition-shadow " + (layout === "list" ? "sm:flex" : "")}>
          <div className={"relative bg-[#e9ede3] " + (layout === "list" ? "h-48 sm:h-auto sm:w-52 shrink-0" : "h-56")}><Link to={'/products/' + product.id}><img src={product.primary_image || fallbackImage} alt={product.name} onError={(event) => { event.currentTarget.src = fallbackImage; }} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /></Link><span className="absolute top-3 left-3 bg-[#f5f2e8ed] text-[#52634e] text-[10px] font-extrabold tracking-wide px-3 py-1.5 rounded-full">GRADE {product.quality_grade || 'A'}</span><button aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => saveProduct(product.id)} className="absolute top-3 right-3 w-9 h-9 bg-white/95 rounded-full grid place-items-center text-[#b76b54] shadow-sm"><Heart size={17} fill={saved ? 'currentColor' : 'none'} /></button>{rescue > 0 && <span className="absolute bottom-3 left-3 bg-[#8c573e] text-white px-3 py-1.5 rounded-full text-[10px] font-bold">Rescue offer suggested · {rescue}%</span>}</div>
          <div className="p-4"><div className="flex justify-between gap-3 text-[10px] uppercase tracking-wider text-gray-400"><span>{product.category_name}</span><span className="flex items-center gap-1 text-[#a77d38]"><Star size={12} fill="currentColor" />{product.seller_rating || '5.0'}</span></div><Link to={'/products/' + product.id} className="no-underline"><h3 className="font-serif text-xl text-[#264334] mt-2">{product.name}</h3></Link><p className="flex items-center gap-1.5 text-xs text-gray-500 mt-2"><MapPin size={13} />{product.seller_farm_name} · {product.seller_district}</p><p className={'mt-2 text-xs font-semibold ' + stockClass}>{stockLabel}</p><div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 mt-4 pt-3"><div><strong className="text-lg text-[#254233]">{money(product.price_per_unit)}</strong><span className="text-xs text-gray-500"> / {product.unit}</span></div>{canShop && <div className="flex flex-wrap items-center gap-2"><div className="flex items-center rounded-xl border border-gray-200 bg-gray-50"><button type="button" aria-label={'Decrease ' + product.name + ' quantity'} disabled={quantity <= minimum} onClick={() => changeQuantity(product, -1)} className="px-2.5 py-2 font-bold text-gray-600 hover:text-emerald-700 disabled:opacity-35">-</button><span className="min-w-16 px-1 text-center text-xs font-bold text-gray-900">{quantity.toLocaleString()} {product.unit}</span><button type="button" aria-label={'Increase ' + product.name + ' quantity'} disabled={quantity >= Number(product.stock_quantity)} onClick={() => changeQuantity(product, 1)} className="px-2.5 py-2 font-bold text-gray-600 hover:text-emerald-700 disabled:opacity-35">+</button></div>{!alreadyAdded ? <button type="button" disabled={Number(product.stock_quantity) <= 0} onClick={() => addToCart(product, quantity)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#244938] hover:bg-[#173b30] disabled:bg-gray-300 text-white px-4 py-2.5 text-xs font-bold">Add to basket</button> : quantityChanged ? <><button type="button" onClick={() => { addToCart(product, quantity); setSelectedQuantities((current) => ({ ...current, [product.id]: Math.min(Number(product.stock_quantity), Number(existingItem.quantity) + Number(quantity)) })); }} className="rounded-xl bg-[#244938] px-3 py-2.5 text-[10px] font-bold text-white">Add quantity</button><button type="button" onClick={() => updateQuantity(product.id, quantity)} className="rounded-xl border border-[#244938] px-3 py-2.5 text-[10px] font-bold text-[#244938]">Replace quantity</button></> : <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#dce6cf] px-4 py-2.5 text-xs font-bold text-[#35543d]"><CheckCircle size={14} />Added</span>}</div>}</div><label className="mt-3 flex items-center gap-2 text-[11px] text-gray-500 cursor-pointer"><input type="checkbox" checked={compareIds.includes(product.id)} disabled={!compareIds.includes(product.id) && compareIds.length >= 3} onChange={() => toggleCompare(product.id)} className="accent-emerald-700" />Compare this harvest</label></div>
        </article>;
      })}
    </div>}

    {compareIds.length > 0 && <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#173b30] text-white shadow-2xl rounded-2xl px-4 py-3 flex items-center gap-4"><span className="text-xs">{compareIds.length} selected</span><button disabled={compareIds.length < 2} onClick={() => setCompareOpen(true)} className="bg-[#e3c572] text-[#294133] disabled:opacity-40 rounded-lg px-3 py-2 text-xs font-bold">Compare now</button><button aria-label="Clear comparison" onClick={() => setCompareIds([])}><X size={16} /></button></div>}
    {compareOpen && <div className="fixed inset-0 z-50 bg-[#17241dcc] flex items-center justify-center p-4" onClick={() => setCompareOpen(false)}><div className="w-full max-w-4xl bg-[#faf9f4] rounded-2xl p-5 sm:p-7 max-h-[90vh] overflow-auto" onClick={(event) => event.stopPropagation()}><div className="flex justify-between items-center mb-5"><div><span className="text-[10px] uppercase tracking-widest text-[#8a967f]">A clearer choice</span><h2 className="font-serif text-3xl text-[#244735]">Compare harvests</h2></div><button onClick={() => setCompareOpen(false)}><X /></button></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-3 text-gray-400 font-medium">Details</th>{compared.map((product) => <th key={product.id} className="p-3 min-w-40 font-serif text-[#254233]">{product.name}</th>)}</tr></thead><tbody className="divide-y divide-[#e5e5dc]">
      <CompareRow label="Price">{compared.map((p) => <td key={p.id} className="p-3 font-bold">{money(p.price_per_unit)} / {p.unit}</td>)}</CompareRow>
      <CompareRow label="Quality">{compared.map((p) => <td key={p.id} className="p-3">Grade {p.quality_grade || 'A'}</td>)}</CompareRow>
      <CompareRow label="Grower rating">{compared.map((p) => <td key={p.id} className="p-3"><span className="inline-flex items-center gap-1"><Star size={13} fill="currentColor" className="text-amber-500" />{p.seller_rating || '5.0'}</span></td>)}</CompareRow>
      <CompareRow label="Farm distance">{compared.map((p) => <td key={p.id} className="p-3">{distance(p) ?? '—'} km<small className="block text-gray-400">approx. from Hyderabad</small></td>)}</CompareRow>
      <CompareRow label="Farm">{compared.map((p) => <td key={p.id} className="p-3">{p.seller_farm_name}</td>)}</CompareRow>
      </tbody></table></div></div></div>}
  </div>;
};

const CompareRow = ({ label, children }) => <tr><td className="p-3 text-gray-500">{label}</td>{children}</tr>;
