/**
 * Centralized editorial design tokens (colors, typography, reader presets).
 * Mirrored as CSS custom properties in src/styles/global.css.
 */

export const THEME_CONFIG = {
  light: {
    bg: '#FAF9F6',
    surface: '#FFFFFF',
    surfaceSubtle: '#F4F2EC',
    text: '#20201E',
    textMuted: '#656560',
    border: '#E5E3DD',
    borderStrong: '#CFCCC4',
    accent: '#536B50',
    accentHover: '#41553E',
    accentSoft: '#EBF0EA',
  },
  dark: {
    bg: '#151515',
    surface: '#1C1C1C',
    surfaceSubtle: '#222220',
    text: '#E5E5E2',
    textMuted: '#A0A09A',
    border: '#303030',
    borderStrong: '#444440',
    accent: '#A8BC9A',
    accentHover: '#BDCEB1',
    accentSoft: '#222A20',
  },
  sepia: {
    bg: '#F4ECD8',
    surface: '#FAF4E6',
    surfaceSubtle: '#ECE2C8',
    text: '#2D261E',
    textMuted: '#6A5D4D',
    border: '#DDD1B5',
    borderStrong: '#C5B694',
    accent: '#5A4A35',
    accentHover: '#453827',
    accentSoft: '#E7DCC2',
  },
  fonts: {
    serif: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, Cambria, 'Times New Roman', serif",
    sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    humanist: "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, Georgia, serif",
  },
  readerDefaults: {
    theme: 'light' as 'light' | 'dark' | 'sepia',
    fontSize: 19, // px
    lineHeight: 1.78,
    fontFamily: 'serif' as 'serif' | 'humanist' | 'sans',
    width: 'comfortable' as 'narrow' | 'comfortable' | 'wide',
  },
} as const;
