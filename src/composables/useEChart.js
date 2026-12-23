import { onBeforeUnmount, nextTick } from 'vue'

// 统一管理 ECharts 实例：动态加载、销毁重建、容器 ResizeObserver 自适应、卸载释放
export function useEChart(containerRef, optionBuilder) {
  let chart = null
  let resizeObserver = null
  let echartsLib = null
  let active = true
  let renderSeq = 0

  function handleWindowResize() {
    chart?.resize()
  }

  function stopObserving() {
    if (resizeObserver) {
      resizeObserver.disconnect()
      resizeObserver = null
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleWindowResize)
    }
  }

  function observe(el) {
    stopObserving()
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => chart?.resize())
      resizeObserver.observe(el)
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleWindowResize)
    }
  }

  function disposeChart() {
    stopObserving()
    if (chart) {
      chart.dispose()
      chart = null
    }
  }

  async function ensureEcharts() {
    if (!echartsLib) echartsLib = await import('echarts')
    return echartsLib
  }

  async function render() {
    const seq = ++renderSeq
    await nextTick()
    const el = containerRef.value
    if (!active || seq !== renderSeq) return null
    if (!el || !optionBuilder) {
      disposeChart()
      return null
    }
    const echarts = await ensureEcharts()
    if (!active || seq !== renderSeq) return null
    const currentEl = containerRef.value
    if (!currentEl) {
      disposeChart()
      return null
    }
    const option = optionBuilder(echarts)
    if (!option) {
      disposeChart()
      return null
    }
    if (chart && chart.getDom() !== currentEl) disposeChart()
    if (!chart) {
      chart = echarts.init(currentEl)
      observe(currentEl)
    }
    chart.setOption(option, { notMerge: true })
    chart.resize()
    return chart
  }

  function getChart() {
    return chart
  }

  function resize() {
    chart?.resize()
  }

  onBeforeUnmount(() => {
    active = false
    renderSeq++
    disposeChart()
  })

  return { render, dispose: disposeChart, resize, getChart }
}
