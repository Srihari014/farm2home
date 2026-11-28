import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin, Calendar, Clock, CreditCard, ShieldCheck,
  CheckCircle, ArrowRight, AlertCircle, Plus
} from 'lucide-react';
import api from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { FREE_DELIVERY_THRESHOLD, ORDER_DISCOUNT_THRESHOLD, ORDER_DISCOUNT_RATE } from '../config/pricing';

export const Checkout = () => {
  const { groups, clearSeller, isReady } = useCart();
  const [searchParams] = useSearchParams();
  const requestedSellerId = searchParams.get('seller_id');
  const selectedGroup = groups.find((group) => String(group.sellerId) === String(requestedSellerId)) || (!requestedSellerId ? groups[0] : null);
  const sellerId = selectedGroup?.sellerId || null;
  const sellerFarmName = selectedGroup?.farmName || '';
  const items = selectedGroup?.items || [];
  const subtotal = selectedGroup?.subtotal || 0;
  const { user } = useAuth();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [deliverySlots, setDeliverySlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryFee, setDeliveryFee] = useState(30.0);
  const [distanceKm, setDistanceKm] = useState(8.5);
  const [isEligible, setIsEligible] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('CASH_ON_DELIVERY');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const deliveryCharge = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : deliveryFee;
  const discountAmount = subtotal >= ORDER_DISCOUNT_THRESHOLD
    ? Math.round(subtotal * ORDER_DISCOUNT_RATE * 100) / 100
    : 0;

  // New address modal state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    recipient_name: user?.full_name || '',
    phone: user?.phone || '',
    house_building: '',
    street: '',
    area: '',
    landmark: '',
    city: 'Hyderabad',
    state: 'Telangana',
    pin_code: '500032',
    latitude: 17.4401,
    longitude: 78.3489
  });

  useEffect(() => {
    if (!isReady) return;
    if (!sellerId || items.length === 0) {
      navigate('/cart');
      return;
    }
    // Set default tomorrow delivery date
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    setDeliveryDate(tmrw.toISOString().split('T')[0]);

    loadCheckoutData();
  }, [isReady, sellerId]);

  const loadCheckoutData = async () => {
    setLoading(true);
    try {
      // 1. Fetch user addresses
      const addrRes = await api.get('/locations/addresses');
      const addrs = addrRes.data || [];
      setAddresses(addrs);
      if (addrs.length > 0) {
        const def = addrs.find((a) => a.is_default) || addrs[0];
        setSelectedAddressId(def.id);
        checkEligibility(def);
      }

      // 2. Fetch seller delivery slots
      if (sellerId) {
        const prodRes = await api.get(`/products/${items[0].product_id}`);
        const slots = prodRes.data.seller?.delivery_slots || [];
        setDeliverySlots(slots);
        if (slots.length > 0) {
          setSelectedSlot(slots[0].slot_label);
        } else {
          setSelectedSlot('Morning (9 AM - 12 PM)');
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const checkEligibility = async (address) => {
    if (!sellerId || !address) return;
    try {
      const res = await api.get(
        `/locations/check-delivery-eligibility?seller_id=${sellerId}&consumer_lat=${address.latitude}&consumer_lng=${address.longitude}`
      );
      setIsEligible(res.data.is_eligible);
      setDistanceKm(res.data.distance_km);
      if (res.data.delivery_fee) {
        setDeliveryFee(res.data.delivery_fee);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddressSelect = (addr) => {
    setSelectedAddressId(addr.id);
    checkEligibility(addr);
  };

  const handleCreateAddress = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/locations/addresses', newAddress);
      setAddresses((prev) => [...prev, res.data]);
      setSelectedAddressId(res.data.id);
      checkEligibility(res.data);
      setShowAddressForm(false);
    } catch (err) {
      alert('Failed to save address: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      alert('Please select or add a delivery address.');
      return;
    }
    if (!isEligible) {
      alert('Delivery address exceeds farmer maximum serviceable distance.');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Create order
      const orderPayload = {
        seller_id: sellerId,
        address_id: selectedAddressId,
        scheduled_delivery_date: deliveryDate,
        scheduled_delivery_time_slot: selectedSlot || 'Morning (9 AM - 12 PM)',
        payment_method: paymentMethod,
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity
        }))
      };

      const res = await api.post('/orders/', orderPayload);
      const { order_id, order_number } = res.data;

      // 2. Verify prepaid payments; cash on delivery remains pending until collection.
      if (paymentMethod !== 'CASH_ON_DELIVERY') {
        await api.post('/payments/verify', {
        order_id: order_id,
        razorpay_order_id: `rzp_order_${order_id}`,
        razorpay_payment_id: `rzp_pay_${Date.now()}`,
        razorpay_signature: 'signature_valid_mock'
        });
      }

      // Clear shopping cart
      clearSeller(sellerId);
      alert(paymentMethod === 'CASH_ON_DELIVERY'
        ? 'Order #' + order_number + ' placed successfully. Pay cash when your order is delivered.'
        : 'Order #' + order_number + ' confirmed successfully!');
      navigate(`/consumer/orders/${order_id}`);
    } catch (err) {
      alert('Order placement failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const totalAmount = Math.round((subtotal - discountAmount + deliveryCharge + 10.0) * 100) / 100;

  if (!isReady || loading) return <div className="py-24 text-center text-sm text-gray-500">Preparing your farm checkout...</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
          Direct Farm Harvest Checkout
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Fulfilled directly by: <strong className="text-emerald-700">{sellerFarmName}</strong>
        </p>
        <p className="text-xs text-gray-500 mt-1">This checkout covers this farm. Items from other farms stay in your basket.</p>
        <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {subtotal < FREE_DELIVERY_THRESHOLD
            ? 'Add Rs. ' + (FREE_DELIVERY_THRESHOLD - subtotal).toFixed(2) + ' for free delivery.'
            : subtotal < ORDER_DISCOUNT_THRESHOLD
              ? 'Free delivery unlocked. Add Rs. ' + (ORDER_DISCOUNT_THRESHOLD - subtotal).toFixed(2) + ' for 5% off.'
              : 'Free delivery and 5% basket discount unlocked.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Address Selection */}
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold text-gray-900 flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-emerald-600" />
                <span>1. Select Delivery Destination</span>
              </h2>
              <button
                onClick={() => setShowAddressForm(!showAddressForm)}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Address</span>
              </button>
            </div>

            {/* Address cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addresses.map((a) => (
                <div
                  key={a.id}
                  onClick={() => handleAddressSelect(a)}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedAddressId === a.id
                      ? 'border-emerald-600 bg-emerald-50/40 shadow-xs'
                      : 'border-gray-100 hover:border-gray-200'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-bold text-gray-800">{a.label}</span>
                    {selectedAddressId === a.id && (
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-gray-600 mt-1 font-medium">{a.recipient_name} ({a.phone})</p>
                  <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">
                    {a.house_building}, {a.street}, {a.city} - {a.pin_code}
                  </p>
                </div>
              ))}
            </div>

            {/* Address Modal/Form inline */}
            {showAddressForm && (
              <form onSubmit={handleCreateAddress} className="pt-4 border-t border-gray-100 space-y-3 bg-gray-50 p-4 rounded-xl">
                <h4 className="text-xs font-bold text-gray-800 uppercase">New Delivery Address</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Recipient Name"
                    value={newAddress.recipient_name}
                    onChange={(e) => setNewAddress({ ...newAddress, recipient_name: e.target.value })}
                    className="text-xs p-2.5 bg-white border border-gray-200 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Mobile Number"
                    value={newAddress.phone}
                    onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                    className="text-xs p-2.5 bg-white border border-gray-200 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="House / Flat / Building"
                    value={newAddress.house_building}
                    onChange={(e) => setNewAddress({ ...newAddress, house_building: e.target.value })}
                    className="text-xs p-2.5 bg-white border border-gray-200 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Street / Colony"
                    value={newAddress.street}
                    onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                    className="text-xs p-2.5 bg-white border border-gray-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Landmark"
                    value={newAddress.landmark}
                    onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                    className="text-xs p-2.5 bg-white border border-gray-200 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="PIN Code"
                    value={newAddress.pin_code}
                    onChange={(e) => setNewAddress({ ...newAddress, pin_code: e.target.value })}
                    className="text-xs p-2.5 bg-white border border-gray-200 rounded-lg"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddressForm(false)}
                    className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold"
                  >
                    Save Address
                  </button>
                </div>
              </form>
            )}

            {/* Serviceability pill */}
            <div className={`p-3 rounded-xl text-xs flex items-center justify-between ${
              isEligible ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
            }`}>
              <span>Transit distance from farm: <strong>{distanceKm} km</strong></span>
              <span className="font-bold">{isEligible ? '✓ Deliverable to Address' : '✕ Beyond Farmer Radius'}</span>
            </div>
          </div>

          {/* 2. Scheduled Date & Time Slot */}
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-gray-900 flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>2. Delivery Date & Time Window</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Preferred Delivery Date</label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full text-xs font-semibold p-2.5 border border-gray-200 rounded-xl bg-gray-50"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-600 block mb-1">Available Delivery Slot</label>
                <select
                  value={selectedSlot || ''}
                  onChange={(e) => setSelectedSlot(e.target.value)}
                  className="w-full text-xs font-semibold p-2.5 border border-gray-200 rounded-xl bg-gray-50"
                >
                  {deliverySlots.length > 0 ? (
                    deliverySlots.map((s) => (
                      <option key={s.id} value={s.slot_label}>
                        {s.slot_label} ({s.start_time} - {s.end_time})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="Morning (9 AM - 12 PM)">Morning (9 AM - 12 PM)</option>
                      <option value="Afternoon (1 PM - 4 PM)">Afternoon (1 PM - 4 PM)</option>
                      <option value="Evening (5 PM - 8 PM)">Evening (5 PM - 8 PM)</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* 3. Payment Method */}
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-gray-900 flex items-center space-x-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>3. Payment Method</span>
            </h2>

            <div className="grid grid-cols-2 gap-4">
              <label
                className={`p-4 rounded-xl border-2 flex items-center space-x-3 cursor-pointer ${
                  paymentMethod === 'CASH_ON_DELIVERY'
                    ? 'border-emerald-600 bg-emerald-50/30'
                    : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'CASH_ON_DELIVERY'}
                  onChange={() => setPaymentMethod('CASH_ON_DELIVERY')}
                  className="accent-emerald-600"
                />
                <div>
                  <span className="text-xs font-bold text-gray-900 block">Cash on delivery</span>
                  <span className="text-[11px] text-gray-500">Pay the farmer in cash when your order is delivered</span>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border-2 flex items-center space-x-3 cursor-pointer ${
                  paymentMethod === 'RAZORPAY'
                    ? 'border-emerald-600 bg-emerald-50/30'
                    : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'RAZORPAY'}
                  onChange={() => setPaymentMethod('RAZORPAY')}
                  className="accent-emerald-600"
                />
                <div>
                  <span className="text-xs font-bold text-gray-900 block">Razorpay Sandbox</span>
                  <span className="text-[11px] text-gray-500">UPI / Cards in test mode</span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Right Col: Transparent Breakdown & Button */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4 sticky top-24">
            <h3 className="font-bold text-gray-900 text-base">Order Itemization</h3>

            <div className="divide-y divide-gray-100 text-xs">
              {items.map((i) => (
                <div key={i.product_id} className="py-2 flex justify-between">
                  <span>{i.name} ({i.quantity} {i.unit})</span>
                  <span className="font-bold">₹{Math.round(i.price_per_unit * i.quantity * 100) / 100}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-gray-100 space-y-2 text-xs text-gray-600">
              <div className="flex justify-between">
                <span>Produce Total (100% to farmer)</span>
                <span className="font-bold text-gray-900">₹{subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Charge ({distanceKm} km)</span>
                <span className="font-bold text-gray-900">{deliveryCharge === 0 ? 'FREE' : 'Rs. ' + deliveryCharge}</span>
              </div>
              {discountAmount > 0 && <div className="flex justify-between text-emerald-700"><span>Basket discount (5%)</span><span className="font-bold">-Rs. {discountAmount.toFixed(2)}</span></div>}
              <div className="flex justify-between">
                <span>Platform Service Charge</span>
                <span className="font-bold text-gray-900">₹10.00</span>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-400 block">Final Order Amount</span>
                <span className="text-2xl font-extrabold text-emerald-800">₹{totalAmount}</span>
              </div>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={submitting || !isEligible}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-2"
            >
              <span>{submitting ? 'Confirming Order...' : 'Pay & Confirm Order'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
