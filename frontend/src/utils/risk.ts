export type RiskLevel = 'Low' | 'High' | 'Blocked';

export interface RiskMeta {
  level: RiskLevel;
  color: string;
  badgeBg: string;
  badgeBorder: string;
  textColor: string;
  iconSymbol: '✓' | '!' | '✕';
  label: string;
  lineStyle: {
    strokeWidth: number;
    dashArray?: string;
  };
}

export const RISK_CONFIG: Record<RiskLevel, RiskMeta> = {
  Low: {
    level: 'Low',
    color: '#2BB673',
    badgeBg: 'rgba(43, 182, 115, 0.15)',
    badgeBorder: 'rgba(43, 182, 115, 0.4)',
    textColor: '#2BB673',
    iconSymbol: '✓',
    label: 'Low Risk',
    lineStyle: {
      strokeWidth: 3,
    },
  },
  High: {
    level: 'High',
    color: '#FFC53D',
    badgeBg: 'rgba(255, 197, 61, 0.15)',
    badgeBorder: 'rgba(255, 197, 61, 0.4)',
    textColor: '#FFC53D',
    iconSymbol: '!',
    label: 'High Risk',
    lineStyle: {
      strokeWidth: 5,
    },
  },
  Blocked: {
    level: 'Blocked',
    color: '#E5383B',
    badgeBg: 'rgba(229, 56, 59, 0.2)',
    badgeBorder: 'rgba(229, 56, 59, 0.6)',
    textColor: '#E5383B',
    iconSymbol: '✕',
    label: 'Blocked',
    lineStyle: {
      strokeWidth: 6,
      dashArray: '8, 6',
    },
  },
};

export function getRiskMeta(risk: RiskLevel | string): RiskMeta {
  if (risk === 'High') return RISK_CONFIG.High;
  if (risk === 'Blocked') return RISK_CONFIG.Blocked;
  return RISK_CONFIG.Low;
}
