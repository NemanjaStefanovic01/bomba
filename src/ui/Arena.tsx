import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { MAX_ZIVOTA, type Igrac, type Stanje } from '../game/tipovi.ts'
import type { Host } from '../net/host.ts'
import type { Sesija } from '../net/poruke.ts'
import { Avatar } from './Avatar.tsx'
import { Bomba, Eksplozija } from './Bomba.tsx'
import { zvuk } from './zvuk.ts'

interface Props {
  stanje: Stanje
  rok: number
  ja: string
  sesija: Sesija
  host: Host | null
  kucanje: { id: string; tekst: string }
}

export function Arena({ stanje, rok, ja, sesija, host, kucanje }: Props) {
  const { faza, naPotezu, trajanje, pokusaji, pauza } = stanje
  const [unos, setUnos] = useState('')
  const [trese, setTrese] = useState(0)
  const [sekunde, setSekunde] = useState(0)
  const polje = useRef<HTMLInputElement>(null)
  const mojPotez = faza === 'potez' && naPotezu === ja
  const igrac = stanje.igraci.find((i) => i.id === naPotezu)
  const mojeMesto = stanje.igraci.findIndex((i) => i.id === ja)
  const igram = stanje.igraci.some((i) => i.id === ja && i.uIgri && i.zivoti > 0)

  // Rok se čita kroz ref da animacija ne počinje iznova posle svake poruke.
  const vreme = useRef({ rok, trajanje, pauza })
  vreme.current = { rok, trajanje, pauza }
  const napredak = useCallback(() => {
    const v = vreme.current
    return Math.min(1, Math.max(0, 1 - (v.rok - performance.now()) / v.trajanje))
  }, [])

  useEffect(() => {
    let sledeciKuc = 0
    const id = setInterval(() => {
      const v = vreme.current
      const ostalo = Math.max(0, v.rok - performance.now())
      setSekunde(Math.ceil(ostalo / 1000))
      if (faza !== 'potez' || v.pauza || ostalo <= 0 || performance.now() < sledeciKuc) return
      const p = napredak()
      zvuk.kucaj(p > 0.75)
      sledeciKuc = performance.now() + 900 - 760 * p
    }, 50)
    return () => clearInterval(id)
  }, [faza, napredak])

  useEffect(() => {
    if (faza === 'eksplozija') zvuk.eksplozija()
    if (faza === 'odbrojavanje') setUnos('')
  }, [faza, stanje.runda])

  useEffect(() => {
    if (faza !== 'potez') return
    if (naPotezu === ja) {
      zvuk.tvojPotez()
      navigator.vibrate?.(80)
      polje.current?.focus()
    } else zvuk.bacanje()
  }, [faza, naPotezu, ja, stanje.iskorisceno])

  const poslednji = pokusaji.at(-1)
  useEffect(() => {
    if (!poslednji) return
    if (poslednji.noviZivot) zvuk.zivot()
    if (poslednji.ishod === 'tacno' || poslednji.ishod === 'priznato') {
      if (poslednji.igracId === ja) setUnos('')
      return
    }
    zvuk.greska()
    if (poslednji.igracId === ja) {
      setTrese((x) => x + 1)
      polje.current?.select()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poslednji?.id])

  const n = stanje.igraci.length
  const mesto = (i: number, daljina: number) => {
    // Ti si uvek dole, ostali idu redom u krug.
    const ugao = Math.PI / 2 + ((i - Math.max(0, mojeMesto)) * 2 * Math.PI) / n
    return { left: `${50 + 39 * daljina * Math.cos(ugao)}%`, top: `${50 + 37 * daljina * Math.sin(ugao)}%` } as CSSProperties
  }
  const naKome = stanje.igraci.findIndex((i) => i.id === naPotezu)
  const pogodjen = stanje.igraci.find((i) => i.id === stanje.pogodjen)

  let poruka: string
  if (pauza) poruka = 'Pauza: čekamo da se neko vrati u igru'
  else if (faza === 'odbrojavanje') poruka = `Prvi baca: ${igrac?.id === ja ? 'ti' : igrac?.ime}. Počinje za ${sekunde}`
  else if (faza === 'eksplozija') {
    if (!pogodjen) poruka = 'Odgovor je priznat, život je vraćen!'
    else if (pogodjen.zivoti > 0) poruka = pogodjen.id === ja ? 'Gubiš jedan život' : `${pogodjen.ime} gubi život`
    else poruka = pogodjen.id === ja ? 'Ispadaš iz igre' : `${pogodjen.ime} ispada iz igre`
  } else poruka = mojPotez ? 'Bomba je kod tebe!' : `Bomba je kod: ${igrac?.ime ?? ''}`

  const pokusajOznaka = (ishod: string) =>
    ({ netacno: 'nije na spisku', ponovljeno: 'već rečeno', neprecizno: 'budi precizniji', priznato: 'priznato', tacno: '' })[ishod]

  return (
    <main className={`arena ${mojPotez ? 'moj-potez' : ''}`}>
      <section className="pitanje karta">
        <div className="pitanje-red">
          <div>
            <small>Runda {stanje.runda}</small>
            <h1>{stanje.pitanje}</h1>
            {stanje.napomena && <p className="sitno">{stanje.napomena}</p>}
          </div>
          <span className="sekunde" aria-label="Preostalo sekundi">{faza === 'potez' ? sekunde : '–'}</span>
        </div>
        {igram && faza !== 'eksplozija' && (
          <form
            key={trese}
            className={`odgovor ${trese ? 'trese' : ''}`}
            onSubmit={(e) => {
              e.preventDefault()
              if (mojPotez && unos.trim()) sesija.odgovori(unos)
            }}
          >
            <input
              ref={polje} value={unos} maxLength={60} autoFocus aria-label="Tvoj odgovor"
              placeholder={mojPotez ? 'Brzo, piši!' : 'Smišljaj unapred…'}
              autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send"
              onChange={(e) => {
                setUnos(e.target.value)
                if (mojPotez) sesija.kucam(e.target.value)
              }}
            />
            <button className="dugme glavno" disabled={!mojPotez || !unos.trim()}>Baci</button>
          </form>
        )}
        {faza === 'eksplozija' && (
          <div className="posle">
            <p>Moglo je: <strong>{stanje.primeri.join(', ')}</strong></p>
            {host && <button className="dugme" onClick={() => host.dalje()}>Dalje</button>}
          </div>
        )}
      </section>

      <p className="poruka" role="status">{poruka}</p>

      <section className="krug" aria-label="Igrači">
        {stanje.igraci.map((i, k) => (
          <Mesto
            key={i.id} igrac={i} ja={i.id === ja} naRedu={i.id === naPotezu} stil={mesto(k, 1)}
            kuca={faza === 'potez' && i.id === naPotezu && i.id !== ja && kucanje.id === i.id ? kucanje.tekst : ''}
            boom={faza === 'eksplozija' && i.id === stanje.pogodjen}
          />
        ))}
        {naKome >= 0 && (
          <div className="let" style={mesto(naKome, 0.34)}>
            {faza === 'eksplozija' ? (
              pogodjen && <Eksplozija />
            ) : (
              <div className="skok" key={`${stanje.runda}-${stanje.iskorisceno}-${naPotezu}`}>
                <Bomba napredak={napredak} zapaljena={faza === 'potez'} />
              </div>
            )}
          </div>
        )}
      </section>

      <ol className="odgovori" aria-label="Dosadašnji odgovori">
        {[...pokusaji].reverse().map((p) => (
          <li key={p.id} className={p.ishod}>
            <span className="ko">{stanje.igraci.find((i) => i.id === p.igracId)?.ime ?? '?'}</span>
            <span className="sta">{p.tekst}</span>
            {p.retkost !== undefined && <small>retkost {p.retkost}{p.noviZivot && ' · novi život!'}</small>}
            {pokusajOznaka(p.ishod) && <small>{pokusajOznaka(p.ishod)}</small>}
            {host?.mozePriznati(p) && <button className="dugme malo priznaj" onClick={() => host.priznaj(p.id)}>Priznaj</button>}
          </li>
        ))}
      </ol>
    </main>
  )
}

function Mesto(p: { igrac: Igrac; ja: boolean; naRedu: boolean; stil: CSSProperties; kuca: string; boom: boolean }) {
  const { igrac: i } = p
  const ispao = !i.uIgri || i.zivoti <= 0
  return (
    <div className={`mesto ${p.naRedu ? 'na-redu' : ''} ${ispao ? 'ispao' : ''} ${p.boom ? 'boom' : ''}`} style={p.stil}>
      {p.kuca && <span className="oblacic">{p.kuca}</span>}
      <Avatar broj={i.avatar} mrtav={ispao || p.boom} />
      <span className="ime">{p.ja ? 'Ti' : i.ime}</span>
      {!i.povezan ? (
        <small>nema veze</small>
      ) : !i.uIgri ? (
        <small>gleda</small>
      ) : (
        <>
          <span className="srca" role="img" aria-label={`Životi: ${i.zivoti}`}>
            {Array.from({ length: Math.max(MAX_ZIVOTA, i.zivoti) }, (_, k) => (
              <svg key={k} viewBox="0 0 24 22" className={k < i.zivoti ? 'puno' : ''}>
                <path d="M12 20C-4 9 4-2 12 5c8-7 16 4 0 15Z" />
              </svg>
            ))}
          </span>
          <span className="bonus" title="Do dodatnog života"><i style={{ width: `${i.bonus}%` }} /></span>
        </>
      )}
    </div>
  )
}
