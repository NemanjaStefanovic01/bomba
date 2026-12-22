import type { Stanje } from '../game/tipovi.ts'

export type OdKlijenta =
  | { t: 'zdravo'; tajna: string; ime: string; avatar: number }
  | { t: 'odgovor'; tekst: string }
  | { t: 'kucam'; tekst: string }
  | { t: 'odlazim' }
  | { t: 'puls' }

export type OdHosta =
  | { t: 'dobrodosao'; id: string }
  | { t: 'stanje'; stanje: Stanje }
  | { t: 'kucam'; id: string; tekst: string }
  | { t: 'odbijen'; razlog: 'puno' | 'izbacen' }

/** Ono što ekran dobija, isto i kod hosta i kod gosta. */
export interface Dogadjaji {
  stanje(s: Stanje): void
  kucam(id: string, tekst: string): void
  veza(v: Veza): void
}

export type Veza =
  | { s: 'povezivanje' }
  | { s: 'spojeno'; mojId: string }
  | { s: 'prekid' }
  | { s: 'greska'; poruka: string }

export interface Sesija {
  odgovori(tekst: string): void
  kucam(tekst: string): void
  napusti(): void
}

export const PULS_MS = 2000
export const TISINA_MS = 9000

const PREFIKS = 'bomba-balkan-v1-'
export const peerId = (kod: string) => PREFIKS + kod

// Bez znakova koji se lako pomešaju (0/O, 1/I/L).
const SLOVA = 'ABCDEFGHJKMNPRSTUVZ23456789'
export function noviKod(): string {
  const b = crypto.getRandomValues(new Uint8Array(5))
  return Array.from(b, (x) => SLOVA[x % SLOVA.length]).join('')
}
export const srediKod = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
