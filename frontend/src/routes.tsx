import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Landing } from './pages/Landing';
import { Console } from './pages/Console';
import { DesignPreview } from './pages/DesignPreview';

const Fleet = lazy(() => import('./pages/Fleet'));
const FieldReport = lazy(() => import('./pages/FieldReport'));
const AboutModel = lazy(() => import('./pages/AboutModel'));
const DriverHUD = lazy(() => import('./pages/DriverHUD'));
const AdminMode = lazy(() => import('./pages/AdminMode'));
const DriverRegister = lazy(() => import('./pages/DriverRegister'));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-night-950">
    <span className="font-mono text-mist-300 text-sm animate-pulse">Loading…</span>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/console" element={<Console />} />
      <Route path="/design" element={<DesignPreview />} />
      <Route
        path="/fleet"
        element={
          <Suspense fallback={<PageLoader />}>
            <Fleet />
          </Suspense>
        }
      />
      <Route
        path="/report"
        element={
          <Suspense fallback={<PageLoader />}>
            <FieldReport />
          </Suspense>
        }
      />
      <Route
        path="/about-model"
        element={
          <Suspense fallback={<PageLoader />}>
            <AboutModel />
          </Suspense>
        }
      />
      <Route
        path="/driver"
        element={
          <Suspense fallback={<PageLoader />}>
            <DriverHUD />
          </Suspense>
        }
      />
      <Route
        path="/register"
        element={
          <Suspense fallback={<PageLoader />}>
            <DriverRegister />
          </Suspense>
        }
      />
      <Route
        path="/admin"
        element={
          <Suspense fallback={<PageLoader />}>
            <AdminMode />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
