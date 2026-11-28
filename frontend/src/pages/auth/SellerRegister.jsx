import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, MapPin, Navigation, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const SellerRegister = () => {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    farm_name: '',
    farm_address: '',
    village_town: '',
    district: 'Rangareddy',
    state: 'Telangana',
    pin_code: '501504',
    latitude: 17.1583,
    longitude: 78.1422,
    main_crops: 'Tomatoes, Bell Peppers, Leafy Vegetables',
    bank_account_no: '918273645012',
    ifsc_code: 'SBIN0012345',
    delivery_radius_km: 35.0,
    daily_order_capacity: 50
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const { registerSeller } = useAuth();
  const navigate = useNavigate();

  const handleGetCoordinates = () => {
    if (!navigator.geolocation) {
      alert('Geolocation not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          latitude: parseFloat(pos.coords.latitude.toFixed(4)),
          longitude: parseFloat(pos.coords.longitude.toFixed(4))
        }));
        setLocating(false);
      },
      () => {
        alert('Could not retrieve GPS coordinates. Default Telangana coordinates kept.');
        setLocating(false);
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await registerSeller(formData);
      navigate('/seller/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Seller registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="bg-white p-8 sm:p-10 rounded-3xl border border-gray-100 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl font-bold">
            🌱
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Register as a Producer / Farmer
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 max-w-lg mx-auto">
            Sell harvested crops directly to consumers without commissions or deductions.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Personal Contact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              1. Personal Account Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patel"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="ramesh@farm2home.in"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 94401 12233"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Account Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Farm Information & Location */}
          <div className="space-y-3 pt-4 border-t border-gray-100">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                2. Farm Location & Geolocation
              </h3>
              <button
                type="button"
                onClick={handleGetCoordinates}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1"
              >
                <Navigation className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
                <span>Autofill Farm GPS</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-700 block mb-1">Farm / Agro Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Patel Organic Green Acres"
                  value={formData.farm_name}
                  onChange={(e) => setFormData({ ...formData, farm_name: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-700 block mb-1">Farm Physical Address / Survey No.</label>
                <input
                  type="text"
                  required
                  placeholder="Sy No. 44, Chevella Road, Shabad Mandal"
                  value={formData.farm_address}
                  onChange={(e) => setFormData({ ...formData, farm_address: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Village / Town</label>
                <input
                  type="text"
                  placeholder="Shabad"
                  value={formData.village_town}
                  onChange={(e) => setFormData({ ...formData, village_town: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">District</label>
                <input
                  type="text"
                  required
                  placeholder="Rangareddy"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">State</label>
                <input
                  type="text"
                  required
                  placeholder="Telangana"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">PIN Code</label>
                <input
                  type="text"
                  required
                  placeholder="501504"
                  value={formData.pin_code}
                  onChange={(e) => setFormData({ ...formData, pin_code: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={formData.latitude}
                  onChange={(e) => setFormData({ ...formData, latitude: parseFloat(e.target.value) })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={formData.longitude}
                  onChange={(e) => setFormData({ ...formData, longitude: parseFloat(e.target.value) })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Crops & Operations */}
          <div className="space-y-3 pt-4 border-t border-gray-100">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              3. Crops & Delivery Radius
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-700 block mb-1">Main Crops Cultivated</label>
                <input
                  type="text"
                  placeholder="Tomatoes, Capsicum, Rice, Spinach"
                  value={formData.main_crops}
                  onChange={(e) => setFormData({ ...formData, main_crops: e.target.value })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Delivery Radius (km)</label>
                <input
                  type="number"
                  value={formData.delivery_radius_km}
                  onChange={(e) => setFormData({ ...formData, delivery_radius_km: parseFloat(e.target.value) })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Daily Order Capacity</label>
                <input
                  type="number"
                  value={formData.daily_order_capacity}
                  onChange={(e) => setFormData({ ...formData, daily_order_capacity: parseInt(e.target.value) })}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-2"
          >
            <Sprout className="w-4 h-4" />
            <span>{loading ? 'Creating Farmer Account...' : 'Complete Farmer Registration'}</span>
          </button>
        </form>

        <div className="text-center text-xs text-gray-500 pt-2">
          Already registered as a farmer?{' '}
          <Link to="/login" className="font-bold text-emerald-600 hover:underline">
            Farmer Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
