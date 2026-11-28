import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowRight, Clock3, Heart, MapPin, Search, ShieldCheck, Sprout, Star } from 'lucide-react';
import api from '../services/api';
import { useCart } from '../context/CartContext';

const fallback = [
  { name: 'Vegetables', slug: 'vegetables', image_url: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=700' },
  { name: 'Fruits', slug: 'fruits', image_url: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=700' },
  { name: 'Grains & Cereals', slug: 'grains-cereals', image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=700' },
  { name: 'Pantry', slug: 'spices-herbs', image_url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=700' },
];
const rupees = (price) => '₹' + Number(price || 0).toFixed(0);

export const Home = () => {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { items, addToCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const canShop = !authLoading && user?.role === 'CONSUMER';

  useEffect(() => {
    Promise.allSettled([api.get('/categories/'), api.get('/products/?limit=8')]).then(([cats, items]) => {
      if (cats.status === 'fulfilled') setCategories(cats.value.data || []);
      if (items.status === 'fulfilled') setProducts(items.value.data.items || []);
    }).finally(() => setLoading(false));
  }, []);

  const shop = (event) => {
    event.preventDefault();
    window.location.href = '/products?search=' + encodeURIComponent(search);
  };

  return <div className="market-home">
    <div className="market-ribbon"><span><Sprout size={14} /> Grown nearby, gathered this morning</span><span className="ribbon-location"><MapPin size={13} /> Hyderabad & surrounding farms</span></div>
    <section className="market-hero">
      <div className="hero-copy">
        <div className="hero-kicker"><span className="kicker-dot" /> THE LOCAL HARVEST CLUB</div>
        <h1>Good food<br />has a <em>shorter</em><br />journey.</h1>
        <p className="hero-description">Meet the growers behind your groceries. Shop seasonal fruit, crisp vegetables and everyday pantry staples straight from farms around you.</p>
        <form className="hero-search" onSubmit={shop}><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="What would you like to cook?" aria-label="Search farm produce" /><button>Find it <ArrowRight size={15} /></button></form>
        <div className="hero-proof"><span><ShieldCheck size={15} /> Farmer verified</span><span><Clock3 size={15} /> Harvest dated</span><span><Heart size={15} /> Fair to growers</span></div>
      </div>
      <div className="hero-art">
        <div className="hero-photo hero-photo-main"><img src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=1100" alt="Colorful fresh produce at a farmers market" /></div>
        <div className="hero-photo hero-photo-small"><img src="https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?w=600" alt="Fresh green vegetables" /></div>
        <div className="harvest-stamp"><span>FRESH<br />FROM<br />THE FARM</span><Sprout size={18} /></div>
        <div className="hero-note"><i /> A better kind of grocery run</div>
      </div>
    </section>
    <section className="market-section">
      <div className="section-heading"><div><span className="eyebrow">SHOP BY THE SEASON</span><h2>A little good in every basket.</h2></div><Link className="text-link" to="/products">Explore the market <ArrowRight size={15} /></Link></div>
      <div className="category-grid">{(categories.length ? categories : fallback).slice(0, 4).map((category, index) => <Link key={category.id || category.slug} className="category-tile" to={'/products?category_slug=' + (category.slug || fallback[index].slug)}><img src={category.image_url || fallback[index].image_url} alt="" /><span className="category-shade" /><span className="category-copy"><small>FRESH PICKS</small><strong>{category.name}</strong><ArrowRight size={18} /></span></Link>)}</div>
    </section>
    <section className="market-section picks-section">
      <div className="section-heading"><div><span className="eyebrow">JUST PICKED</span><h2>Today’s good things.</h2><p>Small batches from growers within your delivery circle.</p></div><Link className="text-link" to="/products">See all produce <ArrowRight size={15} /></Link></div>
      {loading ? <div className="market-loading">Bringing in today’s harvest…</div> : <div className="market-product-grid">{products.slice(0, 4).map((product, index) => <article className="market-product-card" key={product.id}>
        <Link className="market-product-image" to={'/products/' + product.id}><img src={product.primary_image} alt={product.name} onError={(event) => { event.currentTarget.src = fallback[index].image_url; }} /><span className="product-fresh-tag">{index === 0 ? 'JUST HARVESTED' : 'FARM PICK'}</span></Link>
        <div className="market-product-info"><div className="product-meta"><span>{product.category_name}</span><span><Star size={12} fill="currentColor" /> {product.seller_rating || '5.0'}</span></div><Link to={'/products/' + product.id}><h3>{product.name}</h3></Link><p className="product-farm"><MapPin size={12} /> {product.seller_farm_name} · {product.seller_district}</p><div className="product-buy-row"><strong>{rupees(product.price_per_unit)}<small> / {product.unit}</small></strong>{canShop && (() => { const inCart = items.some((item) => String(item.product_id) === String(product.id)); return <button type="button" onClick={() => addToCart(product, product.min_order_quantity || 1)} disabled={inCart} className={inCart ? 'added-to-basket' : ''}>{inCart ? 'Added to cart' : 'Add to basket'} <span>{inCart ? '\u2713' : '+'}</span></button>; })()}</div></div>
      </article>)}</div>}
    </section>
    <section className="farm-story">
      <div className="story-image"><img src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1000" alt="Sunlight over a local farm" /><span className="story-photo-caption">A field near your table</span></div>
      <div className="story-copy"><span className="eyebrow">MORE THAN A GROCERY APP</span><h2>Know who grew<br />what you eat.</h2><p>Every listing has a farm behind it. See where your food comes from, how it was graded and when it was picked—then choose the people you want to buy from again.</p><Link className="story-button" to="/farmers">Meet your farmers <ArrowRight size={15} /></Link><div className="story-stat"><strong>01</strong><span>Grower to doorstep,<br />with the distance in between.</span></div></div>
    </section>
    <section className="feature-lane">
      <Link to="/consumer/dashboard"><span className="feature-icon"><MapPin size={17} /></span><span><strong>Follow the harvest</strong><small>Order progress, all the way home</small></span><ArrowRight size={15} /></Link>
      <Link to="/consumer/dashboard"><span className="feature-icon peach"><Sprout size={17} /></span><span><strong>Your basket, on repeat</strong><small>Set a daily or weekly rhythm</small></span><ArrowRight size={15} /></Link>
      <Link to="/seller/dashboard"><span className="feature-icon yellow"><Heart size={17} /></span><span><strong>Smarter farm selling</strong><small>Earnings, stock and rescue offers</small></span><ArrowRight size={15} /></Link>
    </section>
  </div>;
};