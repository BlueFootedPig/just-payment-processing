import React from 'react';
import BrandingPage from './BrandingPage';
import TransferPage from './demo/TransferPage';

export default function App() {
  return new URLSearchParams(window.location.search).get('mode') === 'branding' ? <BrandingPage /> : <TransferPage />;
}
