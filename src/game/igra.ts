import { kljuc } from './tekst.ts'
import { napraviIndeks, proveri, type Indeks } from './provera.ts'
import {
  MAX_IGRACA,
  MAX_ZIVOTA,
  type Faza,
  type Igrac,
  type Kategorija,
  type Podesavanja,
  type Pokusaj,
  type Stanje,
} from './tipovi.ts'

const ODBROJAVANJE = 3500
const EKSPLOZIJA = 7000
/** Koliko zbir retkosti treba za dodatni život. */
const ZA_ZIVOT = 160
const RETKOST_PRIZNATOG = 50
const NAJKRACI_POTEZ = 6000
const ODSUTAN_ISPADA = 30_000

export interface ZaPregled {
  kategorija: string
  odgovor: string
  priznato: boolean
}

/**
 * Cela logika igre, bez mreže i bez browsera. Vreme dolazi spolja (`sada`),
 * pa isti kod može da radi kod hosta ili na pravom serveru.
 */
export class Igra {
  private faza: Faza = 'cekaonica'
  private igraci: Igrac[] = []
  private odsutanOd = new Map<string, number>()
  private podesavanja: Podesavanja = { sekunde: 20, zivoti: 2 }
  private runda = 0
  private spil: Kategorija[] = []
  private indeks: Indeks | null = null
  private iskorisceno = new Set<string>()
  private naPotezu: string | null = null
  private trajanje = 0
  private rok = 0
  private poslednjiOtkucaj = 0
  private pauza = false
  private pokusaji: Pokusaj[] = []
  private brojac = 0
  private potezOd = 0
  private pogodjen: string | null = null
  private primeri: string[] = []
  private pobednik: string | null = null
  readonly pregled: ZaPregled[] = []

  constructor(
    private kategorije: Kategorija[],
    private hostId: string,
    private slucajno: () => number = Math.random,
  ) {}

  // ---------- igrači ----------

  dodaj(id: string, ime: string, avatar: number): boolean {
    const postoji = this.nadji(id)
    if (postoji) {
      postoji.povezan = true
      this.odsutanOd.delete(id)
      return true
    }
    if (this.igraci.length >= MAX_IGRACA) return false
    // Likova ima koliko i mesta, pa svako dobija svog.
    avatar = Math.abs(Math.trunc(avatar)) % MAX_IGRACA
    while (this.igraci.some((i) => i.avatar === avatar)) avatar = (avatar + 1) % MAX_IGRACA
    this.igraci.push({
      id, ime: this.slobodnoIme(ime), avatar,
      zivoti: 0, bonus: 0, povezan: true, uIgri: false, pobede: 0,
    })
    return true
  }

  odsutan(id: string, sada: number) {
    const igrac = this.nadji(id)
    if (!igrac) return
    if (!igrac.uIgri || this.faza === 'cekaonica' || this.faza === 'kraj') return this.ukloni(id, sada)
    igrac.povezan = false
    this.odsutanOd.set(id, sada)
    if (this.faza === 'potez' && this.naPotezu === id && this.aktivni().length > 0) this.sledeciPotez(sada)
  }

  ukloni(id: string, sada: number) {
    const bioNaPotezu = this.faza === 'potez' && this.naPotezu === id
    const sledeci = this.sledeciOd(id)
    this.igraci = this.igraci.filter((i) => i.id !== id)
    this.odsutanOd.delete(id)
    if (!this.uToku()) return
    if (this.zivi().length < 2) return this.zavrsi()
    if (bioNaPotezu && sledeci) this.pocniPotez(sledeci, sada)
  }

  // ---------- tok igre ----------

  podesi(p: Partial<Podesavanja>) {
    if (this.faza !== 'cekaonica' && this.faza !== 'kraj') return
    if (p.sekunde && p.sekunde >= 8 && p.sekunde <= 40) this.podesavanja.sekunde = p.sekunde
    if (p.zivoti && p.zivoti >= 1 && p.zivoti <= MAX_ZIVOTA) this.podesavanja.zivoti = p.zivoti
  }

  pocni(sada: number): boolean {
    if (this.uToku() || this.aktivniUSobi().length < 2) return false
    for (const i of this.igraci) {
      i.uIgri = i.povezan
      i.zivoti = i.povezan ? this.podesavanja.zivoti : 0
      i.bonus = 0
    }
    this.runda = 0
    this.pobednik = null
    const ucesnici = this.zivi()
    this.novaRunda(ucesnici[Math.floor(this.slucajno() * ucesnici.length)]!.id, sada)
    return true
  }

  uCekaonicu() {
    this.faza = 'cekaonica'
    this.naPotezu = null
    this.pokusaji = []
    this.igraci = this.igraci.filter((i) => i.povezan)
    for (const i of this.igraci) i.uIgri = false
  }

