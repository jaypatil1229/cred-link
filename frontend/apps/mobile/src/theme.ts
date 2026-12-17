/**
 * "The Trustline": the same design tokens as the CredLink web portal (frontend-v2).
 * Names match the web app's tailwind config on purpose (ink, paper, line, forest,
 * celadon, success / warning / danger / info) so web and mobile read the same.
 *
 * The web design is light only, so the app is light only.
 */
export const colors = {
  ink950: '#172D23',
  ink800: '#2A4034',
  ink600: '#586B5F',
  ink500: '#64766A',
  ink400: '#93A397',

  paper0: '#FCFDFC',
  paper50: '#F5F8F4',
  paper100: '#EBF1E9',
  paper200: '#DEE7DD',

  line200: '#DBE4DA',
  line300: '#C3D1C4',

  forest950: '#0B2019',
  forest900: '#102D24',
  forest800: '#163D30',
  forest700: '#21543F',
  forest600: '#2D6A4F',
  forest300: '#8FB79F',
  forest100: '#E4EEE6',
  forest50: '#F1F6F1',

  celadon100: '#EDF3EA',
  celadon200: '#DFEADE',
  celadon300: '#CBDBC9',

  success700: '#14603F',
  success100: '#CFE8D8',
  success50: '#EDF7F0',
  warning700: '#8A5A06',
  warning100: '#F4E2BA',
  warning50: '#FDF6E6',
  danger700: '#A52130',
  danger100: '#F3D2D6',
  danger50: '#FDEFF0',
  info700: '#2B5590',
  info100: '#D5E2F4',
  info50: '#EFF4FB',

  white: '#FFFFFF',
} as const;

/** Font family names registered in app/_layout.tsx (Onest for UI, Newsreader for the award title, Plex Mono for identifiers). */
export const fonts = {
  regular: 'Onest_400Regular',
  medium: 'Onest_500Medium',
  semibold: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
  award: 'Newsreader_500Medium',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
} as const;

/** Corner radii, by hierarchy: controls 8, work panels 12, surfaces 16, product stage 20. */
export const radius = { control: 8, panel: 12, surface: 16, stage: 20, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const shadow = {
  raised: {
    shadowColor: '#102D24',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  artifact: {
    shadowColor: '#102D24',
    shadowOpacity: 0.22,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
} as const;

export type ToneKey = 'neutral' | 'positive' | 'warning' | 'danger' | 'info' | 'brand';

export const toneStyles: Record<ToneKey, { bg: string; fg: string; border: string; dot: string }> = {
  neutral: { bg: colors.paper100, fg: colors.ink600, border: colors.line300, dot: colors.ink500 },
  positive: { bg: colors.success50, fg: colors.success700, border: 'rgba(20,96,63,0.2)', dot: colors.success700 },
  warning: { bg: colors.warning50, fg: colors.warning700, border: 'rgba(138,90,6,0.22)', dot: colors.warning700 },
  danger: { bg: colors.danger50, fg: colors.danger700, border: 'rgba(165,33,48,0.22)', dot: colors.danger700 },
  info: { bg: colors.info50, fg: colors.info700, border: 'rgba(43,85,144,0.2)', dot: colors.info700 },
  brand: { bg: colors.forest50, fg: colors.forest800, border: 'rgba(22,61,48,0.15)', dot: colors.forest700 },
};
