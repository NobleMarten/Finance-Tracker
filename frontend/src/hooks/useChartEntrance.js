import { useLayoutEffect, useRef } from 'react'

// Start once, when a chart actually enters its scroll container.
export function useChartEntrance() {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      node.dataset.chart = 'visible'
      observer.disconnect()
    })
    node.dataset.chart = 'waiting'
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return ref
}
