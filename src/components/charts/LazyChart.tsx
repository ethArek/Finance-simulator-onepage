import { lazy, Suspense, useRef, useEffect, useState, type ComponentProps } from 'react'
const Chart = lazy(() => import('./Chart'))
export default function LazyChart(props: ComponentProps<typeof Chart>) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, show] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          show(true)
          observer.disconnect()
        }
      },
      { rootMargin: '140px' },
    )
    if (ref.current) observer.observe(ref.current)
    const print = () => show(true)
    window.addEventListener('beforeprint', print)
    return () => {
      observer.disconnect()
      window.removeEventListener('beforeprint', print)
    }
  }, [])
  const loading = (
    <div className="card skeleton chart-loading" ref={ref}>
      Wczytywanie wykresu…
    </div>
  )
  return visible ? (
    <Suspense fallback={loading}>
      <Chart {...props} />
    </Suspense>
  ) : (
    loading
  )
}
