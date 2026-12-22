import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { preference, prefer, useStore } from '../../stores'
import { Toggle } from '../../components/forms/fields'
import { Button } from '../../components/ui/button'
import { Modal } from '../../components/ui/shared'
export function Settings({ close }: { close: () => void }) {
  const { persist, light } = useStore()
  const client = useQueryClient()
  const [remember, change] = useState(() => preference('remember') === 'yes')
  const [home, goHome] = useState(() => preference('home') === 'plan')
  const [status, set] = useState('')
  return (
    <Modal title="Ustawienia" close={close}>
      <div className="grid gap-4 pt-3 note">
        <Toggle value={light} set={(light) => persist({ light })} label="Jasny motyw" />
        <Toggle
          label="Otwieraj Mój plan na starcie"
          value={home}
          set={(v) => {
            goHome(v)
            prefer('home', v ? 'plan' : 'historia')
          }}
        />
        <Toggle
          label="Zapamiętaj ostatnie parametry"
          value={remember}
          set={(v) => {
            change(v)
            prefer('remember', v ? 'yes' : 'no')
            const { FIRE, COMPOUND, HISTORICAL } = useStore.getState()
            prefer(
              'drafts.v1',
              v
                ? JSON.stringify({
                    FIRE,
                    COMPOUND,
                    HISTORICAL: HISTORICAL.privateSymbols.length ? undefined : HISTORICAL,
                  })
                : '{}',
            )
          }}
        />
        <p>
          Opcjonalny zapis na tym urządzeniu pomija prywatne notowania. Wyłączenie usuwa zapamiętane
          parametry.
        </p>
        <Button
          variant="outline"
          onClick={async () => {
            set('Odświeżanie…')
            try {
              await client.invalidateQueries(undefined, { throwOnError: true })
              await (await navigator.serviceWorker?.getRegistration())?.update()
              set(
                navigator.onLine
                  ? 'Sprawdzono dostępne aktualizacje.'
                  : 'Tryb offline. Użyto zapisanych notowań.',
              )
            } catch {
              set('Nie udało się odświeżyć danych.')
            }
          }}
        >
          <RefreshCw />
          Odśwież dane i aplikację
        </Button>
        <p role="status">{status}</p>
        <h3>Prywatność</h3>
        <p>
          Obliczenia odbywają się na urządzeniu. Zapisane scenariusze i motyw pozostają w tej
          przeglądarce. Prywatne notowania znikają po zamknięciu lub odświeżeniu karty.
        </p>
        <h3>Instalacja</h3>
        <p>
          W menu przeglądarki wybierz „Zainstaluj aplikację” lub w Safari „Udostępnij” i „Do ekranu
          początkowego”. Offline dostępne są wcześniej pobrane notowania.
        </p>
        <h3>Dane i licencje</h3>
        <p>
          Fundusze · publiczne sprawozdania SEC. Dla ETF-ów akcyjnych i obligacyjnych stosujemy
          miesięczne zwroty całkowite z{' '}
          <a
            href="https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets"
            target="_blank"
            rel="noreferrer"
          >
            Form N-PORT
          </a>
          . Dla{' '}
          <a href="https://www.sec.gov/edgar/browse/?CIK=1222333" target="_blank" rel="noreferrer">
            SPDR Gold Trust
          </a>{' '}
          i iShares Silver Trust stosujemy kwartalne wyceny netto. Publikacja następuje z opóźnieniem.
        </p>
        <p>
          BTC, ETH, BNB, XRP i SOL · Coin Metrics, Inc. ·{' '}
          <a href="https://github.com/coinmetrics/data" target="_blank" rel="noreferrer">
            PriceUSD oraz ReferenceRateUSD (SOL)
          </a>{' '}
          w formacie JSON na licencji{' '}
          <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">
            CC BY-NC 4.0
          </a>
          . Tylko użytek niekomercyjny. EUR/PLN oraz wyliczony USD/PLN · Europejski Bank Centralny.
        </p>
      </div>
    </Modal>
  )
}
