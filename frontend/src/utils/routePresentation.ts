import { BackendRiskLevel, RouteDetails, RouteMode } from '../api/types';

export function getRouteRiskColor(riskLevel: BackendRiskLevel, isLight: boolean): string {
  switch (riskLevel) {
    case 'low':
      return isLight ? '#16A34A' : '#2BB673';
    case 'moderate':
      return isLight ? '#D97706' : '#F59E0B';
    case 'high':
      return isLight ? '#DC2626' : '#EF4444';
    case 'blocked':
      return isLight ? '#B91C1C' : '#E5383B';
  }
}

export interface RoutePresentation {
  displayName: string;
  isRecommended: boolean;
  roleLabel: string;
  canSelect: boolean;
  warningMessage: string | null;
  isVehicleCurrentRoute: boolean;
}

export interface RouteSetEvaluation {
  byId: Record<string, RoutePresentation>;
  hasLowerRiskOption: boolean;
  selectableCount: number;
  hasRecommendedRoute: boolean;
  recommendedRouteId: string | null;
  primaryMapRouteId: string | null;
  summaryWarning: string | null;
}

/**
 * Strip backend rank tags like "(Recommended: Safest)" or "(Alternate)" so the
 * frontend never displays misleading safety claims when a route is high risk or blocked.
 */
export function stripBackendRankSuffix(name: string): string {
  const cleaned = name
    .replace(/\s*\((?:Recommended(?::\s*[^)]+)?|Alternate)\)\s*$/i, '')
    .trim();
  return cleaned || name;
}

