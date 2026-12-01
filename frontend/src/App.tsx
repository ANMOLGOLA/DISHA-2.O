import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes';
import { setUnauthorizedHandler } from './api/client';
import { useAppStore } from './store/useAppStore';

export const App: React.FC = () => {
  const hydrateSession = useAppStore((s) => s.hydrateSession);
  const handleUnauthorized = useAppStore((s) => s.handleUnauthorized);

  useEffect(() => {
    setUnauthorizedHandler((msg) => handleUnauthorized(msg));
    void hydrateSession();
    return () => setUnauthorizedHandler(null);
  }, [hydrateSession, handleUnauthorized]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
};

export default App;
