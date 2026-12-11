export const COLORS = {
  // Brand (NutriChef Orange)
  primary: '#f97316',
  primaryDark: '#ea580c',
  primaryDeep: '#c2410c',
  primarySoft: '#fff7ed',
  primaryTint: '#ffedd5',
  primaryBorder: '#fed7aa',
  primaryBorderStrong: '#fdba74',
  brandAccent: '#ff5a00',

  // Admin & Info Accent (Indigo / Sky / Blue)
  admin: '#6366f1',
  adminDark: '#4f46e5',
  adminSoft: '#eef2ff',
  adminTint: '#f5f7ff',
  adminBorder: '#c7d2fe',
  info: '#0ea5e9',
  infoDark: '#0369a1',
  infoSoft: '#f0f9ff',
  infoBorder: '#bae6fd',
  infoBorderSoft: '#bfdbfe',
  blue: '#2f6df6',
  blueText: '#2563eb',
  blueDark: '#1d4ed8',
  blueDarker: '#1e40af',
  blueSoft: '#eff6ff',

  // Neutrals & Surfaces
  white: '#ffffff',
  black: '#000000',
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceAlt: '#f9fafb',
  surfaceMuted: '#f1f5f9',
  surfaceSubtle: '#f3f4f6',

  // Borders & Dividers
  border: '#e2e8f0',
  borderSoft: '#dbe1ea',
  borderStrong: '#cbd5e1',
  borderSubtle: '#f1f5f9',
  divider: '#e5e7eb',

  // Typography
  text: '#0f172a',
  textHeading: '#1e293b',
  textBody: '#334155',
  textSecondary: '#475569',
  textMuted: '#64748b',
  textSubtle: '#6b7280',
  textPlaceholder: '#94a3b8',
  textDisabled: '#cbd5e1',

  // Semantic Status
  success: '#10b981',
  successDark: '#059669',
  successStrong: '#16a34a',
  successDeep: '#15803d',
  successTextDeep: '#14532d',
  successSoft: '#ecfdf5',
  successTint: '#f0fdf4',
  successBorder: '#d1fae5',
  successBorderLight: '#86efac',
  successBorderStrong: '#bbf7d0',

  warning: '#f59e0b',
  warningBright: '#fbbf24',
  warningAmber: '#d97706',
  warningDark: '#b45309',
  warningDeep: '#92400e',
  warningSoft: '#fffbeb',
  warningTint: '#fef3c7',
  warningBorder: '#fde68a',
  warningBorderStrong: '#fcd34d',

  danger: '#ef4444',
  dangerDark: '#dc2626',
  dangerDeep: '#b91c1c',
  dangerTextDeep: '#7f1d1d',
  dangerRose: '#f43f5e',
  pink: '#ec4899',
  dangerBright: '#ff2d2d',
  dangerSoft: '#fef2f2',
  dangerTint: '#fff1f2',
  dangerBorder: '#fecaca',

  // Misc / Third-party / Overlays
  google: '#ea4335',
  emerald: '#18a957',
  backdrop: 'rgba(15, 23, 42, 0.5)',
  backdropLight: 'rgba(17, 24, 39, 0.25)',
  overlayDark: 'rgba(15, 23, 42, 0.72)',
  overlaySoft: 'rgba(255, 255, 255, 0.92)',
};

export const STATUS_TOKENS = {
  SUCCESS: { label: 'Thành công', color: COLORS.success, bg: COLORS.successSoft, border: COLORS.successBorder },
  APPROVED: { label: 'Đã duyệt', color: COLORS.successStrong, bg: COLORS.successSoft, border: COLORS.successBorder },
  PENDING: { label: 'Chờ duyệt', color: COLORS.warningDark, bg: COLORS.warningSoft, border: COLORS.warningBorder },
  FAILED: { label: 'Thất bại', color: COLORS.danger, bg: COLORS.dangerSoft, border: COLORS.dangerBorder },
  REJECTED: { label: 'Từ chối', color: COLORS.danger, bg: COLORS.dangerSoft, border: COLORS.dangerBorder },
  CANCELLED: { label: 'Đã hủy', color: COLORS.textSubtle, bg: COLORS.surfaceSubtle, border: COLORS.border },
};

export const withAlpha = (hexColor, alphaHex = '15') => `${hexColor}${alphaHex}`;
