export interface Odgovor {
  naziv: string
  sinonimi: string[]
  /** 5 = svi ga znaju, 95 = skoro niko. */
  retkost: number
  poznat?: boolean
}

export interface Kategorija {
  id: string
  pitanje: string
  napomena?: string
  /** Kod ljudi priznaje i samo prezime, ako je jedinstveno na spisku. */
  prezime?: boolean
  odgovori: Odgovor[]
}

export interface Podesavanja {
  sekunde: number
  zivoti: number
}

export interface Igrac {
  id: string
  ime: string
  avatar: number
  zivoti: number
  /** Popunjenost do dodatnog života, 0-100. */
  bonus: number
  povezan: boolean
  uIgri: boolean
  pobede: number
}

export type Ishod = 'tacno' | 'priznato' | 'netacno' | 'ponovljeno' | 'neprecizno'

export interface Pokusaj {
  id: number
  igracId: string
  tekst: string
  ishod: Ishod
  retkost?: number
  noviZivot?: boolean
}

export type Faza = 'cekaonica' | 'odbrojavanje' | 'potez' | 'eksplozija' | 'kraj'

/** Sve što igrači vide. Host ga šalje svima posle svake promene. */
export interface Stanje {
  faza: Faza
  igraci: Igrac[]
  hostId: string
  podesavanja: Podesavanja
  runda: number
  pitanje: string
  napomena?: string
  naPotezu: string | null
  /** Trajanje tekuće faze i koliko je ostalo u trenutku slanja (ms). */
  trajanje: number
  preostalo: number
  pauza: boolean
  pokusaji: Pokusaj[]
  iskorisceno: number
  /** Ko je izgubio život u eksploziji i šta se moglo reći. */
  pogodjen: string | null
  primeri: string[]
  pobednik: string | null
}

export const MAX_IGRACA = 8
export const MAX_ZIVOTA = 3
