/**
 * Single source of truth for company branding.
 * Edit this file to rebrand the app — no other file should hardcode
 * the company name, logo, or colors.
 */
export const branding = {
  companyName: 'Your Company',
  productName: 'Complaint Management',
  supportEmail: 'support@example.com',
  logoUrl: '/logo.svg',
  colors: {
    primary: '#1d4ed8', // blue-700
    primaryHover: '#1e40af', // blue-800
    accent: '#0f172a', // slate-900
  },
  legal: {
    privacyNoticeUrl: '',
    consentText:
      'By submitting this form you confirm the information provided is accurate to the best of your knowledge. Your details will be used solely to investigate and resolve this complaint.',
  },
} as const

export type Branding = typeof branding
