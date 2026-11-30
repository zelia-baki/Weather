import React from 'react';
import { useLocation } from 'react-router-dom';

// =============================================================================
//  src/components/Payment/storefrontSkin.jsx
//
//  The payment result pages (success / cancelled / error) are shared by the
//  whole platform. When the visitor comes from the storefront (shop, auction
//  deposits), they get the storefront look — cream, brown, green, the same
//  fonts and rounded shapes — through scoped overrides. Everywhere else the
//  pages keep their default appearance.
// =============================================================================

export const isStorefrontPath = (pathname) =>
  pathname.startsWith('/shop') || pathname.startsWith('/auction');

const SKIN = `
  .ps-store { font-family: 'Epilogue', sans-serif; }
  .ps-store .min-h-screen { min-height: 72vh !important; }
  .ps-store [class*="bg-gradient-to"] { background: #f8f5ef !important; }
  .ps-store .bg-white { background: #fff !important; border: 1px solid rgba(43,30,21,0.12); border-radius: 26px !important;
    box-shadow: 0 30px 70px rgba(43,30,21,0.08) !important; }
  .ps-store h1, .ps-store h2 { font-family: 'Cormorant Garamond', serif !important; font-weight: 500 !important; color: #2b1e15 !important; }
  .ps-store .text-3xl { font-size: 40px !important; line-height: 1.05 !important; }

  .ps-store .text-gray-900, .ps-store .text-gray-800 { color: #2b1e15 !important; }
  .ps-store .text-gray-700, .ps-store .text-gray-600, .ps-store .text-gray-500 { color: rgba(43,30,21,0.62) !important; }
  .ps-store .text-gray-400 { color: rgba(43,30,21,0.42) !important; }

  /* Icon circles */
  .ps-store .bg-green-100, .ps-store .bg-blue-100, .ps-store .bg-purple-100 { background: rgba(47,93,58,0.1) !important; }
  .ps-store .bg-red-100, .ps-store .bg-yellow-100, .ps-store .bg-orange-100, .ps-store .bg-pink-100 { background: rgba(168,100,42,0.12) !important; }
  .ps-store .text-green-600, .ps-store .text-blue-600, .ps-store .text-purple-600,
  .ps-store .text-green-700, .ps-store .text-blue-700 { color: #2f5d3a !important; }
  .ps-store .text-red-600, .ps-store .text-yellow-600, .ps-store .text-orange-600, .ps-store .text-pink-600,
  .ps-store .text-red-700, .ps-store .text-yellow-700, .ps-store .text-yellow-800 { color: #a8642a !important; }

  /* Info boxes */
  .ps-store .bg-green-50, .ps-store .bg-blue-50, .ps-store .bg-purple-50, .ps-store .bg-gray-50,
  .ps-store .bg-red-50, .ps-store .bg-yellow-50, .ps-store .bg-orange-50 { background: #f6f5f2 !important; border-radius: 16px !important; }
  .ps-store [class*="border-green-2"], .ps-store [class*="border-blue-2"], .ps-store [class*="border-red-2"],
  .ps-store [class*="border-yellow-2"], .ps-store [class*="border-orange-2"], .ps-store [class*="border-gray-2"] {
    border-color: rgba(43,30,21,0.1) !important; }

  /* Buttons */
  .ps-store button[class*="bg-green-6"], .ps-store button[class*="bg-blue-6"], .ps-store button[class*="bg-purple-6"],
  .ps-store button[class*="bg-gray-9"], .ps-store button[class*="bg-red-6"], .ps-store button[class*="bg-yellow-6"],
  .ps-store button[class*="bg-orange-6"], .ps-store a[class*="bg-green-6"], .ps-store a[class*="bg-blue-6"] {
    background: #2f5d3a !important; color: #fff !important; border-radius: 999px !important; }
  .ps-store button[class*="bg-green-6"]:hover, .ps-store button[class*="bg-blue-6"]:hover,
  .ps-store button[class*="bg-gray-9"]:hover, .ps-store button[class*="bg-red-6"]:hover { background: #264d30 !important; }
  .ps-store button[class*="bg-gray-1"], .ps-store button[class*="bg-gray-2"], .ps-store button.border {
    background: transparent !important; color: #2b1e15 !important; border: 1px solid rgba(43,30,21,0.18) !important; border-radius: 999px !important; }
  .ps-store .animate-spin { color: #2f5d3a !important; border-color: rgba(47,93,58,0.25) !important; border-top-color: #2f5d3a !important; }
`;

/** Wraps a payment result page with the storefront look when on a storefront path. */
export const StorefrontSkin = ({ children }) => {
  const { pathname } = useLocation();
  if (!isStorefrontPath(pathname)) return children;
  return (
    <div className="ps-store">
      <style>{SKIN}</style>
      {children}
    </div>
  );
};
