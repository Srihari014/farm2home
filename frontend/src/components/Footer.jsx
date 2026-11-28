import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Heart, Leaf, HelpCircle, Phone, Mail } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="bg-gray-900 text-gray-300 mt-20 border-t border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand & Vision */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <span className="text-2xl">🌱</span>
              <span className="text-xl font-bold text-white tracking-tight">
                Farm<span className="text-emerald-500">2</span>Home
              </span>
            </div>
            <p className="text-sm text-gray-400 leading-relaxed">
              Empowering Indian farmers by enabling direct-to-consumer digital commerce. Reducing intermediaries, ensuring transparent prices, minimizing post-harvest losses, and delivering farm freshness straight to your kitchen.
            </p>
            <div className="text-xs text-gray-500">
              Currency: INR (₹) • Timezone: Asia/Kolkata (IST)
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Explore Marketplace
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/products" className="hover:text-emerald-400 transition-colors">
                  All Farm Produce
                </Link>
              </li>
              <li>
                <Link to="/farmers" className="hover:text-emerald-400 transition-colors">
                  Nearby Farmer Map
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-emerald-400 transition-colors">
                  How Direct Commerce Works
                </Link>
              </li>
            </ul>
          </div>

          {/* Farmer Community */}
          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Farmer Community
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/seller-register" className="hover:text-emerald-400 transition-colors">
                  Register as a Seller
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-emerald-400 transition-colors">
                  Farmer Portal Sign In
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-emerald-400 transition-colors">
                  Fair Price Guarantee
                </Link>
              </li>
              <li>
                <span className="text-xs px-2 py-1 bg-emerald-950 text-emerald-400 border border-emerald-800 rounded">
                  0% Hidden Commission
                </span>
              </li>
            </ul>
          </div>

          {/* Platform & Governance */}
          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Platform & Governance
            </h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Verified Farmer Audits</span>
              </li>
              <li className="flex items-center space-x-2">
                <Leaf className="w-4 h-4 text-emerald-500" />
                <span>Harvest-to-Door Traceability</span>
              </li>
              <li className="pt-2">
                <Link to="/admin-login" className="text-xs text-gray-500 hover:text-gray-300">
                  Administration Access
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-gray-800 flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
          <p>© {new Date().getFullYear()} Farm2Home Digital Marketplace. Built for Indian Agriculture.</p>
          <p className="flex items-center space-x-1 mt-2 md:mt-0">
            <span>Made with direct farmer empowerment in mind</span>
          </p>
        </div>
      </div>
    </footer>
  );
};
