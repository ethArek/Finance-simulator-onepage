import { Flag, Wallet, Plus, Target, ChartNoAxesCombined } from 'lucide-react'
import { Button } from '../../components/ui/button'
export function Intro({ start }: { start: () => void }) {
  return (
    <section className="card plan-intro">
      <div>
        <span className="plan-tag">
          <Flag size={15} />
          Plan niezależności finansowej
        </span>
        <h2>Jak daleko masz do FIRE?</h2>
        <p>
          Dodaj dzisiejsze salda, ustal cel i co miesiąc sprawdzaj, jak zmienia się termin niezależności
          finansowej.
        </p>
        <Button onClick={start}>
          <Plus />
          Utwórz mój plan
        </Button>
      </div>
      <svg viewBox="0 0 360 200" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="plan-light" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#986fff" stopOpacity=".5" />
            <stop offset="1" stopColor="#7752e6" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[55, 95, 135, 175].map((y) => (
          <path
            key={y}
            d={'M15 ' + y + 'h324'}
            stroke="currentColor"
            opacity=".12"
            strokeDasharray="3 7"
          />
        ))}
        <path
          d="M20 171 C72 160 82 122 131 130 S228 99 245 82 L310 40 L310 194 H20Z"
          fill="url(#plan-light)"
        />
        <path
          d="M20 171 C72 160 82 122 131 130 S228 99 245 82 L310 40"
          stroke="#996fff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M20 171Q170 155 310 40" stroke="#30c4a0" strokeWidth="2" strokeDasharray="5 6" />
        {[
          [20, 171],
          [131, 130],
          [245, 82],
          [310, 40],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r={6} fill="var(--card)" stroke="#ab8bff" strokeWidth={4} />
        ))}
        <path
          d="M310 32V6L338 15L310 24"
          fill="#30c4a0"
          stroke="#30c4a0"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
    </section>
  )
}
export function IntroSteps() {
  return (
    <div className="plan-steps">
      {(
        [
          [
            Wallet,
            'Majątek netto',
            'Zsumuj aktywa i odejmij długi. Wybierz, które środki posłużą Ci na emeryturze.',
          ],
          [
            Target,
            'Cele i terminy',
            'Ustal potrzebny kapitał, plan wpłat i własne cele, np. poduszkę bezpieczeństwa.',
          ],
          [
            ChartNoAxesCombined,
            'Plan a rzeczywistość',
            'Zobacz na wykresie, jak Twoje inwestycje wypadają na tle założeń.',
          ],
        ] as const
      ).map(([Icon, title, note]) => (
        <section className="card pad" key={title}>
          <Icon />
          <h3>{title}</h3>
          <p className="note">{note}</p>
        </section>
      ))}
    </div>
  )
}
