import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AdminTruck, Vehicle } from '../../../api/types';
import {
  DEFAULT_DEMO_VDO_ID,
  buildTruckMarkerHtml,
  getTelemetrySourceLabel,
  isRealMdvrStreamConfigured,
  mergeBackendFleetVehicles,
  normalizeHeadingDeg,
} from '../../../utils/fleetPresentation';
import { AdminMdvrPanel } from '../AdminMdvrPanel';

test('mergeBackendFleetVehicles uses exact backend positions, heading_deg, and simulated telemetry metadata', () => {
  const backendVehicles: Vehicle[] = [
    {
      id: 'veh-nh6-01',
      name: 'DISHA-01 (cargo truck)',
      callsign: 'DISHA-01',
      cargo: 'Essential Corridor Freight',
      status: 'On Route',
      current_km: 40,
      total_km: 240,
      eta_min: 180,
      delay_min: 0,
      origin: 'Guwahati',
      destination: 'Silchar',
      at_risk: false,
      active_segment_id: 'seg-ngp-sum-003',
      assigned_route_id: 'route-shillong-bypass',
      speed_kmh: 46,
      lat: 25.8123,
      lng: 91.8741,
      heading_deg: 164.2,
      data_source: 'simulated',
      is_live: false,
    },
    {
      id: 'veh-nh6-02',
      name: 'DISHA-02 (fuel tanker)',
      callsign: 'DISHA-02',
      cargo: 'Medical / Cryogenic Tanker',
      status: 'Rerouted',
      current_km: 110,
      total_km: 240,
      eta_min: 145,
      delay_min: 15,
      origin: 'Guwahati',
      destination: 'Silchar',
      at_risk: true,
      active_segment_id: 'seg-sum-umi-002',
      assigned_route_id: 'route-shillong-city',
      speed_kmh: 34,
      lat: 25.6011,
      lng: 91.8902,
      heading_deg: 215.7,
      data_source: 'simulated',
      is_live: false,
    },
  ];

  const adminMeta: AdminTruck[] = [
    {
      id: 'veh-nh6-01',
      reg: 'DISHA-01',
      driver: 'Ramesh Bora',
      cargo: 'Cold-Chain Insulin',
      corridor: 'Guwahati -> Silchar (route-shillong-bypass)',
      status: 'Moving',
      speedKmh: 46,
      lat: 25.0,
      lng: 91.0,
      dmsStatus: 'Attentive',
      adasStatus: 'Lane Locked',
      cargoTemp: '4.1°C',
      signal: '4G · 92%',
      mdvrChannels: 4,
      vdoStreamId: DEFAULT_DEMO_VDO_ID,
    },
  ];

  const merged = mergeBackendFleetVehicles(backendVehicles, adminMeta);

  assert.equal(merged.length, 2);
  assert.equal(merged[0].lat, 25.8123);
  assert.equal(merged[0].lng, 91.8741);
  assert.equal(merged[0].heading_deg, 164.2);
  assert.equal(merged[0].driver, 'Ramesh Bora');
  assert.equal(merged[0].data_source, 'simulated');
  assert.equal(merged[0].is_live, false);

  assert.equal(merged[1].id, 'veh-nh6-02');
  assert.equal(merged[1].lat, 25.6011);
  assert.equal(merged[1].lng, 91.8902);
  assert.equal(merged[1].heading_deg, 215.7);
  assert.equal(merged[1].status, 'Rerouted');
  assert.equal(getTelemetrySourceLabel(merged[0].data_source, merged[0].is_live), 'Simulated telemetry · Non-live');
});