export function evaluateRouteSet(
  routes: RouteDetails[],
  options: {
    preferredRecommendedId?: string | null;
    assignedVehicleRouteId?: string | null;
    hasSelectedVehicle?: boolean;
    routeMode?: RouteMode;
  } = {}
): RouteSetEvaluation {
  const {
    preferredRecommendedId = null,
    assignedVehicleRouteId = null,
    hasSelectedVehicle = false,
    routeMode = 'compare',
  } = options;

  const byId: Record<string, RoutePresentation> = {};
  if (routes.length === 0) {
    return {
      byId,
      hasLowerRiskOption: false,
      selectableCount: 0,
      hasRecommendedRoute: false,
      recommendedRouteId: null,
      primaryMapRouteId: null,
      summaryWarning: null,
    };
  }

  const openRoutes = routes.filter((r) => r.risk_level !== 'blocked');
  const lowerRiskRoutes = openRoutes.filter(
    (r) => r.risk_level === 'low' || r.risk_level === 'moderate'
  );
  const hasLowerRiskOption = lowerRiskRoutes.length > 0;
  const selectableCount = openRoutes.length;

  const isVehicleRoute = (route: RouteDetails): boolean =>
    Boolean(assignedVehicleRouteId && route.id === assignedVehicleRouteId);

  // Case 1: Single returned route (no alternate in graph)
  if (routes.length === 1) {
    const route = routes[0];
    const displayName = stripBackendRankSuffix(route.name);
    const vehicleMatch = isVehicleRoute(route);
    let roleLabel = 'Single Verified Path';
    let warningMessage: string | null = null;

    if (route.risk_level === 'blocked') {
      roleLabel = 'Blocked Route';
      warningMessage = 'Blocked route — no verified alternative is available.';
    } else if (route.risk_level === 'high') {
      roleLabel = 'Single Verified Path';
      warningMessage = 'High-risk route — no verified safer alternative is available.';
    }

    byId[route.id] = {
      displayName,
      isRecommended: false,
      roleLabel,
      canSelect: false,
      warningMessage,
      isVehicleCurrentRoute: vehicleMatch,
    };

    return {
      byId,
      hasLowerRiskOption,
      selectableCount,
      hasRecommendedRoute: false,
      recommendedRouteId: null,
      primaryMapRouteId: route.id,
      summaryWarning: warningMessage,
    };
  }

  // Multi-route cases (routes.length >= 2)
  const backendPrimary =
    openRoutes.find((r) => r.id === preferredRecommendedId) ||
    openRoutes.find((r) => r.recommended) ||
    openRoutes[0] ||
    routes[0];

  // Case 2: Multiple routes, but ALL are high risk or blocked
  if (!hasLowerRiskOption) {
    const summaryWarning =
      openRoutes.length === 0
        ? 'All available routes are blocked — no open alternative is available.'
        : openRoutes.length === 1
          ? 'High-risk route — no verified safer alternative is available.'
          : 'No low- or moderate-risk option is available — all returned routes are high risk.';

    for (const route of routes) {
      const displayName = stripBackendRankSuffix(route.name);
      const vehicleMatch = isVehicleRoute(route);
      if (route.risk_level === 'blocked') {
        byId[route.id] = {
          displayName,
          isRecommended: false,
          roleLabel: 'Blocked Route',
          canSelect: false,
          warningMessage:
            openRoutes.length === 0
              ? 'Blocked route — no verified alternative is available.'
              : 'Blocked route — road closure reported; unavailable for selection.',
          isVehicleCurrentRoute: vehicleMatch,
        };
      } else {
        const canSelect = selectableCount >= 2;
        const isFirstRanked = route.id === backendPrimary.id;
        byId[route.id] = {
          displayName,
          isRecommended: false,
          roleLabel:
            openRoutes.length === 1
              ? 'Only Open Path'
              : isFirstRanked
                ? 'Top-Ranked Option (High Risk)'
                : 'Alternate (High Risk)',
          canSelect,
          warningMessage:
            openRoutes.length === 1
              ? 'High-risk route — no verified safer alternative is available.'
              : 'High-risk route — no low- or moderate-risk option is available.',
          isVehicleCurrentRoute: vehicleMatch,
        };
      }
    }

    return {
      byId,
      hasLowerRiskOption: false,
      selectableCount,
      hasRecommendedRoute: false,
      recommendedRouteId: null,
      primaryMapRouteId: backendPrimary?.id || routes[0].id,
      summaryWarning,
    };
  }

  // Case 3: Multiple routes and at least one low/moderate route exists
  const safestLowerRisk = [...lowerRiskRoutes].sort(
    (a, b) => a.aggregate_risk_score - b.aggregate_risk_score || a.eta_min - b.eta_min
  )[0];
  const hasStrictLowRisk = lowerRiskRoutes.some((r) => r.risk_level === 'low');

  // Decide which lower-risk route genuinely earns recommendation based on risk + selection.
  let chosenRecommended: RouteDetails;
  let summaryWarning: string | null = null;

  if (
    backendPrimary.risk_level === 'high' ||
    backendPrimary.risk_level === 'blocked'
  ) {
    // Never recommend a high/blocked route just because it ranked first on speed.
    chosenRecommended = safestLowerRisk;
    summaryWarning = 'Fastest-ranked route is high risk; a lower-risk option is available.';
  } else if (
    backendPrimary.risk_level === 'moderate' &&
    hasStrictLowRisk &&
    safestLowerRisk.risk_level === 'low' &&
    routeMode === 'fastest'
  ) {
    chosenRecommended = safestLowerRisk;
  } else {
    chosenRecommended = backendPrimary;
  }

  for (const route of routes) {
    const displayName = stripBackendRankSuffix(route.name);
    const vehicleMatch = isVehicleRoute(route);

    if (route.risk_level === 'blocked') {
      byId[route.id] = {
        displayName,
        isRecommended: false,
        roleLabel: 'Blocked Route',
        canSelect: false,
        warningMessage: 'Blocked route — road closure reported; unavailable for selection.',
        isVehicleCurrentRoute: vehicleMatch,
      };
      continue;
    }

    const canSelect = selectableCount >= 2;
    const isRec = route.id === chosenRecommended.id;

    if (isRec) {
      let roleLabel: string;
      if (openRoutes.length === 1) {
        roleLabel =
          hasSelectedVehicle && !vehicleMatch ? 'Recommended Alternative' : 'Recommended Open Route';
      } else if (backendPrimary.risk_level === 'high' || backendPrimary.id !== chosenRecommended.id) {
        roleLabel =
          hasSelectedVehicle && !vehicleMatch ? 'Lower-Risk Alternative' : 'Lower-Risk Option';
      } else {
        roleLabel =
          hasSelectedVehicle && !vehicleMatch ? 'Recommended Alternative' : 'Recommended Route';
      }

      byId[route.id] = {
        displayName,
        isRecommended: true,
        roleLabel,
        canSelect,
        warningMessage: null,
        isVehicleCurrentRoute: vehicleMatch,
      };
    } else {
      const roleLabel =
        route.risk_level === 'high'
          ? route.id === backendPrimary.id && routeMode === 'fastest'
            ? 'Fastest Option (High Risk)'
            : 'Alternate (High Risk)'
          : 'Alternate Route';

      byId[route.id] = {
        displayName,
        isRecommended: false,
        roleLabel,
        canSelect,
        warningMessage:
          route.risk_level === 'high' && route.id === backendPrimary.id
            ? 'Higher risk than an available lower-risk option.'
            : null,
        isVehicleCurrentRoute: vehicleMatch,
      };
    }
  }

  return {
    byId,
    hasLowerRiskOption: true,
    selectableCount,
    hasRecommendedRoute: true,
    recommendedRouteId: chosenRecommended.id,
    primaryMapRouteId: chosenRecommended.id,
    summaryWarning,
  };
}
