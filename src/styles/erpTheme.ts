export const ERP_THEME = {
  colors: {
    sidebar: '#40233F',
    brand: '#70416F',
    secondaryPlum: '#805A80',
    accent: '#A78BAF',
    background: '#F5F1F7',
    selectedBg: '#F0E8F2',
    lightLilac: '#E8DDEC',
    surface: '#FFFFFF',
    textPrimary: '#302936',
    textSecondary: '#77717D',
    border: '#E8DFEA',
  },
  status: {
    completed: { text: '#16A36A', bg: '#E8F7EF' },
    pending: { text: '#E5A329', bg: '#FFF5DD' },
    inProgress: { text: '#4389C8', bg: '#EAF2FC' },
    delayed: { text: '#EA7835', bg: '#FFF0E6' },
    failed: { text: '#D94B4B', bg: '#FDECEC' },
    info: { text: '#299C9C', bg: '#E6F6F5' },
  },
  fonts: {
    sans: "'DM Sans', system-ui, -apple-system, sans-serif",
    serif: "'DM Serif Display', Georgia, serif",
  },
} as const;
