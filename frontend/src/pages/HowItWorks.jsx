import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout, ShoppingCart, Truck, CheckCircle2, ShieldCheck,
  TrendingDown, ArrowRight, DollarSign, HeartHandshake
} from 'lucide-react';

export const HowItWorks = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Intro Hero */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
          Transparent Agricultural Commerce
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
          How Farm2Home Re-engineers the Food Supply Chain
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          From open fields to your family table in 24 hours. Here is how our transparent direct marketplace operates.
        </p>
      </div>

      {/* 4-Step Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Step 1 */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs relative space-y-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-lg">
            1
          </div>
          <h3 className="text-base font-bold text-gray-900">Farmer Lists Harvest</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            The farmer uploads real crop photos, specifies harvest date, selects delivery dates & time slots, and sets their own fair price.
          </p>
        </div>

        {/* Step 2 */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs relative space-y-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-lg">
            2
          </div>
          <h3 className="text-base font-bold text-gray-900">Consumer Discovers</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Consumers browse verified nearby growers on the interactive map, choose preferred delivery dates/slots, and place an order.
          </p>
        </div>

        {/* Step 3 */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs relative space-y-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-lg">
            3
          </div>
          <h3 className="text-base font-bold text-gray-900">Fresh Harvest Prep</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            The farmer receives the order directly, harvests freshly to demand, packages the produce, and updates order preparation milestones.
          </p>
        </div>

        {/* Step 4 */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs relative space-y-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-lg">
            4
          </div>
          <h3 className="text-base font-bold text-gray-900">Doorstep Delivery</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Produce arrives fresh at the consumer's home within the selected slot. After delivery, the buyer submits a verified rating.
          </p>
        </div>
      </div>

      {/* Transparent Price Breakdown Explainer */}
      <div className="bg-emerald-900 text-white rounded-3xl p-8 sm:p-10 shadow-xl space-y-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-extrabold">Transparent Price Guarantee</h2>
          <p className="text-sm text-emerald-100 mt-2">
            Every rupee you pay on Farm2Home is completely itemized with zero concealed markups:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-emerald-800">
          <div className="bg-emerald-800/60 p-4 rounded-xl border border-emerald-700/60 space-y-1">
            <span className="text-xs uppercase font-bold text-emerald-300">Produce Subtotal</span>
            <p className="text-xl font-bold">100% to Farmer</p>
            <p className="text-xs text-emerald-200">The entire produce amount directly reaches the cultivating farmer without commission deductions.</p>
          </div>

          <div className="bg-emerald-800/60 p-4 rounded-xl border border-emerald-700/60 space-y-1">
            <span className="text-xs uppercase font-bold text-emerald-300">Distance Delivery Fee</span>
            <p className="text-xl font-bold">Fair Mileage Rate</p>
            <p className="text-xs text-emerald-200">Calculated transparently via GPS (Base ₹25 + ₹4/km). Covers actual transit from farm to kitchen.</p>
          </div>

          <div className="bg-emerald-800/60 p-4 rounded-xl border border-emerald-700/60 space-y-1">
            <span className="text-xs uppercase font-bold text-emerald-300">Platform Convenience Fee</span>
            <p className="text-xl font-bold">Flat ₹10 per Order</p>
            <p className="text-xs text-emerald-200">Fixed minimal service fee to maintain AI forecasting algorithms, server security, and farmer verification.</p>
          </div>
        </div>

        <div className="pt-4 flex justify-center">
          <Link
            to="/products"
            className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold text-sm shadow-md transition-all flex items-center space-x-2"
          >
            <span>Start Exploring Farm Produce</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
