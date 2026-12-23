// ECharts 主题色统一从 CSS 变量读取，避免各页面散落硬编码颜色
const DARK_FALLBACK = {
  textPrimary: '#f1f5f9',
  textSecondary: '#bcc9db',
  textMuted: '#8ea0b4',
  axisText: '#a0aec0',
  axisLine: 'rgba(148,163,184,0.12)',
  splitLine: 'rgba(148,163,184,0.06)',
  tooltipBg: '#1a2940',
  tooltipBorder: 'rgba(148,163,184,0.15)',
  primary: '#60c7f3',
  primaryHover: '#38bdf8',
  success: '#22c55e',
  successBright: '#2aef84',
  warning: '#fbbf24',
  danger: '#f87171',
  barStops: ['#e8ecf1', '#c8d2de', '#909eaf', '#6b7d93'],
}

// 离屏 PDF 导出用浅色主题（集中在此维护）
const LIGHT_THEME = {
  textPrimary: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#475569',
  axisText: '#334155',
  axisLine: 'rgba(15,23,42,0.15)',
  splitLine: 'rgba(15,23,42,0.08)',
  tooltipBg: '#ffffff',
  tooltipBorder: '#e2e8f0',
  primary: '#0ea5e9',
  primaryHover: '#0284c7',
  success: '#16a34a',
  successBright: '#16a34a',
  warning: '#b45309',
  danger: '#dc2626',
  barStops: ['#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd'],
  legend: '#334155',
}

function getCssVar(name, fallback) {
  if (typeof document === 'undefined' || !document.documentElement) return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

export function getChartTheme(light = false) {
  if (light) return { ...LIGHT_THEME }
  return {
    textPrimary: getCssVar('--text-primary', DARK_FALLBACK.textPrimary),
    textSecondary: getCssVar('--text-secondary', DARK_FALLBACK.textSecondary),
    textMuted: getCssVar('--text-muted', DARK_FALLBACK.textMuted),
    axisText: getCssVar('--chart-axis-text', DARK_FALLBACK.axisText),
    axisLine: getCssVar('--chart-axis-line', DARK_FALLBACK.axisLine),
    splitLine: getCssVar('--chart-split-line', DARK_FALLBACK.splitLine),
    tooltipBg: getCssVar('--bg-card', DARK_FALLBACK.tooltipBg),
    tooltipBorder: getCssVar('--chart-tooltip-border', DARK_FALLBACK.tooltipBorder),
    primary: getCssVar('--color-primary', DARK_FALLBACK.primary),
    primaryHover: getCssVar('--color-primary-hover', DARK_FALLBACK.primaryHover),
    success: getCssVar('--color-success', DARK_FALLBACK.success),
    successBright: getCssVar('--chart-series-green', DARK_FALLBACK.successBright),
    warning: getCssVar('--color-warning', DARK_FALLBACK.warning),
    danger: getCssVar('--color-danger', DARK_FALLBACK.danger),
    barStops: [
      getCssVar('--chart-bar-top', DARK_FALLBACK.barStops[0]),
      getCssVar('--chart-bar-upper', DARK_FALLBACK.barStops[1]),
      getCssVar('--chart-bar-lower', DARK_FALLBACK.barStops[2]),
      getCssVar('--chart-bar-bottom', DARK_FALLBACK.barStops[3]),
    ],
    legend: getCssVar('--text-secondary', DARK_FALLBACK.textSecondary),
  }
}

// 将 #rrggbb / rgb() / rgba() 颜色转为指定透明度，供渐变与面积填充使用
export function withAlpha(color, alpha) {
  const value = String(color || '').trim()
  let r, g, b
  const hex = value.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
  if (hex) {
    let h = hex[1]
    if (h.length === 3) h = h.split('').map(c => c + c).join('')
    r = parseInt(h.slice(0, 2), 16)
    g = parseInt(h.slice(2, 4), 16)
    b = parseInt(h.slice(4, 6), 16)
  } else {
    const rgb = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
    if (!rgb) return value
    r = Number(rgb[1])
    g = Number(rgb[2])
    b = Number(rgb[3])
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
