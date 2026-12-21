import { useEffect, useState } from 'react'
import { Button } from '../ui/button'
export function Update() {
  const [failure, warn] = useState(false)
  const [worker, set] = useState<ServiceWorker>(),
    [offline, show] = useState(!navigator.onLine)
  useEffect(() => {
    const refresh = () => show(!navigator.onLine)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register(import.meta.env.BASE_URL + 'sw.js')
        .then((reg) => {
          if (reg.waiting) set(reg.waiting)
          reg.onupdatefound = () => {
            const next = reg.installing
            if (next)
              next.onstatechange = () => {
                if (next.state === 'installed' && navigator.serviceWorker.controller) set(next)
              }
          }
        })
        .catch(() => {
          if (navigator.onLine) warn(true)
        })
    }
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [])
  return (
    <>
      {failure && (
        <p role="alert" className="notice">
          Nie udało się przygotować trybu offline. Odśwież stronę po sprawdzeniu dostępu do pamięci.
        </p>
      )}
      {offline && <p className="notice">Tryb offline · dostępne są zapisane notowania.</p>}
      {worker && (
        <p className="notice">
          Dostępna aktualizacja. Odświeżenie usunie prywatne notowania z pamięci.{' '}
          <Button
            onClick={() => {
              navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
                once: true,
              })
              worker.postMessage('activate')
            }}
          >
            Odśwież
          </Button>
        </p>
      )}
    </>
  )
}
