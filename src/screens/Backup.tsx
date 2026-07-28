import { useEffect, useRef, useState } from 'react'
import { useStore, migrate } from '../lib/store'
import { isInstalled, isPersisted, requestPersistence } from '../lib/persist'
import { Button, Card } from '../components/ui'

export default function Backup() {
  const { state, dispatch } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const installed = isInstalled()

  useEffect(() => {
    void (async () => {
      setPersisted(await isPersisted())
    })()
  }, [])

  async function askPersistence() {
    setPersisted(await requestPersistence())
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reseller-ledger-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('Backup scaricato.')
  }

  async function importData(file: File) {
    try {
      const data = migrate(JSON.parse(await file.text()))
      if (!data) {
        setMsg('Questo file non è un backup valido.')
        return
      }
      const ok = confirm(
        `Sostituire i dati attuali (${state.purchases.length} acquisti, ${state.sales.length} vendite) con questo backup (${data.purchases.length} acquisti, ${data.sales.length} vendite)?`,
      )
      if (!ok) return
      dispatch({ type: 'import', state: data })
      setMsg('Backup ripristinato.')
    } catch {
      setMsg('Impossibile leggere il file.')
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-semibold">I tuoi dati vivono solo su questo telefono</h2>
        <p className="text-sm text-stone-400 mt-1.5">
          Niente viene caricato online. Se perdi o resetti il telefono, i dati spariscono — esporta un backup adesso
          e poi ogni volta che hai aggiunto tanta roba.
        </p>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <span className="text-sm text-stone-400">Salvataggio permanente</span>
          <span className={`text-sm font-medium ${persisted ? 'text-accent' : 'text-danger'}`}>
            {persisted === null ? '…' : persisted ? 'attivo ✓' : 'non attivo'}
          </span>
        </div>
        {persisted === false && (
          <>
            <p className="text-sm text-stone-400 mt-2">
              Senza questo, il telefono può cancellare i dati da solo se resti troppo tempo senza aprire l'app.
            </p>
            <Button className="w-full mt-3" variant="ghost" onClick={() => void askPersistence()}>
              Attiva salvataggio permanente
            </Button>
          </>
        )}
        {!installed && (
          <p className="text-sm text-stone-400 mt-3 pt-3 border-t border-white/5">
            📲 <span className="text-stone-300">Installa l'app</span> per tenerla al sicuro: su iPhone apri il link in
            Safari → Condividi → «Aggiungi a Home». Su Android: menu ⋮ → «Installa app».
          </p>
        )}
      </Card>

      <Card className="text-sm text-stone-400 flex justify-between py-3.5">
        <span>{state.purchases.length} acquisti</span>
        <span>{state.sales.length} vendite</span>
        <span>{state.clients.length} acquirenti</span>
      </Card>

      <Button className="w-full" onClick={exportData}>
        Esporta backup (JSON)
      </Button>
      <Button className="w-full" variant="ghost" onClick={() => fileRef.current?.click()}>
        Importa backup…
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0]
          if (f) void importData(f)
          e.target.value = ''
        }}
      />

      {msg && <p className="text-sm text-center text-accent">{msg}</p>}
    </div>
  )
}
