import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RouteDetails } from '../../../api/types';
import {
  evaluateRouteSet,
  getRouteRiskColor,
  stripBackendRankSuffix,
} from '../../../utils/routePresentation';
import { RouteCard } from '../RouteCard';

function makeRoute(overrides: Partial<RouteDetails> = {}): RouteDetails {
  return {
    id: 'route-nh6-direct',
    name: 'NH-6 Direct Corridor (Recommended: Safest)',
    mode: 'safest',
    route_type: 'recommended',
    status: 'caution',
    path: [
      [25.35, 92.36],
      [24.83, 92.77],
    ],
    distance_km: 120.4,
    eta_min: 195,
    risk_exposure: 54,
    aggregate_risk_score: 0.54,
    risk_level: 'high',
    segment_ids: ['seg-khl-lum-001', 'seg-lum-bdp-001'],
    advisories: ['Steep ghat grade with heavy rainfall and landslide watch near Lumshnong'],
    geometry_source: 'cached_osm',
    low_risk_km: 0,
    moderate_risk_km: 0,
    high_risk_km: 120.4,
    blocked_km: 0,
    blocked_avoided: true,
    summary: 'Steep ghat grade with heavy rainfall and landslide watch near Lumshnong',
    recommended: true,
    recommended_for: ['safest'],
    delay_min: 35,
    ...overrides,
  };
}

function renderCard(
  route: RouteDetails,
  routes: RouteDetails[],
  opts: {
    selectedRouteId?: string;
    assignedVehicleRouteId?: string | null;
    hasSelectedVehicle?: boolean;
    routeMode?: 'safest' | 'balanced' | 'fastest' | 'compare';
    isLight?: boolean;
  } = {}
): string {
  const evaluation = evaluateRouteSet(routes, {
    preferredRecommendedId: routes.find((r) => r.recommended)?.id || routes[0]?.id,
    assignedVehicleRouteId: opts.assignedVehicleRouteId ?? null,
    hasSelectedVehicle: opts.hasSelectedVehicle ?? false,
    routeMode: opts.routeMode ?? 'safest',
  });
  const meta = evaluation.byId[route.id];
  const canSelect = Boolean(meta?.canSelect);
  const hasValidSelection = Boolean(
    opts.selectedRouteId && evaluation.byId[opts.selectedRouteId]?.canSelect
  );

  return renderToStaticMarkup(
    React.createElement(RouteCard, {
      route,
      displayName: meta?.displayName,
      roleLabel: meta?.roleLabel,
      canSelect,
      warningMessage: meta?.warningMessage,
      isPrimaryMapLine: route.id === evaluation.primaryMapRouteId,
      isSelected: Boolean(canSelect && opts.selectedRouteId === route.id),
      hasAnySelection: hasValidSelection,
      isRecommended: Boolean(meta?.isRecommended),
      isVehicleCurrentRoute: Boolean(meta?.isVehicleCurrentRoute),
      isLight: opts.isLight ?? true,
      onSelect: () => undefined,
    })
  );
}

test('single high-risk route (Khliehriat -> Silchar) hides Recommended/Safest/Use this route and shows explicit warning', () => {
  const singleHigh = makeRoute({
    id: 'route-nh6-direct',
    name: 'NH-6 Direct Corridor (Recommended: Safest)',
    aggregate_risk_score: 0.54,
    risk_level: 'high',
    recommended: true,
  });

  const evalResult = evaluateRouteSet([singleHigh], {
    preferredRecommendedId: singleHigh.id,
    routeMode: 'safest',
  });
  const meta = evalResult.byId[singleHigh.id];

  assert.equal(stripBackendRankSuffix(singleHigh.name), 'NH-6 Direct Corridor');
  assert.equal(evalResult.hasRecommendedRoute, false);
  assert.equal(evalResult.recommendedRouteId, null);
  assert.equal(meta.isRecommended, false);
  assert.equal(meta.canSelect, false);
  assert.equal(
    meta.warningMessage,
    'High-risk route — no verified safer alternative is available.'
  );
  assert.equal(getRouteRiskColor('high', true), '#DC2626');
  assert.equal(getRouteRiskColor('high', false), '#EF4444');

  const html = renderCard(singleHigh, [singleHigh], { routeMode: 'safest' });
  assert.match(html, /NH-6 Direct Corridor/);
  assert.match(html, /high · 54%/);
  assert.match(html, /High-risk route — no verified safer alternative is available\./);
  assert.match(html, /landslide watch near Lumshnong/);
  assert.match(html, /Single Verified Path/);
  assert.doesNotMatch(html, /Recommended/);
  assert.doesNotMatch(html, /Safest/);
  assert.doesNotMatch(html, /Use this route/);
});

