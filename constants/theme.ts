/**
 * Sukoon Design System
 * Premium Islamic Spiritual Wellness App
 *
 * Light mode is the live app's look (forest green hero, cream page, white
 * cards) and must stay exactly that. Dark mode is a true-black page with
 * charcoal cards, the same emerald hero and mint/gold accents (no blue). Cream, terracotta and
 * sage (BRAND, from the logo) are the warm accents. Spec and measured contrast: docs/design/brand-theme-pass.md.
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
  // Core - the live app's forest green (Play Store screenshots, 2026-12-27): a
  // light-mode screen must look exactly like them.
  primary: '#143D2B',
  primaryLight: '#2D6A4F',
  primaryMuted: '#2F7A55',
  secondary: '#2D6A4F',
  accent: '#3A7D5C',
  // Warm accent: the live app's gold (the streak tile and flame in the store screenshots).
  // Light mode keeps it exactly; dark mode uses the logo's terracotta and cream instead.
  accentWarm: '#D4AF37',
  onHeroWarm: '#D4AF37',
  // Surfaces - the cream page of the store screenshots (#FDFCF8 sampled), white cards,
  // #F5F2EB wells. Background and surface are one colour so no page is cool grey.
  background: '#FEFCF9',
  backgroundAlt: '#F5F1EB',
  surface: '#FEFCF9',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#F5F1EB',
  surfaceWarm: '#FAF6F0',
  // Text
  text: '#1A1A1A',
  textSecondary: '#6B6B6B',
  textTertiary: '#737373',
  textOnPrimary: '#FFFFFF',
  textOnDark: '#FFFFFF',
  textOnDarkMuted: 'rgba(255,255,255,0.78)',
  // Borders
  border: 'rgba(0,0,0,0.06)',
  borderLight: '#F0F2F5',
  // Status
  success: '#059669',
  error: '#DC3545',
  warning: '#D97706',
  info: '#0284C7',
  // Shadows
  shadowColor: 'rgba(20,61,43,0.10)',
  // Tab bar
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E5E7EB',
  tabBarActive: '#143D2B',
  tabBarInactive: '#737373',
  tabBarPill: 'rgba(20,61,43,0.08)',
  // Quran
  arabicText: '#143D2B',
  ayahHighlight: 'rgba(212,175,55,0.08)',
  verseCard: '#FFFFFF',
  // Emotion colors
  emotionPeaceful: '#588B76',
  emotionGrateful: '#C17852',
  emotionAnxious: '#C4943C',
  emotionSad: '#5B8FA8',
  emotionHopeful: '#D4A43E',
  emotionLost: '#8B6AAE',
  // Quick action gradients (dark green → medium green)
  actionGradient1: ['#143D2B', '#2D6A4F'] as const,
  actionGradient2: ['#143D2B', '#2D6A4F'] as const,
  actionGradient3: ['#143D2B', '#2D6A4F'] as const,
  actionGradient4: ['#143D2B', '#2D6A4F'] as const,
  // Gradients
  headerGradient: ['#143D2B', '#1B4332', '#2D6A4F'] as const,
  cardGradient: ['#FFFFFF', '#FAFBFC'] as const,
  accentGradient: ['#143D2B', '#2D6A4F'] as const,
};

export const darkTheme = {
  mode: 'dark' as const,
  // Core - mint on black. The page is true black; the brand lives in the emerald hero, the mint
  // accent and one soft gold (the green-tinted greys of the first drafts read muddy and odd).
  primary: '#6DBF98',
  primaryLight: '#8AD2B0',
  primaryMuted: '#5FB38C',
  secondary: '#5FB38C',
  accent: '#6DBF98',
  // Warm accent: one soft gold for emphasis; cream on the emerald hero
  accentWarm: '#E2C37A',
  onHeroWarm: '#EFD7B3',
  // Surfaces - black page, neutral charcoal cards stepped by lightness (no blue, no tint).
  // The tab screens paint `surface`, the rest paint `background`: both are the black.
  background: '#000000',
  backgroundAlt: '#0A0A0A',
  surface: '#000000',
  surfaceElevated: '#1C1F1D',
  surfaceMuted: '#272B28',
  surfaceWarm: '#1C1F1D',
  // Text
  text: '#F5F5F2',
  textSecondary: '#B5BBB7',
  textTertiary: '#8C938F',
  textOnPrimary: '#08130E',
  textOnDark: '#F5F5F2',
  textOnDarkMuted: 'rgba(245,245,242,0.78)',
  // Borders
  border: 'rgba(255,255,255,0.10)',
  borderLight: '#272B28',
  // Status
  success: '#6BCB8B',
  error: '#F87171',
  warning: '#FBBF24',
  info: '#38BDF8',
  // Shadows
  shadowColor: 'rgba(0,0,0,0.5)',
  // Tab bar
  tabBarBg: '#141715',
  tabBarBorder: '#262A27',
  tabBarActive: '#EFD7B3',
  tabBarInactive: '#8C938F',
  tabBarPill: 'rgba(239,215,179,0.12)',
  // Quran
  arabicText: '#F5F5F2',
  ayahHighlight: 'rgba(226,195,122,0.10)',
  verseCard: '#1C1F1D',
  // Emotion colors (slightly brighter for dark mode)
  emotionPeaceful: '#6EAE8E',
  emotionGrateful: '#D19470',
  emotionAnxious: '#D4A854',
  emotionSad: '#7BA8C0',
  emotionHopeful: '#E4B856',
  emotionLost: '#A888C6',
  // Quick action gradients: the brand green, one step brighter than light mode so a button or
  // tile reads against a charcoal card and still carries a light label (>= 4.5:1)
  actionGradient1: ['#1B6B4B', '#237A56'] as const,
  actionGradient2: ['#1B6B4B', '#237A56'] as const,
  actionGradient3: ['#1B6B4B', '#237A56'] as const,
  actionGradient4: ['#1B6B4B', '#237A56'] as const,
  // Gradients: the header is a deep emerald-black, so it belongs to the black page (a bright green
  // slab on black looked odd); the brighter green is kept for buttons and tiles
  headerGradient: ['#0D2017', '#112B1E', '#163826'] as const,
  cardGradient: ['#1C1F1D', '#171A18'] as const,
  accentGradient: ['#1B6B4B', '#237A56'] as const,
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
