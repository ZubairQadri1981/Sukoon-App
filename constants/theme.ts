/**
 * Sukoon Design System
 * Premium Islamic Spiritual Wellness App
 *
 * Logo-true palette: forest green, cream, terracotta and sage.
 * Light is warm paper; dark is a forest-tinted green-black (no blue, no
 * neutral grey). Spec and measured contrast: docs/design/brand-theme-pass.md.
 *
 * Every colour that gets an alpha suffix in code (`${theme.primary}14`,
 * `theme.primaryMuted + '18'`) MUST stay a 6-digit #RRGGBB hex (guarded by
 * __tests__/themeContrast.test.ts).
 */

/** The four logo colours, sampled from assets/brand/sukoon-logo.png. */
export const BRAND = {
  forest: '#1F3621',
  cream: '#EFD7B3',
  terracotta: '#B87848',
  sage: '#909870',
} as const;

export const lightTheme = {
  mode: 'light' as const,
  // Core - brand forest
  primary: '#1F3621',
  primaryLight: '#335A38',
  primaryMuted: '#46704A',
  secondary: '#335A38',
  accent: '#3F6B43',
  // Warm accents: terracotta ink on theme surfaces, cream on forest heroes
  accentWarm: '#94562B',
  onHeroWarm: '#EFD7B3',
  // Surfaces
  background: '#F6F2EA',
  backgroundAlt: '#EFE8DA',
  surface: '#FBF8F2',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EFE8DA',
  surfaceWarm: '#F8F3E8',
  // Text
  text: '#1C2A1E',
  textSecondary: '#4F5B4C',
  textTertiary: '#606B59',
  textOnPrimary: '#FFFFFF',
  textOnDark: '#FFFFFF',
  textOnDarkMuted: 'rgba(255,255,255,0.78)',
  // Borders
  border: 'rgba(31,54,33,0.10)',
  borderLight: '#EFE8DA',
  // Status
  success: '#2E7D4F',
  error: '#DC3545',
  warning: '#B45309',
  info: '#0284C7',
  // Shadows
  shadowColor: 'rgba(31,54,33,0.10)',
  // Tab bar
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E6DFCF',
  tabBarActive: '#1F3621',
  tabBarInactive: '#606B59',
  tabBarPill: 'rgba(31,54,33,0.08)',
  // Quran
  arabicText: '#1F3621',
  ayahHighlight: 'rgba(184,120,72,0.10)',
  verseCard: '#FFFFFF',
  // Emotion colors
  emotionPeaceful: '#588B76',
  emotionGrateful: '#C17852',
  emotionAnxious: '#C4943C',
  emotionSad: '#5B8FA8',
  emotionHopeful: '#D4A43E',
  emotionLost: '#8B6AAE',
  // Quick action gradients (forest → mid green)
  actionGradient1: ['#1F3621', '#3F6B43'] as const,
  actionGradient2: ['#1F3621', '#3F6B43'] as const,
  actionGradient3: ['#1F3621', '#3F6B43'] as const,
  actionGradient4: ['#1F3621', '#3F6B43'] as const,
  // Gradients
  headerGradient: ['#1F3621', '#26422A', '#335A38'] as const,
  cardGradient: ['#FFFFFF', '#FBF8F2'] as const,
  accentGradient: ['#1F3621', '#3F6B43'] as const,
};