  odgovori(id: string, tekst: string, sada: number) {
    if (this.faza !== 'potez' || this.naPotezu !== id || !this.indeks || sada >= this.rok) return
    const unos = tekst.trim().slice(0, 60)
    if (!kljuc(unos)) return
    const r = proveri(this.indeks, unos)
    if (r.vrsta !== 'tacno') {
      this.zabelezi({ igracId: id, tekst: unos, ishod: r.vrsta })
      return
    }
    const kl = kljuc(r.odgovor.naziv)
    if (this.iskorisceno.has(kl)) {
      this.zabelezi({ igracId: id, tekst: r.odgovor.naziv, ishod: 'ponovljeno' })
      return
    }
    this.iskorisceno.add(kl)
    this.zabelezi({
      igracId: id, tekst: r.odgovor.naziv, ishod: 'tacno', retkost: r.odgovor.retkost,
      noviZivot: this.dodajBonus(id, r.odgovor.retkost),
    })
    this.sledeciPotez(sada)
  }

  /** Može li host još da prizna ovaj odgovor. */
  mozePriznati(p: Pokusaj): boolean {
    if (p.id < this.potezOd || (p.ishod !== 'netacno' && p.ishod !== 'neprecizno')) return false
    if (this.faza === 'potez') return p.igracId === this.naPotezu
    return this.faza === 'eksplozija' && p.igracId === this.pogodjen
  }

  /** Host priznaje odgovor koji spisak nema. Posle eksplozije vraća izgubljeni život. */
  priznaj(pokusajId: number, sada: number) {
    const p = this.pokusaji.find((x) => x.id === pokusajId)
    if (!p || !this.mozePriznati(p)) return
    const kl = kljuc(p.tekst)
    if (this.iskorisceno.has(kl)) return
    this.iskorisceno.add(kl)
    this.indeks?.tacni.set(kl, { naziv: p.tekst, sinonimi: [], retkost: RETKOST_PRIZNATOG })
    p.ishod = 'priznato'
    p.retkost = RETKOST_PRIZNATOG
    const zapis = this.pregled.find((z) => z.odgovor === p.tekst && z.kategorija === this.indeks?.kategorija.id)
    if (zapis) zapis.priznato = true

    if (this.faza === 'eksplozija') {
      const igrac = this.nadji(p.igracId)
      if (igrac) igrac.zivoti++
      this.pogodjen = null
      p.noviZivot = this.dodajBonus(p.igracId, RETKOST_PRIZNATOG)
      return
    }
    p.noviZivot = this.dodajBonus(p.igracId, RETKOST_PRIZNATOG)
    this.sledeciPotez(sada)
  }

  /** Host preskače pauzu posle eksplozije. */
  dalje(sada: number) {
    if (this.faza === 'eksplozija') this.posleEksplozije(sada)
  }

  /** Zove se nekoliko puta u sekundi. Vraća true ako se stanje promenilo. */
  otkucaj(sada: number): boolean {
    const proslo = sada - this.poslednjiOtkucaj
    this.poslednjiOtkucaj = sada
    if (!this.uToku()) return false

    for (const [id, od] of this.odsutanOd) {
      if (sada - od > ODSUTAN_ISPADA) {
        this.ukloni(id, sada)
        return true
      }
    }
    // Bez bar dva prisutna igrača sat stoji dok se neko ne vrati ili ne ispadne.
    const pauza = this.aktivni().length < 2 && this.faza !== 'eksplozija'
    const promena = pauza !== this.pauza
    this.pauza = pauza
    if (pauza) {
      this.rok += proslo
      return promena
    }
    if (sada < this.rok) return promena

    if (this.faza === 'odbrojavanje') this.pocniPotez(this.naPotezu!, sada)
    else if (this.faza === 'potez') this.eksplodiraj(sada)
    else this.posleEksplozije(sada)
    return true
  }

  stanje(sada: number): Stanje {
    return {
      faza: this.faza,
      igraci: this.igraci.map((i) => ({ ...i })),
      hostId: this.hostId,
      podesavanja: { ...this.podesavanja },
      runda: this.runda,
      pitanje: this.indeks?.kategorija.pitanje ?? '',
      napomena: this.indeks?.kategorija.napomena,
      naPotezu: this.naPotezu,
      trajanje: this.trajanje,
      preostalo: Math.max(0, this.rok - sada),
      pauza: this.pauza,
      pokusaji: this.pokusaji.slice(-12).map((p) => ({ ...p })),
      iskorisceno: this.iskorisceno.size,
      pogodjen: this.pogodjen,
      primeri: this.primeri,
      pobednik: this.pobednik,
    }
  }

  // ---------- pomoćno ----------

  private nadji = (id: string) => this.igraci.find((i) => i.id === id)
  private zivi = () => this.igraci.filter((i) => i.uIgri && i.zivoti > 0)
  private aktivni = () => this.zivi().filter((i) => i.povezan)
  private aktivniUSobi = () => this.igraci.filter((i) => i.povezan)
  private uToku = () => this.faza !== 'cekaonica' && this.faza !== 'kraj'

