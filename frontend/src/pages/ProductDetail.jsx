import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Star, MapPin, Calendar, Clock, ShieldCheck, ShoppingBag,
  ArrowLeft, CheckCircle, Sparkles, AlertCircle
} from 'lucide-react';
import api from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const quantityStep = (item) => {
  const unit = String(item.unit || '').toLowerCase();
  const minimum = Number(item.min_order_quantity || 0);
  if (['kg', 'kilogram', 'kilograms', 'litre', 'liter', 'l'].includes(unit)) return 0.5;
  if (['gram', 'g'].includes(unit)) return minimum > 0 ? minimum : 50;
  return 1;
};
const tidyQuantity = (value) => Number(Number(value).toFixed(3));

export const ProductDetail = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState('');
  const [spoilageInsight, setSpoilageInsight] = useState(null);
  const { items, addToCart, updateQuantity } = useCart();
  const { user, loading: authLoading } = useAuth();
  const canShop = !authLoading && user?.role === 'CONSUMER';
  const existingItem = items.find((item) => String(item.product_id) === String(id));
  const isAdded = !!existingItem;
  const quantityChanged = existingItem && Math.abs(Number(existingItem.quantity) - Number(quantity)) > 0.0001;

  useEffect(() => {
    fetchProductDetails();
  }, [id]);

  useEffect(() => {
    if (existingItem) setQuantity(Number(existingItem.quantity));
  }, [existingItem?.quantity]);

  const fetchProductDetails = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/products/${id}`);
      setProduct(res.data);
      const primaryImage = res.data.primary_image ||
        res.data.images?.find((image) => image.is_primary)?.image_url ||
        res.data.images?.[0]?.image_url;
      if (primaryImage) setActiveImage(primaryImage);
      const minimum = Number(res.data.min_order_quantity) || quantityStep(res.data);
      const inCart = items.find((item) => String(item.product_id) === String(res.data.id));
      setQuantity(Math.min(Number(res.data.stock_quantity) || 0, inCart ? Number(inCart.quantity) : minimum));

      // Fetch AI Spoilage & Freshness analysis
      if (res.data.harvest_date) {
        try {
          const aiRes = await api.post('/ai/spoilage-risk', {
            product_id: res.data.id,
            harvest_date: res.data.harvest_date,
            shelf_life_days: res.data.shelf_life_days || 6,
            current_stock: res.data.stock_quantity
          });
          setSpoilageInsight(aiRes.data);
        } catch (err) {
          console.error('AI insight error', err);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(product, quantity);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-28">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto text-center py-24 space-y-4">
        <h2 className="text-xl font-bold text-gray-800">Product not found</h2>
        <Link to="/products" className="text-sm font-semibold text-emerald-600 hover:underline">
          Return to produce catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb */}
      <Link
        to="/products"
        className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-500 hover:text-emerald-600"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Produce Catalog</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Left: Images */}
        <div className="space-y-4">
          <div className="h-96 rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 shadow-sm relative">
            <img
              src={activeImage || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600'}
              alt={product.name}
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600';
              }}
              className="w-full h-full object-cover"
            />
            <span className="absolute top-4 left-4 bg-emerald-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
              {product.quality_grade || 'Grade A'}
            </span>
          </div>

          {/* Thumbnail list */}
          {product.images && product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(img.image_url)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-all ${
                    activeImage === img.image_url ? 'border-emerald-600 shadow-md' : 'border-gray-200 opacity-70'
                  }`}
                >
                  <img src={img.image_url} alt="produce preview" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* AI Quality & Spoilage Advisory Box */}
          {spoilageInsight && (
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center space-x-2 text-emerald-800 font-bold text-sm">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>AI Freshness & Quality Intelligence</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-gray-500 block">Remaining Shelf Life:</span>
                  <span className="font-bold text-gray-900 text-sm">{spoilageInsight.days_remaining} Days</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-gray-500 block">Spoilage Risk Level:</span>
                  <span className={`font-bold text-sm ${spoilageInsight.risk_level === 'LOW' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {spoilageInsight.risk_level}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-emerald-700 leading-normal">
                {spoilageInsight.action_advisory}
              </p>
            </div>
          )}
        </div>

        {/* Right: Info, Price & Actions */}
        <div className="space-y-6">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              {product.category_name}
            </span>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mt-1">
              {product.name}
            </h1>
            <div className="flex items-center space-x-4 mt-2">
              <span className="flex items-center space-x-1 text-sm font-bold text-gray-800">
                <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                <span>{product.seller?.average_rating || 5.0}</span>
                <span className="text-xs text-gray-400 font-normal">
                  ({product.seller?.review_count || 1} verified reviews)
                </span>
              </span>
              <span className="text-gray-300">•</span>
              <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                Verified Direct Harvest
              </span>
            </div>
          </div>

          {/* Price display */}
          <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-gray-900">₹{product.price_per_unit}</span>
            <span className="text-sm font-semibold text-gray-500">per {product.unit}</span>
            <span className="text-xs text-emerald-600 font-bold ml-auto bg-emerald-100/60 px-2.5 py-1 rounded-full">
              Fair Farmer Price
            </span>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Harvest Details</h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {product.description || 'Harvested straight from natural open fields with pristine irrigation and care.'}
            </p>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs pt-2">
            {product.harvest_date && (
              <div className="flex items-center space-x-2 text-gray-600">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>Harvest Date: <strong>{product.harvest_date}</strong></span>
              </div>
            )}
            <div className="flex items-center space-x-2 text-gray-600">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Available Stock: <strong>{product.stock_quantity} {product.unit}</strong></span>
            </div>
          </div>

          {/* Quantity selector */}
          {canShop && <div className="pt-4 border-t border-gray-100 space-y-4">
            <div className="flex items-center space-x-4">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                Order Quantity ({product.unit}):
              </label>
              <div className="flex items-center border border-gray-200 rounded-xl bg-white shadow-2xs">
                <button
                  type="button"
                  aria-label={'Decrease ' + product.name + ' quantity'}
                  disabled={quantity <= Math.min(Number(product.stock_quantity), Number(product.min_order_quantity) || quantityStep(product))}
                  onClick={() => setQuantity(tidyQuantity(Math.max(Math.min(Number(product.stock_quantity), Number(product.min_order_quantity) || quantityStep(product)), quantity - quantityStep(product))))}
                  className="px-3 py-1.5 text-gray-600 hover:text-emerald-600 font-bold text-base disabled:opacity-35"
                >
                  -
                </button>
                <span className="px-4 py-1.5 font-bold text-gray-900 text-sm">
                  {Number(quantity).toLocaleString()} {product.unit}
                </span>
                <button
                  type="button"
                  aria-label={'Increase ' + product.name + ' quantity'}
                  disabled={quantity >= Number(product.stock_quantity)}
                  onClick={() => setQuantity(tidyQuantity(Math.min(Number(product.stock_quantity), quantity + quantityStep(product))))}
                  className="px-3 py-1.5 text-gray-600 hover:text-emerald-600 font-bold text-base disabled:opacity-35"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm pt-2">
              <span className="text-gray-500">Subtotal:</span>
              <span className="text-xl font-extrabold text-emerald-700">
                ₹{Math.round(product.price_per_unit * quantity * 100) / 100}
              </span>
            </div>

            {!isAdded ? <button type="button" onClick={handleAddToCart} disabled={product.stock_quantity <= 0} className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-2"><ShoppingBag className="w-4 h-4" /><span>{product.stock_quantity > 0 ? 'Add to basket' : 'Out of Stock'}</span></button> : quantityChanged ? <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => { addToCart(product, quantity); setQuantity(Number(Math.min(Number(product.stock_quantity), Number(existingItem.quantity) + Number(quantity)).toFixed(3))); }} className="py-3.5 rounded-xl bg-emerald-700 text-white font-bold text-xs">Add quantity</button><button type="button" onClick={() => updateQuantity(product.id, quantity)} className="py-3.5 rounded-xl border border-emerald-700 text-emerald-800 font-bold text-xs">Replace quantity</button></div> : <div className="w-full py-3.5 rounded-xl bg-[#dce6cf] text-[#35543d] font-bold text-sm flex items-center justify-center space-x-2"><CheckCircle className="w-4 h-4" /><span>Added</span></div>}
          </div>}

          {/* Farmer Card */}
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
              Cultivated & Fulfilled By
            </span>
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-bold text-gray-900 text-base">{product.seller?.farm_name}</h4>
                <p className="text-xs text-gray-500 flex items-center space-x-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>{product.seller?.village_town}, {product.seller?.district} ({product.seller?.state})</span>
                </p>
                <p className="text-xs text-emerald-700 font-semibold mt-1">
                  Serviceable Radius: {product.seller?.delivery_radius_km} km
                </p>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center space-x-1 bg-yellow-50 text-yellow-800 text-xs font-bold px-2 py-1 rounded-md border border-yellow-200">
                  <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
                  <span>{product.seller?.average_rating || 5.0}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
