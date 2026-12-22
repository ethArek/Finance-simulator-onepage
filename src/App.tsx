import { lazy, Suspense, useEffect, useState } from 'react'
import {
  Wallet,
  EyeOff,
  Eye,
  History,
  ChartNoAxesCombined,
  Flame,
  Bookmark,
  Sun,
  Moon,
  Settings as Gear,
} from 'lucide-react'
import { Tooltip } from 'radix-ui'
import { preference, useStore } from './stores'
import { IconButton } from './components/ui/button'
import { Update } from './components/layout/Update'
const Settings = lazy(() => import('./features/settings').then((m) => ({ default: m.Settings })))
const tabs = [
  {
    id: 'historia',
    title: 'Symulator historyczny',
    label: 'Historia',
    Icon: History,
    View: lazy(() => import('./features/historical')),
  },
  {
    id: 'kapital',
    title: 'Procent składany',
    label: 'Kapitał',
    Icon: ChartNoAxesCombined,
    View: lazy(() => import('./features/compound')),
  },
  {
    id: 'fire',
    title: 'Kalkulator FIRE',
    label: 'FIRE',
    Icon: Flame,
    View: lazy(() => import('./features/fire')),
  },
  {
    id: 'plan',
    title: 'Mój plan',
    label: 'Mój plan',
    Icon: Wallet,
    View: lazy(() => import('./features/plan')),
  },
  {
    id: 'zapisane',
    title: 'Zapisane symulacje',
    label: 'Zapisane',
    Icon: Bookmark,
    View: lazy(() => import('./features/saved')),
  },
]
export default function App() {
  const [hash, route] = useState(() => window.location.hash.slice(1) || preference('home')),
    [settings, show] = useState(false)
  const [covered, cover] = useState(false)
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
    <Tooltip.Provider delayDuration={300}>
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
            <IconButton label={covered ? 'Pokaż dane' : 'Ukryj dane'} onClick={() => cover(!covered)}>
              {covered ? <Eye /> : <EyeOff />}
            </IconButton>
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
      {covered && <p className="notice wrap">Dane ukryte. Wybierz ikonę oka, aby je pokazać.</p>}
      <main className="wrap" hidden={covered}>
        <Update />
        {error && (
          <p className="notice negative" role="alert">
            {error}{' '}
            <button className="underline" onClick={() => useStore.setState({ error: undefined })}>
              Zamknij ostrzeżenie
            </button>
          </p>
        )}
        <div className="view">
          <div className="title min-h-[44px] grow">
            <h1>{active.title}</h1>
          </div>
          <Suspense
            fallback={
              <div className="card skeleton page-skeleton" role="status">
                Wczytywanie…
              </div>
            }
          >
            <active.View />
          </Suspense>
        </div>
        <footer>
          Finora · Symulacje mają charakter edukacyjny. Wyniki nie stanowią porady inwestycyjnej ani
          gwarancji przyszłych zwrotów.
        </footer>
      </main>
      {settings && (
        <Suspense fallback={null}>
          <Settings close={() => show(false)} />
        </Suspense>
      )}
    </Tooltip.Provider>
  )
}
