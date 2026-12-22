import Compare from './Compare'
import { useState } from 'react'
import { Copy, Download, Pencil, Trash2, Bookmark } from 'lucide-react'
import { useStore } from '../../stores'
import { deserialize, serialize } from '../../services/storage'
import { money, download } from '../../utils/format'
import { IconButton, Import, Modal, Table } from '../../components/ui/shared'
import { Button } from '../../components/ui/button'
import type { Saved } from '../../types'
const labels = { HISTORICAL: 'Historia', COMPOUND: 'Kapitał', FIRE: 'FIRE' }
function exportFile(items: Saved | Saved[]) {
  download('finora.json', serialize(items), 'application/json')
}
export default function SavedView() {
  const { items, persist, open } = useStore()
  const [selected, select] = useState<string[]>([]),
    [dialog, set] = useState<{ action: 'delete' | 'rename'; item: Saved }>(),
    [name, rename] = useState('')
  function conflict(item: Saved) {
    const current = useStore.getState().items.find((i) => i.id === item.id)
    if (!current || current.updatedAt !== item.updatedAt || current.name !== item.name) {
      useStore.setState({
        error: 'Zapis zmienił się w innej karcie. Sprawdź najnowszą wersję przed edycją.',
      })
      set(undefined)
      return true
    }
    return false
  }
  const compared = items.filter((i) => selected.includes(i.id))
  return (
    <>
      <div className="flex flex-wrap gap-3 mb-5">
        <Import
          label="Importuj symulacje"
          onFile={(text) => persist({ items: [...deserialize(text), ...items] })}
        />
        <Button disabled={!items.length} variant="outline" onClick={() => exportFile(items)}>
          <Download />
          Eksportuj wszystkie
        </Button>
      </div>
      {compared.length >= 2 && (
        <Table
          open
          title="Porównanie zapisanych"
          tip="Widzisz wyniki z chwili zapisu. FIRE pokazuje kapitał obecny i cel, a pozostałe moduły wpłaty i wartość końcową. Przed porównaniem sprawdź walutę i uwzględnienie inflacji."
          heads={['Nazwa', 'Moduł', 'Kapitał / wpłaty', 'Cel / wartość', 'Szczegóły']}
          rows={compared.map((i) => [
            i.name,
            labels[i.type],
            money(i.summary.capital, i.summary.currency),
            money(i.summary.value, i.summary.currency),
            i.summary.detail,
          ])}
        />
      )}
      {compared.length >= 2 && <Compare key={compared.map((i) => i.id).join()} items={compared} />}
      {!items.length ? (
        <div className="card empty">
          <Bookmark />
          <h2>Brak zapisanych symulacji</h2>
          <p>
            Wybierz ikonę zakładki w kalkulatorze, aby zapisać pierwszy scenariusz na tym urządzeniu.
          </p>
        </div>
      ) : (
        <div className="saved-grid">
          {items.map((i) => (
            <section className="card pad" key={i.id}>
              <div className="flex items-center justify-between">
                <small>
                  {labels[i.type]} · {new Date(i.updatedAt).toLocaleDateString('pl')}
                </small>
                <label className="compare">
                  <input
                    type="checkbox"
                    checked={selected.includes(i.id)}
                    onChange={(e) =>
                      select(e.target.checked ? [...selected, i.id] : selected.filter((s) => s !== i.id))
                    }
                  />
                  Porównaj
                </label>
              </div>
              <h2>{i.name}</h2>
              <p>{i.summary.detail}</p>
              <strong className="text-xl">{money(i.summary.value, i.summary.currency)}</strong>
              {i.type === 'HISTORICAL' && i.params.privateSymbols.length > 0 && (
                <p>Do przeliczenia potrzebne są prywatne pliki {i.params.privateSymbols.join(', ')}.</p>
              )}
              <div className="flex flex-wrap mt-4">
                <Button className="mr-auto" onClick={() => open(i)}>
                  Otwórz
                </Button>
                <IconButton
                  label="Zmień nazwę"
                  onClick={() => {
                    rename(i.name)
                    set({ action: 'rename', item: i })
                  }}
                >
                  <Pencil />
                </IconButton>
                <IconButton
                  label="Duplikuj"
                  onClick={() => {
                    const now = new Date().toISOString()
                    persist({
                      items: [
                        {
                          ...i,
                          id: crypto.randomUUID(),
                          name: i.name.slice(0, 100) + ' (kopia)',
                          createdAt: now,
                          updatedAt: now,
                        },
                        ...items,
                      ],
                    })
                  }}
                >
                  <Copy />
                </IconButton>
                <IconButton label="Eksportuj JSON" onClick={() => exportFile(i)}>
                  <Download />
                </IconButton>
                <IconButton label="Usuń" onClick={() => set({ action: 'delete', item: i })}>
                  <Trash2 />
                </IconButton>
              </div>
            </section>
          ))}
        </div>
      )}
      {dialog && (
        <Modal
          title={dialog.action === 'delete' ? 'Usunąć symulację?' : 'Zmień nazwę'}
          close={() => set(undefined)}
        >
          {dialog.action === 'delete' ? (
            <p>{dialog.item.name}</p>
          ) : (
            <input
              className="box my-4"
              aria-label="Nowa nazwa"
              maxLength={100}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          )}
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => set(undefined)}>
              Anuluj
            </Button>
            {dialog.action === 'delete' ? (
              <Button
                variant="destructive"
                onClick={() => {
                  if (conflict(dialog.item)) return
                  persist({ items: items.filter((i) => i.id !== dialog.item.id) })
                  set(undefined)
                }}
              >
                Usuń trwale
              </Button>
            ) : (
              <Button
                disabled={!name.trim()}
                onClick={() => {
                  if (conflict(dialog.item)) return
                  persist({
                    items: items.map((i) =>
                      i.id === dialog.item.id
                        ? { ...i, name: name.trim(), updatedAt: new Date().toISOString() }
                        : i,
                    ),
                  })
                  set(undefined)
                }}
              >
                Zapisz
              </Button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