test('buildTruckMarkerHtml rotates SVG marker by heading_deg with accessible label and selected state', () => {
  assert.equal(normalizeHeadingDeg(375.4), 15.4);
  assert.equal(normalizeHeadingDeg(-90), 270);

  const selectedHtml = buildTruckMarkerHtml({
    id: 'veh-nh6-01',
    label: 'DISHA-01',
    headingDeg: 142.5,
    status: 'Moving',
    selected: true,
    isLight: false,
  });

  assert.match(selectedHtml, /aria-label="Truck DISHA-01, Moving, heading 143 degrees, selected"/);
  assert.match(selectedHtml, /data-truck-marker="veh-nh6-01"/);
  assert.match(selectedHtml, /data-selected="true"/);
  assert.match(selectedHtml, /transform:rotate\(142\.5deg\)/);
  assert.match(selectedHtml, /<svg/);
  assert.match(selectedHtml, /DISHA-01/);
});

test('AdminMdvrPanel shows Demo preview / stream not connected when no real stream is configured and keeps controls', () => {
  assert.equal(isRealMdvrStreamConfigured(DEFAULT_DEMO_VDO_ID), false);
  assert.equal(isRealMdvrStreamConfigured(''), false);
  assert.equal(isRealMdvrStreamConfigured('custom-live-stream-id'), true);

  const truck: AdminTruck = {
    id: 'veh-nh6-01',
    reg: 'DISHA-01',
    driver: 'Ramesh Bora',
    cargo: 'Cold-Chain Insulin',
    corridor: 'Guwahati → Silchar',
    status: 'Moving',
    speedKmh: 46,
    lat: 25.8123,
    lng: 91.8741,
    heading_deg: 164,
    dmsStatus: 'Attentive',
    adasStatus: 'Lane Locked',
    cargoTemp: '4.1°C',
    signal: '4G · 92%',
    mdvrChannels: 4,
    vdoStreamId: DEFAULT_DEMO_VDO_ID,
    data_source: 'simulated',
    is_live: false,
  };

  const idleHtml = renderToStaticMarkup(
    React.createElement(AdminMdvrPanel, {
      selectedTruck: truck,
      liveFeedOpen: false,
      muted: true,
      channel: 'CH-1 FRONT',
      streamKey: 1,
      vdoUrl: 'https://vdo.ninja/?view=i6Qc95P&muted',
      isDark: true,
      onChangeChannel: () => undefined,
      onToggleFeed: () => undefined,
      onToggleMute: () => undefined,
      onReconnect: () => undefined,
    })
  );

  assert.match(idleHtml, /Demo preview \/ stream not connected/);
  assert.match(idleHtml, /CH-1 FRONT/);
  assert.match(idleHtml, /CH-2 CABIN DMS/);
  assert.match(idleHtml, /Open Demo Preview/);
  assert.doesNotMatch(idleHtml, /Open Live Dashcam View/);
  assert.doesNotMatch(idleHtml, /REC ·/);

  const openHtml = renderToStaticMarkup(
    React.createElement(AdminMdvrPanel, {
      selectedTruck: truck,
      liveFeedOpen: true,
      muted: true,
      channel: 'CH-2 CABIN DMS',
      streamKey: 2,
      vdoUrl: 'https://vdo.ninja/?view=i6Qc95P&muted',
      isDark: true,
      onChangeChannel: () => undefined,
      onToggleFeed: () => undefined,
      onToggleMute: () => undefined,
      onReconnect: () => undefined,
    })
  );

  assert.match(openHtml, /DEMO PREVIEW · STREAM NOT CONNECTED · CH-2 CABIN DMS · DISHA-01/);
  assert.match(openHtml, /Unmute/);
  assert.match(openHtml, /Stop/);
});

test('AdminMode renders Fleet Map Panel above MDVR Panel in the right column and stacks responsively', () => {
  const source = readFileSync(resolve(process.cwd(), 'src/pages/AdminMode.tsx'), 'utf8');
  const mapIdx = source.indexOf('<AdminFleetMapPanel');
  const mdvrIdx = source.indexOf('<AdminMdvrPanel');
  assert.ok(mapIdx > 0, 'Expected AdminFleetMapPanel in AdminMode.tsx');
  assert.ok(mdvrIdx > mapIdx, 'Expected AdminFleetMapPanel above AdminMdvrPanel');
  assert.match(source, /grid-cols-1 xl:grid-cols-12/);
});
