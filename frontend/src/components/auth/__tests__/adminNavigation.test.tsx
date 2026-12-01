import assert from 'node:assert/strict';
import test, { afterEach, beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { Nav } from '../../landing/Nav';
import { AppRoutes } from '../../../routes';
import { useAppStore } from '../../../store/useAppStore';
import { UserPublic } from '../../../api/types';

const originalUseSyncExternalStore = React.useSyncExternalStore;

const DRIVER_USER: UserPublic = {
  id: 'drv-1',
  email: 'driver@nh6logistics.in',
  full_name: 'Bikramjit Das',
  role: 'driver',
  assigned_vehicle_id: 'TRK-01',
  created_at: '2026-11-28T00:00:00Z',
};

const ADMIN_USER: UserPublic = {
  id: 'adm-1',
  email: 'ops.admin@disha.gov.in',
  full_name: 'Ops Admin',
  role: 'admin',
  assigned_vehicle_id: null,
  created_at: '2026-11-28T00:00:00Z',
};

function resetAuthState() {
  useAppStore.setState({
    authUser: null,
    authToken: null,
    authHydrated: true,
    authLoading: false,
    authNotice: null,
    theme: 'dark',
    lang: 'en',
  });
}

beforeEach(() => {
  // In React SSR, useSyncExternalStore calls getServerSnapshot (Zustand's initial snapshot).
  // Route getServerSnapshot -> getSnapshot so test store mutations apply cleanly.
  React.useSyncExternalStore = <T,>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T
  ) => originalUseSyncExternalStore(subscribe, getSnapshot, getSnapshot);
});

afterEach(() => {
  React.useSyncExternalStore = originalUseSyncExternalStore;
  resetAuthState();
});

test('home page Nav shows clickable Admin sign-in link without lock icon when logged out', () => {
  resetAuthState();

  const html = renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/'] }, React.createElement(Nav))
  );

  assert.match(html, /<a[^>]*href="\/login\?role=admin"[^>]*>Admin<\/a>/);
  assert.doesNotMatch(html, /aria-disabled="true"[^>]*>.*Admin/);
  assert.doesNotMatch(html, /Locked while in Driver Mode/);
});

test('home page Nav keeps Admin as a clickable sign-in link (no lock icon) while driver is logged in', () => {
  useAppStore.setState({
    authUser: DRIVER_USER,
    authToken: 'driver-jwt-token',
    authHydrated: true,
  });

  const html = renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/'] }, React.createElement(Nav))
  );

  assert.match(html, /<a[^>]*href="\/login\?role=admin"[^>]*>Admin<\/a>/);
  assert.doesNotMatch(html, /<a[^>]*href="\/admin"/);
  assert.doesNotMatch(html, /aria-disabled="true"[^>]*>.*Admin/);
  assert.doesNotMatch(html, /Locked while in Driver Mode/);
});

test('logged-in driver can open Admin login & registration pages without silent logout and sees switch-account action', () => {
  useAppStore.setState({
    authUser: DRIVER_USER,
    authToken: 'driver-jwt-token',
    authHydrated: true,
  });

  const loginHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/login?role=admin'] },
      React.createElement(AppRoutes)
    )
  );

  assert.match(loginHtml, /Sign in to DISHA/);
  assert.match(loginHtml, /Sign In to Admin Portal/);
  assert.match(loginHtml, /Register with Admin Invite Code/);
  assert.match(loginHtml, /Signed in as Driver · Bikramjit Das/);
  assert.match(loginHtml, /Sign out &amp; switch account/);
  assert.match(loginHtml, /Return to Driver Portal/);

  const registerHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/register/admin'] },
      React.createElement(AppRoutes)
    )
  );

  assert.match(registerHtml, /Create Admin Account/);
  assert.match(registerHtml, /Admin Invite Code/);
  assert.match(registerHtml, /Sign out &amp; switch account/);

  // Driver session must remain intact until explicit sign-out or verified Admin auth
  const state = useAppStore.getState();
  assert.equal(state.authUser?.role, 'driver');
  assert.equal(state.authToken, 'driver-jwt-token');
});

test('wrong-role route access denies driver entry into Admin/Fleet and denies admin entry into Driver', () => {
  useAppStore.setState({
    authUser: DRIVER_USER,
    authToken: 'driver-jwt-token',
    authHydrated: true,
  });

  const adminAttemptHtml = renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/admin'] }, React.createElement(AppRoutes))
  );

  assert.match(adminAttemptHtml, /403 · Access Denied/);
  assert.match(adminAttemptHtml, /Admin Portal Restricted/);
  assert.match(adminAttemptHtml, /Back to Driver Portal/);
  assert.match(adminAttemptHtml, /Admin Sign-In/);
  assert.equal(useAppStore.getState().authToken, 'driver-jwt-token');

  useAppStore.setState({
    authUser: ADMIN_USER,
    authToken: 'admin-jwt-token',
    authHydrated: true,
  });

  const driverAttemptHtml = renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/driver'] }, React.createElement(AppRoutes))
  );

  assert.match(driverAttemptHtml, /403 · Access Denied/);
  assert.match(driverAttemptHtml, /Wrong Portal Role/);
  assert.match(driverAttemptHtml, /Back to Admin Portal/);
});