export const darkTheme = {
  mode: 'dark' as const,
  // Core - light tonal sage on forest-tinted green-black
  primary: '#8DB58A',
  primaryLight: '#A6C9A3',
  primaryMuted: '#80AA7D',
  secondary: '#80AA7D',
  accent: '#8DB58A',
  // Warm accents: terracotta ink on theme surfaces, cream on forest heroes
  accentWarm: '#D9955F',
  onHeroWarm: '#EFD7B3',
  // Surfaces - forest-tinted green-black (no blue, no neutral grey)
  background: '#0C140E',
  backgroundAlt: '#101A13',
  surface: '#131E16',
  surfaceElevated: '#1E2D22',
  surfaceMuted: '#28392C',
  surfaceWarm: '#1E2D22',
  // Text
  text: '#F2E8D5',
  textSecondary: '#C4BBA5',
  textTertiary: '#9AA392',
  textOnPrimary: '#0C140E',
  textOnDark: '#F2E8D5',
  textOnDarkMuted: 'rgba(242,232,213,0.72)',
  // Borders
  border: 'rgba(239,215,179,0.12)',
  borderLight: '#28392C',
  // Status
  success: '#6BCB8B',
  error: '#F87171',
  warning: '#FBBF24',
  info: '#38BDF8',
  // Shadows
  shadowColor: 'rgba(0,0,0,0.5)',
  // Tab bar
  tabBarBg: '#1C2B20',
  tabBarBorder: '#2A3B2E',
  tabBarActive: '#EFD7B3',
  tabBarInactive: '#9AA392',
  tabBarPill: 'rgba(239,215,179,0.12)',
  // Quran
  arabicText: '#F2E8D5',
  ayahHighlight: 'rgba(239,215,179,0.10)',
  verseCard: '#1E2D22',
  // Emotion colors (slightly brighter for dark mode)
  emotionPeaceful: '#6EAE8E',
  emotionGrateful: '#D19470',
  emotionAnxious: '#D4A854',
  emotionSad: '#7BA8C0',
  emotionHopeful: '#E4B856',
  emotionLost: '#A888C6',
  // Quick action gradients (forest in both modes)
  actionGradient1: ['#1F3621', '#3F6B43'] as const,
  actionGradient2: ['#1F3621', '#3F6B43'] as const,
  actionGradient3: ['#1F3621', '#3F6B43'] as const,
  actionGradient4: ['#1F3621', '#3F6B43'] as const,
  // Gradients (forest-tinted)
  headerGradient: ['#1F3621', '#26422A', '#2E4F33'] as const,
  cardGradient: ['#1E2D22', '#1A281E'] as const,
  accentGradient: ['#1F3621', '#3F6B43'] as const,
};

export type AppTheme = typeof lightTheme | typeof darkTheme;

// Typography
export const TYPOGRAPHY = {
  // Display
  displayLarge: { fontSize: 36, fontWeight: '800' as const, lineHeight: 44, letterSpacing: -0.5 },
  displayMedium: { fontSize: 28, fontWeight: '700' as const, lineHeight: 36, letterSpacing: -0.3 },
  displaySmall: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32, letterSpacing: -0.2 },
  // Headings
  headlineLarge: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  headlineMedium: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  headlineSmall: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
  // Body
  bodyLarge: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  bodyMedium: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodySmall: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  // Labels
  labelLarge: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20, letterSpacing: 0.5 },
  labelMedium: { fontSize: 12, fontWeight: '600' as const, lineHeight: 16, letterSpacing: 0.5 },
  labelSmall: { fontSize: 10, fontWeight: '600' as const, lineHeight: 14, letterSpacing: 0.5 },
  // Arabic
  arabicLarge: { fontSize: 32, lineHeight: 56 },
  arabicMedium: { fontSize: 24, lineHeight: 42 },
  arabicSmall: { fontSize: 20, lineHeight: 36 },
};

// Spacing
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
};

// Border Radius
export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  full: 9999,
};

// Shadow presets
export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  }),
};

