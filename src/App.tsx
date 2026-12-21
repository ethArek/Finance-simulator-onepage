import { lazy, Suspense, useEffect, useState } from 'react'
import { History, ChartNoAxesCombined, Flame, Bookmark, Sun, Moon, Settings as Gear } from 'lucide-react'
import { useStore } from './stores'
import { Settings } from './features/settings'
import { IconButton } from './components/ui/shared'
import { Update } from './components/layout/Update'
const tabs = [
  {
    id: 'historia',
    label: 'Historia',
    Icon: History,
    View: lazy(() => import('./features/historical')),
  },
  {
    id: 'kapital',
    label: 'Kapitał',
    Icon: ChartNoAxesCombined,
    View: lazy(() => import('./features/compound')),
  },
  { id: 'fire', label: 'FIRE', Icon: Flame, View: lazy(() => import('./features/fire')) },
  { id: 'zapisane', label: 'Zapisane', Icon: Bookmark, View: lazy(() => import('./features/saved')) },
]
export default function App() {
  const [hash, route] = useState(window.location.hash.slice(1)),
    [settings, show] = useState(false)
  const light = useStore((s) => s.light),
    persist = useStore((s) => s.persist),
    error = useStore((s) => s.error)
  const active = tabs.find((t) => t.id === hash) ?? tabs[0]
  useEffect(() => {
    const change = () => {
      route(window.location.hash.slice(1))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('light', light)
  }, [light])
  return (
    <>
      <header>
        <div className="wrap">
          <a href="#historia" className="brand">
            <img width="34" height="36" src={import.meta.env.BASE_URL + 'icons/logo.svg'} alt="" />
            Finora
          </a>
          <nav aria-label="Moduły">
            {tabs.map(({ label, id, Icon }) => (
              <a href={'#' + id} key={id} aria-current={active.id === id ? 'page' : undefined}>
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <div className="tools">
            <IconButton
              label={light ? 'Włącz ciemny motyw' : 'Włącz jasny motyw'}
              onClick={() => persist({ light: !light })}
            >
              {light ? <Moon /> : <Sun />}
            </IconButton>
            <IconButton label="Ustawienia" onClick={() => show(true)}>
              <Gear />
            </IconButton>
          </div>
        </div>
      </header>
      <main className="wrap">
        <Update />
        {error && (
          <p className="notice negative" role="alert">
            {error}
          </p>
        )}
        <div className="view">
          <Suspense fallback={<div className="card skeleton page-skeleton">Wczytywanie…</div>}>
            <active.View />
          </Suspense>
        </div>
        <footer>
          Finora · Symulacje mają charakter edukacyjny. Wyniki nie stanowią porady inwestycyjnej ani
          gwarancji przyszłych zwrotów.
        </footer>
      </main>
      {settings && <Settings close={() => show(false)} />}
    </>
  )
}