test('single blocked route and blocked route alongside alternatives never allow selection or recommendation', () => {
  const singleBlocked = makeRoute({
    id: 'route-nh6-blocked',
    name: 'NH-6 Direct Corridor (Recommended: Safest)',
    aggregate_risk_score: 0.96,
    risk_level: 'blocked',
    blocked_km: 12.5,
    high_risk_km: 40,
    recommended: true,
    summary: 'Active landslide closure on Sonapur–Lumshnong stretch',
  });

  const singleEval = evaluateRouteSet([singleBlocked], {
    preferredRecommendedId: singleBlocked.id,
    routeMode: 'safest',
  });
  assert.equal(singleEval.hasRecommendedRoute, false);
  assert.equal(singleEval.byId[singleBlocked.id].canSelect, false);
  assert.equal(singleEval.byId[singleBlocked.id].isRecommended, false);
  assert.equal(getRouteRiskColor('blocked', true), '#B91C1C');
  assert.equal(getRouteRiskColor('blocked', false), '#E5383B');

  const singleBlockedHtml = renderCard(singleBlocked, [singleBlocked]);
  assert.match(singleBlockedHtml, /Blocked · 96%/);
  assert.match(singleBlockedHtml, /Blocked route — no verified alternative is available\./);
  assert.doesNotMatch(singleBlockedHtml, /Recommended/);
  assert.doesNotMatch(singleBlockedHtml, /Safest/);
  assert.doesNotMatch(singleBlockedHtml, /Use this route/);

  const openLow = makeRoute({
    id: 'route-shillong-bypass',
    name: 'NH-6 Corridor via Shillong Bypass (Recommended: Safest)',
    risk_level: 'low',
    aggregate_risk_score: 0.21,
    blocked_km: 0,
    high_risk_km: 0,
    low_risk_km: 140,
    recommended: true,
  });
  const openMod = makeRoute({
    id: 'route-shillong-city',
    name: 'NH-6 Corridor via Shillong City (Alternate)',
    risk_level: 'moderate',
    aggregate_risk_score: 0.38,
    blocked_km: 0,
    high_risk_km: 30,
    moderate_risk_km: 30,
    low_risk_km: 100,
    recommended: false,
  });

  const mixedRoutes = [singleBlocked, openLow, openMod];
  const mixedEval = evaluateRouteSet(mixedRoutes, {
    preferredRecommendedId: openLow.id,
  });
  assert.equal(mixedEval.byId[singleBlocked.id].canSelect, false);
  assert.equal(mixedEval.byId[openLow.id].canSelect, true);
  assert.equal(mixedEval.byId[openMod.id].canSelect, true);

  const blockedInMixedHtml = renderCard(singleBlocked, mixedRoutes);
  assert.doesNotMatch(blockedInMixedHtml, /Use this route/);
  assert.match(blockedInMixedHtml, /Blocked route — road closure reported; unavailable for selection\./);
});