  private slobodnoIme(ime: string): string {
    const osnova = ime.trim().slice(0, 14) || 'Igrač'
    let kandidat = osnova
    for (let n = 2; this.igraci.some((i) => i.ime.toLowerCase() === kandidat.toLowerCase()); n++)
      kandidat = `${osnova} ${n}`
    return kandidat
  }

  private zabelezi(p: Omit<Pokusaj, 'id'>) {
    this.pokusaji.push({ id: ++this.brojac, ...p })
    if ((p.ishod === 'netacno' || p.ishod === 'neprecizno') && this.indeks) {
      const kategorija = this.indeks.kategorija.id
      if (!this.pregled.some((z) => z.kategorija === kategorija && z.odgovor === p.tekst))
        this.pregled.push({ kategorija, odgovor: p.tekst, priznato: false })
    }
  }

  private dodajBonus(id: string, retkost: number): boolean {
    const igrac = this.nadji(id)
    if (!igrac) return false
    igrac.bonus += Math.round((retkost / ZA_ZIVOT) * 100)
    if (igrac.bonus < 100) return false
    if (igrac.zivoti >= MAX_ZIVOTA) {
      igrac.bonus = 99
      return false
    }
    igrac.bonus -= 100
    igrac.zivoti++
    return true
  }

  /** Sledeći živ i prisutan igrač u krugu, ne računajući zadatog osim ako je jedini. */
  private sledeciOd(id: string): string | null {
    const od = this.igraci.findIndex((i) => i.id === id)
    for (let k = 1; k <= this.igraci.length; k++) {
      const i = this.igraci[(od + k) % this.igraci.length]!
      if (i.uIgri && i.zivoti > 0 && i.povezan) return i.id
    }
    return null
  }

  private sledeciPotez(sada: number) {
    const sledeci = this.sledeciOd(this.naPotezu!)
    if (sledeci) this.pocniPotez(sledeci, sada)
  }

  private novaRunda(prvi: string, sada: number) {
    if (!this.spil.length) {
      const poslednja = this.indeks?.kategorija
      this.spil = [...this.kategorije]
      for (let i = this.spil.length - 1; i > 0; i--) {
        const j = Math.floor(this.slucajno() * (i + 1))
        ;[this.spil[i], this.spil[j]] = [this.spil[j]!, this.spil[i]!]
      }
      // Ista kategorija ne ide dvaput zaredom kad se špil ponovo promeša.
      if (this.spil.length > 1 && this.spil.at(-1) === poslednja) this.spil.unshift(this.spil.pop()!)
    }
    this.runda++
    this.indeks = napraviIndeks(this.spil.pop()!)
    this.iskorisceno.clear()
    this.pokusaji = []
    this.pogodjen = null
    this.primeri = []
    this.naPotezu = prvi
    this.postaviFazu('odbrojavanje', ODBROJAVANJE, sada)
  }

  private pocniPotez(id: string, sada: number) {
    this.naPotezu = id
    this.potezOd = this.brojac + 1
    // Svaki tačan odgovor u rundi skraćuje fitilj za 4%.
    const trajanje = this.podesavanja.sekunde * 1000 * 0.96 ** this.iskorisceno.size
    this.postaviFazu('potez', Math.max(NAJKRACI_POTEZ, Math.round(trajanje)), sada)
  }

  private eksplodiraj(sada: number) {
    const igrac = this.nadji(this.naPotezu!)
    if (igrac) igrac.zivoti--
    this.pogodjen = this.naPotezu
    const slobodni = this.indeks!.kategorija.odgovori.filter((o) => !this.iskorisceno.has(kljuc(o.naziv)))
    const poznati = slobodni.filter((o) => o.poznat)
    const izvor = poznati.length >= 3 ? poznati : slobodni
    this.primeri = izvor
      .map((o) => [this.slucajno(), o.naziv] as const)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 3)
      .map((x) => x[1])
    this.postaviFazu('eksplozija', EKSPLOZIJA, sada)
  }

  private posleEksplozije(sada: number) {
    if (this.zivi().length < 2) return this.zavrsi()
    const sledeci = this.sledeciOd(this.naPotezu!) ?? this.zivi()[0]!.id
    this.novaRunda(sledeci, sada)
  }

  private zavrsi() {
    const pobednik = this.zivi()[0]
    if (pobednik) pobednik.pobede++
    this.pobednik = pobednik?.id ?? null
    this.naPotezu = null
    this.pauza = false
    this.faza = 'kraj'
  }

  private postaviFazu(faza: Faza, trajanje: number, sada: number) {
    this.faza = faza
    this.trajanje = trajanje
    this.rok = sada + trajanje
  }
}
