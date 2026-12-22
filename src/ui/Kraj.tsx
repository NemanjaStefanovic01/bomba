import { useState } from 'react'
import type { Stanje } from '../game/tipovi.ts'
import type { Host } from '../net/host.ts'
import { Avatar } from './Avatar.tsx'

export function Kraj({ stanje, ja, host }: { stanje: Stanje; ja: string; host: Host | null }) {
  const [prikazi, setPrikazi] = useState(false)
  const pobednik = stanje.igraci.find((i) => i.id === stanje.pobednik)
  const pregled = host?.zaPregled ?? []
  const tekst = pregled.map((z) => `${z.kategorija}: ${z.odgovor}${z.priznato ? ' (priznato)' : ''}`).join('\n')

  return (
    <main className="kraj">
      <section className="karta">
        {pobednik && <div className="pobednik"><Avatar broj={pobednik.avatar} /></div>}
        <h1>{!pobednik ? 'Kraj partije' : pobednik.id === ja ? 'Pobeda je tvoja!' : `Pobeda: ${pobednik.ime}`}</h1>
        <p>Rundi odigrano: {stanje.runda}</p>
        <ul className="spisak">
          {[...stanje.igraci].sort((a, b) => b.pobede - a.pobede).map((i) => (
            <li key={i.id}>
              <Avatar broj={i.avatar} mrtav={i.id !== stanje.pobednik} />
              <span className="ime">{i.ime}</span>
              <small>pobede: {i.pobede}</small>
            </li>
          ))}
        </ul>
        {host ? (
          <>
            <button className="dugme glavno" disabled={stanje.igraci.filter((i) => i.povezan).length < 2} onClick={() => host.pocni()}>Još jedna</button>
            <button className="dugme" onClick={() => host.uCekaonicu()}>Nazad u čekaonicu</button>
            {pregled.length > 0 && (
              <button
                className="dugme"
                onClick={() => {
                  setPrikazi(true)
                  navigator.clipboard?.writeText(tekst).catch(() => {})
                }}
              >
                Kopiraj odbijene odgovore ({pregled.length})
              </button>
            )}
            {prikazi && <textarea readOnly value={tekst} rows={6} aria-label="Odbijeni odgovori" onFocus={(e) => e.target.select()} />}
          </>
        ) : (
          <p className="ceka-domacina">Domaćin pokreće sledeću partiju.</p>
        )}
      </section>
    </main>
  )
}
