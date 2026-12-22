import { useState } from 'react'
import { MAX_IGRACA, type Stanje } from '../game/tipovi.ts'
import type { Host } from '../net/host.ts'
import { Avatar } from './Avatar.tsx'

export function Cekaonica({ stanje, ja, kod, host }: { stanje: Stanje; ja: string; kod: string; host: Host | null }) {
  const [kopirano, setKopirano] = useState(false)
  const link = `${location.origin}${location.pathname}#${kod}`
  const { sekunde, zivoti } = stanje.podesavanja

  async function podeli() {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Bomba', url: link })
      else {
        await navigator.clipboard.writeText(link)
        setKopirano(true)
        setTimeout(() => setKopirano(false), 2000)
      }
    } catch {
      // Korisnik je zatvorio deljenje ili browser ne da pristup; link je ispisan ispod.
    }
  }

  return (
    <main className="cekaonica">
      <section className="karta pozivnica">
        <p>Kod sobe</p>
        <strong className="veliki-kod">{kod}</strong>
        <button className="dugme" onClick={podeli}>{kopirano ? 'Link je kopiran' : 'Podeli link'}</button>
        <span className="link">{link}</span>
      </section>

      <section className="karta">
        <h2>Igrači {stanje.igraci.length}/{MAX_IGRACA}</h2>
        <ul className="spisak">
          {stanje.igraci.map((i) => (
            <li key={i.id}>
              <Avatar broj={i.avatar} />
              <span className="ime">{i.ime}{i.id === ja && ' (ti)'}</span>
              {i.id === stanje.hostId && <small>domaćin</small>}
              {i.pobede > 0 && <small>pobede: {i.pobede}</small>}
              {host && i.id !== ja && (
                <button className="dugme malo" onClick={() => host.izbaci(i.id)} aria-label={`Izbaci igrača ${i.ime}`}>Izbaci</button>
              )}
            </li>
          ))}
        </ul>

        {host ? (
          <>
            <Izbor naziv="Vreme za odgovor" opcije={[12, 20, 30]} vrednost={sekunde} sufiks=" s" na={(x) => host.podesi({ sekunde: x })} />
            <Izbor naziv="Životi na početku" opcije={[1, 2, 3]} vrednost={zivoti} na={(x) => host.podesi({ zivoti: x })} />
            <button className="dugme glavno" disabled={stanje.igraci.length < 2} onClick={() => host.pocni()}>
              {stanje.igraci.length < 2 ? 'Čekamo još nekog' : 'Pali bombu'}
            </button>
            <p className="sitno">Igra radi u tvom browseru, zato drži ovu karticu otvorenu do kraja.</p>
          </>
        ) : (
          <p className="ceka-domacina">{sekunde} s po odgovoru, životi: {zivoti}. Domaćin pokreće igru.</p>
        )}
      </section>
    </main>
  )
}

function Izbor(p: { naziv: string; opcije: number[]; vrednost: number; sufiks?: string; na(x: number): void }) {
  return (
    <fieldset className="izbor">
      <legend>{p.naziv}</legend>
      {p.opcije.map((o) => (
        <label key={o}>
          <input type="radio" name={p.naziv} checked={p.vrednost === o} onChange={() => p.na(o)} />
          <span>{o}{p.sufiks}</span>
        </label>
      ))}
    </fieldset>
  )
}