test('multiple routes where all options are high risk state no low/moderate option and avoid recommending', () => {
  const highOne = makeRoute({
    id: 'route-shillong-bypass',
    name: 'NH-6 Corridor via Shillong Bypass (Recommended: Safest)',
    risk_level: 'high',
    aggregate_risk_score: 0.56,
    recommended: true,
  });
  const highTwo = makeRoute({
    id: 'route-shillong-city',
    name: 'NH-6 Corridor via Shillong City (Alternate)',
    risk_level: 'high',
    aggregate_risk_score: 0.68,
    recommended: false,
  });

  const routes = [highOne, highTwo];
  const evalResult = evaluateRouteSet(routes, {
    preferredRecommendedId: highOne.id,
    routeMode: 'safest',
  });

  assert.equal(evalResult.hasLowerRiskOption, false);
  assert.equal(evalResult.hasRecommendedRoute, false);
  assert.equal(
    evalResult.summaryWarning,
    'No low- or moderate-risk option is available — all returned routes are high risk.'
  );
  assert.equal(evalResult.byId[highOne.id].isRecommended, false);
  assert.equal(evalResult.byId[highTwo.id].isRecommended, false);
  assert.equal(evalResult.byId[highOne.id].canSelect, true);
  assert.equal(evalResult.byId[highTwo.id].canSelect, true);

  const firstHtml = renderCard(highOne, routes);
  assert.doesNotMatch(firstHtml, /Recommended/);
  assert.doesNotMatch(firstHtml, /Safest/);
  assert.match(firstHtml, /High-risk route — no low- or moderate-risk option is available\./);
  assert.match(firstHtml, /Use this route/);
});

test('multiple routes with lower-risk option keep recommendation accurate and selection controls distinct', () => {
  const bypassLow = makeRoute({
    id: 'route-shillong-bypass',
    name: 'NH-6 Corridor via Shillong Bypass (Recommended: Safest)',
    risk_level: 'low',
    aggregate_risk_score: 0.22,
    low_risk_km: 150,
    high_risk_km: 0,
    recommended: true,
    summary: 'Bypass open with low hazard exposure',
  });
  const cityHigh = makeRoute({
    id: 'route-shillong-city',
    name: 'NH-6 Corridor via Shillong City (Alternate)',
    risk_level: 'high',
    aggregate_risk_score: 0.62,
    low_risk_km: 70,
    high_risk_km: 80,
    recommended: false,
    eta_min: 185,
    summary: 'Heavy urban congestion and slope runoff near Shillong',
  });

  const routes = [bypassLow, cityHigh];
  const compareEval = evaluateRouteSet(routes, {
    preferredRecommendedId: bypassLow.id,
    routeMode: 'compare',
  });
  assert.equal(compareEval.hasRecommendedRoute, true);
  assert.equal(compareEval.recommendedRouteId, bypassLow.id);
  assert.equal(compareEval.byId[bypassLow.id].isRecommended, true);
  assert.equal(compareEval.byId[bypassLow.id].roleLabel, 'Recommended Route');
  assert.equal(compareEval.byId[cityHigh.id].isRecommended, false);
  assert.equal(compareEval.byId[bypassLow.id].canSelect, true);
  assert.equal(compareEval.byId[cityHigh.id].canSelect, true);

  const selectedCityHtml = renderCard(cityHigh, routes, {
    selectedRouteId: cityHigh.id,
    routeMode: 'compare',
  });
  assert.match(selectedCityHtml, /Selected route/);
  assert.doesNotMatch(selectedCityHtml, /Recommended/);
  assert.doesNotMatch(selectedCityHtml, /Current Vehicle Route/);

  // Fastest preference returning the high-risk route first must not recommend it over the low-risk route
  const fastestFirstHigh = { ...cityHigh, recommended: true, name: 'NH-6 Corridor via Shillong City (Recommended: Fastest)' };
  const fastestAltLow = { ...bypassLow, recommended: false, name: 'NH-6 Corridor via Shillong Bypass (Alternate)' };
  const fastestEval = evaluateRouteSet([fastestFirstHigh, fastestAltLow], {
    preferredRecommendedId: fastestFirstHigh.id,
    routeMode: 'fastest',
  });
  assert.equal(fastestEval.byId[fastestFirstHigh.id].isRecommended, false);
  assert.equal(fastestEval.byId[fastestFirstHigh.id].roleLabel, 'Fastest Option (High Risk)');
  assert.equal(fastestEval.byId[fastestAltLow.id].isRecommended, true);
  assert.equal(fastestEval.byId[fastestAltLow.id].roleLabel, 'Lower-Risk Option');
});
