import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import {
  MapPin, Star, Truck, Navigation, Search, CheckCircle,
  ExternalLink, Sparkles, Filter
} from 'lucide-react';
import api from '../services/api';

// Custom Farm Pin Icon for Leaflet
const farmIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

export const Farmers = () => {
  // Default coordinates: Hyderabad Gachibowli cluster
  const [coords, setCoords] = useState({ lat: 17.4401, lng: 78.3489 });
  const [maxRadius, setMaxRadius] = useState(50);
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    fetchNearbyFarmers();
  }, [coords, maxRadius]);

  const fetchNearbyFarmers = async () => {
    setLoading(true);
    try {
      const res = await api.get(
        `/locations/nearby-farmers?lat=${coords.lat}&lng=${coords.lng}&max_radius_km=${maxRadius}`
      );
      setFarmers(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
        setLocating(false);
      },
      (err) => {
        alert('Could not retrieve GPS location. Using default Hyderabad coordinates.');
        setLocating(false);
      }
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header and Geolocation Controls */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-2">
              <MapPin className="w-3.5 h-3.5" />
              <span>Hyper-Local Farmer Network</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              Discover Nearby Farms & Orchards
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Locate verified sellers within your delivery perimeter for ultra-fresh harvest dispatch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleGetCurrentLocation}
              disabled={locating}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center space-x-2"
            >
              <Navigation className={`w-4 h-4 ${locating ? 'animate-spin' : ''}`} />
              <span>{locating ? 'Locating...' : 'Use My GPS Location'}</span>
            </button>

            {/* Radius select */}
            <select
              value={maxRadius}
              onChange={(e) => setMaxRadius(Number(e.target.value))}
              className="text-xs font-semibold border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
            >
              <option value="15">Within 15 km</option>
              <option value="30">Within 30 km</option>
              <option value="50">Within 50 km</option>
            </select>
          </div>
        </div>
      </div>

      {/* Map View */}
      <div className="h-96 rounded-2xl overflow-hidden border border-gray-200 shadow-md relative z-10">
        <MapContainer
          center={[coords.lat, coords.lng]}
          zoom={10}
          scrollWheelZoom={false}
          className="w-full h-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* User Location Marker */}
          <Marker position={[coords.lat, coords.lng]} icon={userIcon}>
            <Popup>
              <div className="text-xs font-bold text-gray-800">
                📍 Your Location
              </div>
            </Popup>
          </Marker>

          {/* Farmer Markers */}
          {farmers.map((f) => (
            <Marker key={f.seller_id} position={[f.latitude, f.longitude]} icon={farmIcon}>
              <Popup>
                <div className="p-1 space-y-1 text-xs">
                  <h4 className="font-bold text-emerald-800">{f.farm_name}</h4>
                  <p className="text-gray-600">{f.village_town}, {f.district}</p>
                  <p className="font-bold text-gray-900">{f.distance_km} km away</p>
                  <Link
                    to={`/products?seller_id=${f.seller_id}`}
                    className="block text-center mt-2 px-2 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold"
                  >
                    View Produce
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Farmer Cards List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-900">
            Registered Farmers Near You ({farmers.length})
          </h2>
          <span className="text-xs text-gray-500">
            Deliverable radius verified
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600"></div>
          </div>
        ) : farmers.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-gray-100 shadow-xs space-y-2">
            <span className="text-3xl">🚜</span>
            <p className="text-sm font-semibold text-gray-700">No farmers found in selected radius</p>
            <p className="text-xs text-gray-400">Expand the search perimeter to 50 km to discover regional growers.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {farmers.map((f) => (
              <div
                key={f.seller_id}
                className="bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-gray-900 text-base">{f.farm_name}</h3>
                      <p className="text-xs text-gray-500 flex items-center space-x-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{f.village_town || f.district}, {f.state}</span>
                      </p>
                    </div>
                    <span className="flex items-center space-x-1 bg-yellow-50 text-yellow-800 text-xs font-bold px-2 py-1 rounded-md border border-yellow-100">
                      <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
                      <span>{f.average_rating || 5.0}</span>
                    </span>
                  </div>

                  <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100/60 text-xs space-y-1">
                    <div className="flex justify-between text-emerald-900 font-semibold">
                      <span>Distance: {f.distance_km} km</span>
                      <span className={f.is_serviceable ? 'text-emerald-700' : 'text-amber-600'}>
                        {f.is_serviceable ? '✓ Serviceable' : 'Exceeds radius'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Estimated Delivery Fee: <strong>₹{f.estimated_delivery_fee}</strong>
                    </div>
                  </div>

                  {f.main_crops && (
                    <p className="text-xs text-gray-600">
                      <strong className="text-gray-700">Crops:</strong> {f.main_crops}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500">
                    {f.available_products_count} crops available
                  </span>
                  <Link
                    to={`/products?seller_id=${f.seller_id}`}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    View Harvest
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
