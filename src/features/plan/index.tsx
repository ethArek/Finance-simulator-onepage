import { useState, useEffect, useMemo, useSyncExternalStore } from 'react'
import { format } from 'date-fns'
import { ShieldCheck, Check, LockKeyhole, Trash2, Download } from 'lucide-react'
import { Editor, type Edit } from './Editor'
import { Dashboard } from './Dashboard'
import { Intro, IntroSteps } from './Intro'
import type { Show } from './Panels'
import { readPlan, listenPlan, savePlan, parsePlan, unavailable } from '../../services/plan'
import { download } from '../../utils/format'
import { Button } from '../../components/ui/button'
import { Import } from '../../components/ui/shared'
import './plan.css'
export default function MyPlan() {
  const raw = useSyncExternalStore(listenPlan, readPlan)
  const today = format(new Date(), 'yyyy-MM')
  const data = useMemo(() => {
    if (!raw || raw === unavailable) return null
    try {
      return parsePlan(raw, today)
    } catch {
      return null
    }
  }, [raw, today])
  const [edit, open] = useState<Edit>()
  const [message, notify] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(''), 3600)
    return () => clearTimeout(timer)
  }, [message])
  const show: Show = (action) => {
    if (raw !== unavailable) {
      notify('')
      open({ source: data, action, version: raw })
    }
  }
  const corrupt = typeof raw === 'string' && !data
  const backup = () => {
    if (typeof raw === 'string') download('finora-plan-' + today + '.json', raw, 'application/json')
  }
  return (
    <>
      <div className="title">
        <span className="plan-tag" role="status">
          {message ? (
            <>
              <Check size={16} />
              {message}
            </>
          ) : (
            <>
              <ShieldCheck size={16} />
              Lokalnie
            </>
          )}
        </span>
      </div>
      <div className="plan-view">
        {raw === unavailable ? (
          <p role="alert" className="notice">
            Brak dostępu do pamięci przeglądarki. Włącz lokalny zapis, aby korzystać z planu.
          </p>
        ) : (
          <>
            {corrupt ? (
              <p className="notice negative" role="alert">
                Nie udało się odczytać planu. Pobierz surową kopię przed przywróceniem prawidłowego pliku
                lub usunięciem danych.
              </p>
            ) : data ? (
              <Dashboard key={data.entries.length} data={data} today={today} show={show} />
            ) : (
              <>
                <Intro start={() => show({ kind: 'entry' })} />
                <IntroSteps />
              </>
            )}
            <section className="card plan-panel">
              <h2>
                <LockKeyhole />
                Prywatność i kopia planu
              </h2>
              <p className="note">
                Wpisy zostają w tej przeglądarce. Wyczyszczenie danych witryny usuwa plan. Plik JSON
                zawiera prywatne kwoty i jest osobny od kopii zapisanych symulacji.
              </p>
              <div className="plan-actions">
                {typeof raw === 'string' && (
                  <Button variant="outline" onClick={backup}>
                    <Download />
                    Pobierz kopię planu
                  </Button>
                )}
                <Import
                  label="Wczytaj kopię planu"
                  errorText="Nieprawidłowa kopia planu. Wybierz JSON wyeksportowany z zakładki Mój plan, bez wpisów z przyszłości, do 25 MB."
                  onFile={(text) => show({ kind: 'restore', data: parsePlan(text, today) })}
                />
                {typeof raw === 'string' && (
                  <Button variant="ghost" className="negative" onClick={() => show({ kind: 'remove' })}>
                    <Trash2 />
                    Usuń cały plan
                  </Button>
                )}
              </div>
            </section>
          </>
        )}
        {edit && (
          <Editor
            today={today}
            edit={edit}
            close={() => open(undefined)}
            save={async (value) => {
              const error = await savePlan(edit.version, value, today)
              if (!error) notify(value ? 'Zapisano lokalnie' : 'Usunięto plan')
              return error
            }}
          />
        )}
      </div>
    </>
  )
}
