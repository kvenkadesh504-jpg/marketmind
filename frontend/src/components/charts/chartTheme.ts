export const CHART_THEME = {
  colors: {
    primary: '#B65338', // Burnt Terracotta
    secondary: '#D98B68', // Soft Apricot
    tertiary: 'var(--mm-text-primary)', // Adapts cleanly in light & dark themes
    accent: '#77716A', // Stone Grey
    neutral: 'var(--mm-text-secondary)',
    grid: 'var(--mm-chart-grid)',
    axisText: 'var(--mm-chart-axis)',
    tooltipBg: 'var(--mm-tooltip-bg)',
    tooltipBorder: 'var(--mm-border-subtle)',
    tooltipText: 'var(--mm-tooltip-fg)',
  },
  fontSize: 12,
  fontFamily: 'var(--mm-font-mono)',
} as const;