// Emotion mapping — covers all 50 emotions from the ML API
export const EMOTION_MAP: Record<string, { icon: string; color: string; label: string }> = {
  // ── Core emotions ──
  peace: { icon: 'leaf-outline', color: '#52B788', label: 'Peace' },
  hope: { icon: 'sunny-outline', color: '#FFB703', label: 'Hope' },
  gratitude: { icon: 'heart-outline', color: '#E76F51', label: 'Gratitude' },
  fear: { icon: 'cloud-outline', color: '#457B9D', label: 'Fear' },
  sadness: { icon: 'rainy-outline', color: '#457B9D', label: 'Sadness' },
  anxiety: { icon: 'thunderstorm-outline', color: '#D97706', label: 'Anxiety' },
  joy: { icon: 'happy-outline', color: '#52B788', label: 'Joy' },
  love: { icon: 'heart', color: '#E91E63', label: 'Love' },
  anger: { icon: 'flame-outline', color: '#DC2626', label: 'Anger' },
  trust: { icon: 'shield-checkmark-outline', color: '#3F51B5', label: 'Trust' },

  // ── Spiritual emotions ──
  guidance: { icon: 'compass-outline', color: '#6F42C1', label: 'Guidance' },
  patience: { icon: 'hourglass-outline', color: '#2D6A4F', label: 'Patience' },
  repentance: { icon: 'refresh-outline', color: '#6C757D', label: 'Repentance' },
  faith: { icon: 'star-outline', color: '#D4AF37', label: 'Faith' },
  mercy: { icon: 'hand-left-outline', color: '#40916C', label: 'Mercy' },
  reflection: { icon: 'eye-outline', color: '#9D4EDD', label: 'Reflection' },
  forgiveness: { icon: 'hand-right-outline', color: '#40916C', label: 'Forgiveness' },
  wisdom: { icon: 'bulb-outline', color: '#9D4EDD', label: 'Wisdom' },
  strength: { icon: 'fitness-outline', color: '#E76F51', label: 'Strength' },
  comfort: { icon: 'home-outline', color: '#52B788', label: 'Comfort' },
  perseverance: { icon: 'trending-up-outline', color: '#E76F51', label: 'Perseverance' },

  // ── Extended emotions from ML API ──
  grief: { icon: 'water-outline', color: '#4A6FA5', label: 'Grief' },
  loneliness: { icon: 'person-outline', color: '#708090', label: 'Loneliness' },
  despair: { icon: 'cloudy-night-outline', color: '#4A5568', label: 'Despair' },
  hopelessness: { icon: 'moon-outline', color: '#4A5568', label: 'Hopelessness' },
  confusion: { icon: 'help-circle-outline', color: '#8B5CF6', label: 'Confusion' },
  guilt: { icon: 'alert-circle-outline', color: '#B45309', label: 'Guilt' },
  shame: { icon: 'eye-off-outline', color: '#9B2335', label: 'Shame' },
  jealousy: { icon: 'flash-outline', color: '#059669', label: 'Jealousy' },
  envy: { icon: 'swap-horizontal-outline', color: '#047857', label: 'Envy' },
  pride: { icon: 'ribbon-outline', color: '#D97706', label: 'Pride' },
  humility: { icon: 'trending-down-outline', color: '#2D6A4F', label: 'Humility' },
  contentment: { icon: 'checkmark-circle-outline', color: '#52B788', label: 'Contentment' },
  serenity: { icon: 'water-outline', color: '#38BDF8', label: 'Serenity' },
  awe: { icon: 'sparkles-outline', color: '#8B5CF6', label: 'Awe' },
  wonder: { icon: 'telescope-outline', color: '#A855F7', label: 'Wonder' },
  excitement: { icon: 'rocket-outline', color: '#F59E0B', label: 'Excitement' },
  happiness: { icon: 'happy-outline', color: '#34D399', label: 'Happiness' },
  sorrow: { icon: 'sad-outline', color: '#6B7280', label: 'Sorrow' },
  regret: { icon: 'arrow-undo-outline', color: '#9CA3AF', label: 'Regret' },
  frustration: { icon: 'ban-outline', color: '#EF4444', label: 'Frustration' },
  disappointment: { icon: 'thumbs-down-outline', color: '#9CA3AF', label: 'Disappointment' },
  worry: { icon: 'warning-outline', color: '#D97706', label: 'Worry' },
  stress: { icon: 'pulse-outline', color: '#EF4444', label: 'Stress' },
  overwhelm: { icon: 'layers-outline', color: '#7C3AED', label: 'Overwhelm' },
  nervousness: { icon: 'walk-outline', color: '#F59E0B', label: 'Nervousness' },
  courage: { icon: 'shield-outline', color: '#2563EB', label: 'Courage' },
  determination: { icon: 'trophy-outline', color: '#D97706', label: 'Determination' },
  compassion: { icon: 'people-outline', color: '#EC4899', label: 'Compassion' },
  empathy: { icon: 'heart-half-outline', color: '#F472B6', label: 'Empathy' },
  devotion: { icon: 'flame-outline', color: '#D4AF37', label: 'Devotion' },
  submission: { icon: 'chevron-down-outline', color: '#2D6A4F', label: 'Submission' },
  reliance: { icon: 'link-outline', color: '#3B82F6', label: 'Reliance' },
  thankfulness: { icon: 'gift-outline', color: '#F97316', label: 'Thankfulness' },
  yearning: { icon: 'search-outline', color: '#8B5CF6', label: 'Yearning' },
  nostalgia: { icon: 'time-outline', color: '#A78BFA', label: 'Nostalgia' },
  acceptance: { icon: 'checkmark-done-outline', color: '#10B981', label: 'Acceptance' },
  vulnerability: { icon: 'umbrella-outline', color: '#F472B6', label: 'Vulnerability' },
  inspiration: { icon: 'color-wand-outline', color: '#FBBF24', label: 'Inspiration' },
};

/**
 * Height of the bottom tab bar content (excluding the safe-area inset).
 * Shared by app/(tabs)/_layout.tsx and the global MiniPlayer so the player can
 * never drift out of sync with the bar it floats above.
 */
export const TAB_BAR_HEIGHT = 60;

/** Minimum touch-target size (px) — platform accessibility guidance. */
export const MIN_TOUCH = 44;
