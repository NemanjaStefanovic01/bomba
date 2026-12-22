import { dozvoljenoGresaka, kljuc, rastojanje } from './tekst.ts'
import type { Kategorija, Odgovor } from './tipovi.ts'

export type Rezultat =
  | { vrsta: 'tacno'; odgovor: Odgovor }
  | { vrsta: 'netacno' }
  | { vrsta: 'neprecizno' }

export interface Indeks {
  kategorija: Kategorija
  tacni: Map<string, Odgovor>
  sinonimi: Map<string, Odgovor | null>
}

/** null u mapi sinonima znači da taj oblik odgovara većem broju odgovora. */
export function napraviIndeks(kategorija: Kategorija): Indeks {
  const tacni = new Map<string, Odgovor>()
  const sinonimi = new Map<string, Odgovor | null>()
  for (const o of kategorija.odgovori) tacni.set(kljuc(o.naziv), o)

  const dodaj = (mapa: Map<string, Odgovor | null>, k: string, o: Odgovor) => {
    if (k.length < 2 || tacni.has(k)) return
    const ima = mapa.get(k)
    mapa.set(k, ima === undefined || ima === o ? o : null)
  }
  for (const o of kategorija.odgovori) for (const s of o.sinonimi) dodaj(sinonimi, kljuc(s), o)

  if (kategorija.prezime) {
    const prezimena = new Map<string, Odgovor[]>()
    for (const o of kategorija.odgovori) {
      const delovi = o.naziv.split(/\s+/)
      if (delovi.length < 2) continue
      const k = kljuc(delovi.slice(1).join(' '))
      if (k.length < 3 || tacni.has(k) || sinonimi.has(k)) continue
      prezimena.set(k, [...(prezimena.get(k) ?? []), o])
    }
    for (const [k, ljudi] of prezimena) {
      // Ako je samo jedan od njih opšte poznat, na njega se i misli.
      const poznati = ljudi.filter((o) => o.poznat)
      sinonimi.set(k, ljudi.length === 1 ? ljudi[0]! : poznati.length === 1 ? poznati[0]! : null)
    }
  }
  return { kategorija, tacni, sinonimi }
}

export function proveri(indeks: Indeks, unos: string): Rezultat {
  const k = kljuc(unos)
  if (!k) return { vrsta: 'netacno' }
  const tacan = indeks.tacni.get(k)
  if (tacan) return { vrsta: 'tacno', odgovor: tacan }
  const sinonim = indeks.sinonimi.get(k)
  if (sinonim) return { vrsta: 'tacno', odgovor: sinonim }
  if (sinonim === null) return { vrsta: 'neprecizno' }

  // Sitne greške: prvo slovo mora da se slaže, a najbliži odgovor da bude jedini.
  let najbolje = Infinity
  let kandidati = new Set<Odgovor | null>()
  const probaj = (kandidat: string, o: Odgovor | null) => {
    if (kandidat[0] !== k[0]) return
    const granica = dozvoljenoGresaka(Math.min(kandidat.length, k.length))
    if (!granica) return
    const r = rastojanje(k, kandidat, granica)
    if (r > granica || r > najbolje) return
    if (r < najbolje) {
      najbolje = r
      kandidati = new Set()
    }
    kandidati.add(o)
  }
  indeks.tacni.forEach((o, x) => probaj(x, o))
  indeks.sinonimi.forEach((o, x) => probaj(x, o))
  if (!kandidati.size) return { vrsta: 'netacno' }
  const [prvi] = kandidati
  return kandidati.size === 1 && prvi ? { vrsta: 'tacno', odgovor: prvi } : { vrsta: 'neprecizno' }
}
