import type { HexColor } from '@/types';

/** Shared visual tokens used throughout Sabbah. */
export const Colors = {
  primary: '#A9481C',
  primaryDark: '#7A3414',
  primaryLight: '#F9E0CB',
  secondary: '#D9874D',
  white: '#FFFFFF',
  black: '#101712',
  dark: {
    background: '#1A100C',
    surface: '#271912',
    card: '#271912',
    text: '#FFFFFF',
    textSecondary: '#D5B7A2',
    border: '#4A3024',
    tabBar: '#211510',
  },
  light: {
    background: '#FDEFDF',
    surface: '#FFFFFF',
    text: '#371C0D',
    textSecondary: '#6B3D26',
    border: '#EAD3BF',
    tabBar: '#FFF9F0',
  },
  golden: {
    background: '#0B0A07',
    surface: '#1A160C',
    card: '#1A160C',
    cardElevated: '#262012',
    text: '#FFF7DF',
    textSecondary: '#F5C451',
    border: '#D9874D',
    tabBar: '#120F08',
  },
  accent: {
    purple: { start: '#7656A8', end: '#5F438F' },
    blue: { start: '#3777A8', end: '#285D87' },
    green: { start: '#B4561F', end: '#8A3D1A' },
    gold: { start: '#D9874D', end: '#A87E2F' },
    teal: { start: '#C4603A', end: '#96455E' },
    rose: { start: '#B85D78', end: '#96455E' },
  },
  success: '#B4561F',
  error: '#C84F4F',
  warning: '#C8902D',
  info: '#3777A8',
} as const;

export const Layout = {
  spacing: { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32 },
  radius: { sm: 10, md: 16, lg: 22, pill: 999 },
  touchTarget: 44,
  contentMaxWidth: 680,
} as const;

export const DefaultDhikrColors = {
  'سبحان الله': '#B4561F',
  'الحمد لله': '#3777A8',
  'الله أكبر': '#7656A8',
  'لا إله إلا الله': '#C4603A',
  'أستغفر الله': '#B27B25',
  default: '#C4603A',
} as const satisfies Record<string, HexColor>;
