import { useCallback, useEffect, useRef, useState } from 'react'
import type { Stanje } from '../game/tipovi.ts'
import { Gost } from '../net/gost.ts'
import { Host } from '../net/host.ts'
import { noviKod, srediKod, type Veza } from '../net/poruke.ts'
import { Arena } from './Arena.tsx'
import { Avatar, BROJ_AVATARA, NAZIVI } from './Avatar.tsx'
import { Bomba } from './Bomba.tsx'
import { Cekaonica } from './Cekaonica.tsx'
import { Kraj } from './Kraj.tsx'
import { otkljucajZvuk, postaviZvuk, zvukUkljucen } from './zvuk.ts'

const nula = () => 0

// Tajna je po kartici, pa osvežavanje vraća igrača na isto mesto,
// a dve kartice u istom browseru su dva igrača.
function mojaTajna(): string {
  let t = sessionStorage.getItem('bomba-tajna')
  if (!t) {
    t = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('')
    sessionStorage.setItem('bomba-tajna', t)
  }
  return t
}

const kodIzAdrese = () => srediKod(location.hash.slice(1))

export function App() {
  const [ime, setIme] = useState(() => localStorage.getItem('bomba-ime') ?? '')
  const [avatar, setAvatar] = useState(
    () => Number(localStorage.getItem('bomba-avatar') ?? Math.floor(Math.random() * BROJ_AVATARA)),
  )
  const [kod, setKod] = useState(kodIzAdrese)
  const [sesija, setSesija] = useState<Host | Gost | null>(null)
  const [veza, setVeza] = useState<Veza | null>(null)
  const [stanje, setStanje] = useState<Stanje | null>(null)
  const [rok, setRok] = useState(0)
  const [kucanje, setKucanje] = useState({ id: '', tekst: '' })
  const [zvukDa, setZvukDa] = useState(zvukUkljucen)
  const aktivna = useRef<Host | Gost | null>(null)

  const udji = useCallback((uloga: 'host' | 'gost', soba: string, nadimak: string, lik: number) => {
    aktivna.current?.napusti()
    localStorage.setItem('bomba-ime', nadimak)
    localStorage.setItem('bomba-avatar', String(lik))
    sessionStorage.setItem('bomba-soba', JSON.stringify({ uloga, soba, nadimak, lik }))
    history.replaceState(null, '', `#${soba}`)
    setStanje(null)
    let moja: Host | Gost | null = null
    const samoMoja = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => {
      if (!moja || aktivna.current === moja) f(...a)
    }
    const dog = {
      stanje: samoMoja((s: Stanje) => {
        setStanje(s)
        setRok(performance.now() + s.preostalo)
      }),
      kucam: samoMoja((id: string, tekst: string) => setKucanje({ id, tekst })),
      veza: samoMoja(setVeza),
    }
    moja = uloga === 'host' ? new Host(soba, nadimak, lik, dog) : new Gost(soba, nadimak, lik, mojaTajna(), dog)
    aktivna.current = moja
    setSesija(moja)
  }, [])

  const izadji = useCallback(() => {
    aktivna.current?.napusti()
    aktivna.current = null
    sessionStorage.removeItem('bomba-soba')
    history.replaceState(null, '', location.pathname + location.search)
    setSesija(null)
    setStanje(null)
    setVeza(null)
    setKod('')
  }, [])

  // Posle osvežavanja stranice vrati se u istu sobu.
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem('bomba-soba') ?? 'null')
      if (s?.nadimak && s.soba === kodIzAdrese()) udji(s.uloga, s.soba, s.nadimak, s.lik)
    } catch {
      sessionStorage.removeItem('bomba-soba')
    }
    const promena = () => !aktivna.current && setKod(kodIzAdrese())
    addEventListener('hashchange', promena)
    addEventListener('pointerdown', otkljucajZvuk)
    addEventListener('keydown', otkljucajZvuk)
    return () => {
      removeEventListener('hashchange', promena)
      removeEventListener('pointerdown', otkljucajZvuk)
      removeEventListener('keydown', otkljucajZvuk)
      aktivna.current?.napusti()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ako domaćin zatvori karticu, partija nestaje svima.
  const domacin = sesija instanceof Host ? sesija : null
  useEffect(() => {
    if (!domacin) return
    const upozori = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', upozori)
    return () => removeEventListener('beforeunload', upozori)
  }, [domacin])

  const mojId = veza?.s === 'spojeno' ? veza.mojId : null
  const poslednjiId = useRef<string | null>(null)
  if (mojId) poslednjiId.current = mojId
  const ja = mojId ?? poslednjiId.current

  const gornja = (
    <header className="traka">
      {sesija && stanje ? (
        <button className="dugme malo" onClick={() => (!domacin || confirm('Ako izađeš, soba se zatvara svima. Izlaziš?')) && izadji()}>
          Izađi
        </button>
      ) : (
        <span />
      )}
      {sesija && stanje && <span className="kod-traka">Soba {sesija.kod}</span>}
      <button
        className="dugme malo"
        aria-pressed={zvukDa}
        onClick={() => {
          postaviZvuk(!zvukDa)
          setZvukDa(!zvukDa)
        }}
      >
        Zvuk: {zvukDa ? 'da' : 'ne'}
      </button>
    </header>
  )

  if (sesija && stanje && ja && veza?.s !== 'greska') {
    return (
      <div className="strana">
        {gornja}
        {veza?.s === 'prekid' && <p className="obavest" role="status">Veza je pukla, vraćam te u igru…</p>}
        {stanje.faza === 'cekaonica' ? (
          <Cekaonica stanje={stanje} ja={ja} kod={sesija.kod} host={domacin} />
        ) : stanje.faza === 'kraj' ? (
          <Kraj stanje={stanje} ja={ja} host={domacin} />
        ) : (
          <Arena stanje={stanje} rok={rok} ja={ja} sesija={sesija} host={domacin} kucanje={kucanje} />
        )}
      </div>
    )
  }

  const nadimak = ime.trim()
  const ceka = sesija !== null && veza?.s !== 'greska'
  return (
    <div className="strana">
      {gornja}
      <main className="pocetna">
        <div className="naslov">
          <div className="naslov-bomba"><Bomba napredak={nula} zapaljena /></div>
          <h1>BOMBA</h1>
          <p>Reci odgovor i baci je dalje pre nego što eksplodira.</p>
        </div>
        <form
          className="karta"
          onSubmit={(e) => {
            e.preventDefault()
            if (!nadimak || ceka) return
            if (kod.length === 5) udji('gost', kod, nadimak, avatar)
            else if (!kod) udji('host', noviKod(), nadimak, avatar)
          }}
        >
          {veza?.s === 'greska' && <p className="greska" role="alert">{veza.poruka}</p>}
          <label className="polje">
            Tvoje ime
            <input value={ime} maxLength={14} onChange={(e) => setIme(e.target.value)} autoComplete="nickname" placeholder="npr. Mile" />
          </label>
          <fieldset className="likovi">
            <legend>Tvoj lik</legend>
            {NAZIVI.map((naziv, i) => (
              <label key={naziv} title={naziv}>
                <input type="radio" name="lik" aria-label={naziv} checked={avatar === i} onChange={() => setAvatar(i)} />
                <Avatar broj={i} />
              </label>
            ))}
          </fieldset>
          <label className="polje">
            Kod sobe, ako ga imaš
            <input
              className="unos-koda" value={kod} onChange={(e) => setKod(srediKod(e.target.value))}
              placeholder="ABCDE" autoCapitalize="characters" autoComplete="off" spellCheck={false}
            />
          </label>
          <button className="dugme glavno" disabled={!nadimak || ceka || (kod.length > 0 && kod.length < 5)}>
            {ceka ? 'Povezujem…' : kod ? 'Uđi u sobu' : 'Napravi sobu'}
          </button>
        </form>
      </main>
    </div>
  )
}
