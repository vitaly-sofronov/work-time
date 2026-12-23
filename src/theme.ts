export const THEME_IDS = ['mint', 'sand', 'nordic', 'lavender', 'forest', 'ink'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const APPEARANCES = ['auto', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  text2: string;
  border: string;
  accent: string;
  accentSoft: string;
  amber: string;
  amberSoft: string;
  danger: string;
  dangerSoft: string;
  primary: string;
  primaryText: string;
  ctaBg: string;
  ctaText: string;
  shadow: string;
}

export interface ThemeDef {
  id: ThemeId;
  name: string;
  description: string;
  light: Palette;
  dark: Palette;
}

const LIGHT_SHADOW = '0 1px 2px rgba(16, 24, 40, 0.05), 0 8px 24px rgba(16, 24, 40, 0.06)';
const WARM_LIGHT_SHADOW = '0 1px 2px rgba(74, 52, 26, 0.05), 0 8px 24px rgba(74, 52, 26, 0.07)';
const DARK_SHADOW = '0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)';

export const THEME_LIST: ThemeDef[] = [
  {
    id: 'mint',
    name: 'Графит и мята',
    description: 'Современный деловой минимализм: графит, белый и мята',
    light: {
      bg: '#F2F4F7',
      surface: '#FFFFFF',
      surface2: '#E9EDF2',
      text: '#14191F',
      text2: '#5F6B78',
      border: '#DDE3EA',
      accent: '#047857',
      accentSoft: '#D7F3E8',
      amber: '#B45309',
      amberSoft: '#FEF0D6',
      danger: '#DC2626',
      dangerSoft: '#FEE2E2',
      primary: '#1F2937',
      primaryText: '#FFFFFF',
      ctaBg: '#047857',
      ctaText: '#FFFFFF',
      shadow: LIGHT_SHADOW,
    },
    dark: {
      bg: '#0C1116',
      surface: '#141B22',
      surface2: '#1C2630',
      text: '#E8EEF4',
      text2: '#8FA0B0',
      border: '#25323E',
      accent: '#34D399',
      accentSoft: 'rgba(52, 211, 153, 0.15)',
      amber: '#FBBF24',
      amberSoft: 'rgba(251, 191, 36, 0.14)',
      danger: '#F87171',
      dangerSoft: 'rgba(248, 113, 113, 0.14)',
      primary: '#E8EEF4',
      primaryText: '#0C1116',
      ctaBg: '#34D399',
      ctaText: '#06251A',
      shadow: DARK_SHADOW,
    },
  },
  {
    id: 'sand',
    name: 'Песок и терракота',
    description: 'Тёплый и уютный: крем, терракота и эспрессо',
    light: {
      bg: '#F6F1EA',
      surface: '#FFFDF9',
      surface2: '#EEE6DA',
      text: '#2B241D',
      text2: '#7A6B5C',
      border: '#E4D8CB',
      accent: '#C2410C',
      accentSoft: '#FBE4D5',
      amber: '#A16207',
      amberSoft: '#F6E7C4',
      danger: '#B91C1C',
      dangerSoft: '#FBE0DA',
      primary: '#2B241D',
      primaryText: '#FFF9F2',
      ctaBg: '#C2410C',
      ctaText: '#FFFFFF',
      shadow: WARM_LIGHT_SHADOW,
    },
    dark: {
      bg: '#171310',
      surface: '#211B16',
      surface2: '#2B231C',
      text: '#F3EBE2',
      text2: '#B3A292',
      border: '#3A2F26',
      accent: '#F08A52',
      accentSoft: 'rgba(240, 138, 82, 0.16)',
      amber: '#E2B45C',
      amberSoft: 'rgba(226, 180, 92, 0.14)',
      danger: '#F58A7A',
      dangerSoft: 'rgba(245, 138, 122, 0.14)',
      primary: '#F3EBE2',
      primaryText: '#171310',
      ctaBg: '#F08A52',
      ctaText: '#2A1408',
      shadow: DARK_SHADOW,
    },
  },
  {
    id: 'nordic',
    name: 'Северный синий',
    description: 'Спокойный скандинавский: фьордовый синий и янтарь',
    light: {
      bg: '#EEF2F6',
      surface: '#FFFFFF',
      surface2: '#E3EAF1',
      text: '#172430',
      text2: '#5E7184',
      border: '#D8E1EA',
      accent: '#2563C9',
      accentSoft: '#DCE9FB',
      amber: '#B45309',
      amberSoft: '#FCEFD9',
      danger: '#D92D20',
      dangerSoft: '#FEE3DF',
      primary: '#16283D',
      primaryText: '#FFFFFF',
      ctaBg: '#2563C9',
      ctaText: '#FFFFFF',
      shadow: LIGHT_SHADOW,
    },
    dark: {
      bg: '#0C141D',
      surface: '#131E2A',
      surface2: '#1B2938',
      text: '#E7EEF6',
      text2: '#8DA1B5',
      border: '#243548',
      accent: '#6BA6FF',
      accentSoft: 'rgba(107, 166, 255, 0.16)',
      amber: '#F2B049',
      amberSoft: 'rgba(242, 176, 73, 0.14)',
      danger: '#F98A82',
      dangerSoft: 'rgba(249, 138, 130, 0.14)',
      primary: '#E7EEF6',
      primaryText: '#0C141D',
      ctaBg: '#6BA6FF',
      ctaText: '#071A33',
      shadow: DARK_SHADOW,
    },
  },
  {
    id: 'lavender',
    name: 'Лаванда и индиго',
    description: 'Креативный и мягкий: лаванда, индиго и коралл',
    light: {
      bg: '#F5F3FB',
      surface: '#FFFFFF',
      surface2: '#EAE6F5',
      text: '#211A36',
      text2: '#6F658A',
      border: '#E0DAF0',
      accent: '#6D4FD8',
      accentSoft: '#E7E0FC',
      amber: '#D9604B',
      amberSoft: '#FCE4DE',
      danger: '#C9354A',
      dangerSoft: '#FDE2E4',
      primary: '#2C2350',
      primaryText: '#FFFFFF',
      ctaBg: '#6D4FD8',
      ctaText: '#FFFFFF',
      shadow: LIGHT_SHADOW,
    },
    dark: {
      bg: '#100D19',
      surface: '#1A1527',
      surface2: '#241D36',
      text: '#EFEAFA',
      text2: '#A29AB8',
      border: '#332A4A',
      accent: '#9D86FF',
      accentSoft: 'rgba(157, 134, 255, 0.17)',
      amber: '#FF9278',
      amberSoft: 'rgba(255, 146, 120, 0.15)',
      danger: '#FB8791',
      dangerSoft: 'rgba(251, 135, 145, 0.15)',
      primary: '#EFEAFA',
      primaryText: '#100D19',
      ctaBg: '#9D86FF',
      ctaText: '#1A0F3D',
      shadow: DARK_SHADOW,
    },
  },
  {
    id: 'forest',
    name: 'Лес и латунь',
    description: 'Премиальный и сдержанный: хвоя, бумага и латунь',
    light: {
      bg: '#F1F1E9',
      surface: '#FCFCF7',
      surface2: '#E7E8DC',
      text: '#1C241F',
      text2: '#66736A',
      border: '#D9DBCA',
      accent: '#1F6F54',
      accentSoft: '#D9EBE2',
      amber: '#A67C1B',
      amberSoft: '#F4E9C8',
      danger: '#B3402F',
      dangerSoft: '#F7DFD8',
      primary: '#16221C',
      primaryText: '#F8F9F2',
      ctaBg: '#1F6F54',
      ctaText: '#FFFFFF',
      shadow: WARM_LIGHT_SHADOW,
    },
    dark: {
      bg: '#0E1512',
      surface: '#161F1A',
      surface2: '#1F2B24',
      text: '#E9EFE8',
      text2: '#93A398',
      border: '#2A3A31',
      accent: '#57B78F',
      accentSoft: 'rgba(87, 183, 143, 0.16)',
      amber: '#D3AA4E',
      amberSoft: 'rgba(211, 170, 78, 0.14)',
      danger: '#E88A72',
      dangerSoft: 'rgba(232, 138, 114, 0.14)',
      primary: '#E9EFE8',
      primaryText: '#0E1512',
      ctaBg: '#57B78F',
      ctaText: '#08251A',
      shadow: DARK_SHADOW,
    },
  },
  {
    id: 'ink',
    name: 'Монохром',
    description: 'Строгий монохром: чёрное на белом, цвет только в статусах',
    light: {
      bg: '#F5F5F4',
      surface: '#FFFFFF',
      surface2: '#ECECEA',
      text: '#111111',
      text2: '#6B6B6B',
      border: '#E0E0DE',
      accent: '#0F766E',
      accentSoft: '#DCEDEB',
      amber: '#A16207',
      amberSoft: '#F3E8CF',
      danger: '#C62828',
      dangerSoft: '#FBE3E3',
      primary: '#111111',
      primaryText: '#FFFFFF',
      ctaBg: '#111111',
      ctaText: '#FFFFFF',
      shadow: LIGHT_SHADOW,
    },
    dark: {
      bg: '#0B0B0B',
      surface: '#141414',
      surface2: '#1D1D1D',
      text: '#F2F2F2',
      text2: '#9A9A9A',
      border: '#262626',
      accent: '#2DD4BF',
      accentSoft: 'rgba(45, 212, 191, 0.14)',
      amber: '#D6A84C',
      amberSoft: 'rgba(214, 168, 76, 0.14)',
      danger: '#F87171',
      dangerSoft: 'rgba(248, 113, 113, 0.14)',
      primary: '#F2F2F2',
      primaryText: '#0B0B0B',
      ctaBg: '#F2F2F2',
      ctaText: '#0B0B0B',
      shadow: DARK_SHADOW,
    },
  },
];

export const THEMES: Record<ThemeId, ThemeDef> = Object.fromEntries(
  THEME_LIST.map((t) => [t.id, t]),
) as Record<ThemeId, ThemeDef>;

const CSS_VARS: ReadonlyArray<[keyof Palette, string]> = [
  ['bg', '--bg'],
  ['surface', '--surface'],
  ['surface2', '--surface-2'],
  ['text', '--text'],
  ['text2', '--text-2'],
  ['border', '--border'],
  ['accent', '--accent'],
  ['accentSoft', '--accent-soft'],
  ['amber', '--amber'],
  ['amberSoft', '--amber-soft'],
  ['danger', '--danger'],
  ['dangerSoft', '--danger-soft'],
  ['primary', '--primary'],
  ['primaryText', '--primary-text'],
  ['ctaBg', '--cta-bg'],
  ['ctaText', '--cta-text'],
  ['shadow', '--shadow'],
];

export function resolveMode(appearance: Appearance, prefersDark: boolean): 'light' | 'dark' {
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return prefersDark ? 'dark' : 'light';
}

export function getPalette(theme: ThemeId, mode: 'light' | 'dark'): Palette {
  const def = THEMES[theme] ?? THEMES.mint;
  return mode === 'dark' ? def.dark : def.light;
}

export function applyTheme(theme: ThemeId, appearance: Appearance): void {
  const prefersDark =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const mode = resolveMode(appearance, prefersDark);
  const palette = getPalette(theme, mode);
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.mode = mode;
  root.style.colorScheme = mode;
  for (const [key, cssVar] of CSS_VARS) {
    root.style.setProperty(cssVar, palette[key]);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', palette.bg);
}
