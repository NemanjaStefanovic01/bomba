import { beforeEach, describe, expect, it } from 'vitest'
import { Igra } from '../src/game/igra.ts'
import type { Kategorija } from '../src/game/tipovi.ts'

const kategorija = (id: string): Kategorija => ({
  id, pitanje: id,
  odgovori: [
    ['Dunav', 5], ['Sava', 5], ['Mlava', 80], ['Vlasina', 90], ['Pek', 90], ['Drina', 10],
  ].map(([naziv, retkost]) => ({ naziv: naziv as string, sinonimi: [], retkost: retkost as number })),
})

let igra: Igra
let t: number
const s = () => igra.stanje(t)
/** Pomera sat kao pravi interval od 100 ms. */
const prodji = (ms: number) => {
  for (const kraj = t + ms; t < kraj; ) igra.otkucaj((t += 100))
}
const zivoti = (id: string) => s().igraci.find((i) => i.id === id)!.zivoti
const doPoteza = () => { while (s().faza !== 'potez') prodji(100) }
const doEksplozije = () => { while (s().faza !== 'eksplozija') prodji(100) }

beforeEach(() => {
  t = 1000
  igra = new Igra([kategorija('a'), kategorija('b')], 'A', () => 0)
  for (const id of ['A', 'B', 'C']) igra.dodaj(id, id, 0)
  igra.otkucaj(t)
  igra.pocni(t)
  doPoteza()
})

describe('igra', () => {
  it('ne počinje sa jednim igračem i prima najviše osam', () => {
    const nova = new Igra([kategorija('a')], 'A')
    nova.dodaj('A', 'A', 0)
    expect(nova.pocni(0)).toBe(false)
    for (let i = 0; i < 7; i++) expect(nova.dodaj(`x${i}`, 'Mile', 0)).toBe(true)
    expect(nova.dodaj('y', 'Mile', 0)).toBe(false)
    expect(new Set(nova.stanje(0).igraci.map((i) => i.ime)).size).toBe(8)
  })

  it('tačan odgovor baca bombu dalje, a ponovljen i tuđ ne', () => {
    expect(s().naPotezu).toBe('A')
    igra.odgovori('B', 'Sava', t)
    expect(s().naPotezu).toBe('A')
    igra.odgovori('A', 'dunav', t)
    expect(s().naPotezu).toBe('B')
    igra.odgovori('B', 'Dunav', t)
    expect(s().naPotezu).toBe('B')
    expect(s().pokusaji.at(-1)!.ishod).toBe('ponovljeno')
  })

  it('istek vremena oduzima život i počinje novu kategoriju kod sledećeg', () => {
    const pre = s().pitanje
    doEksplozije()
    expect(zivoti('A')).toBe(1)
    expect(s().primeri).toHaveLength(3)
    doPoteza()
    expect(s().naPotezu).toBe('B')
    expect(s().pitanje).not.toBe(pre)
  })

  it('retki odgovori donose dodatni život, najviše do tri', () => {
    igra.odgovori('A', 'Mlava', t)
    igra.odgovori('B', 'Dunav', t)
    igra.odgovori('C', 'Sava', t)
    igra.odgovori('A', 'Vlasina', t)
    expect(zivoti('A')).toBe(3)
    expect(zivoti('B')).toBe(2)
    expect(s().pokusaji.at(-1)!.noviZivot).toBe(true)
  })

  it('domaćin priznaje odgovor tokom poteza', () => {
    igra.odgovori('A', 'Bela reka', t)
    expect(s().naPotezu).toBe('A')
    igra.priznaj(s().pokusaji.at(-1)!.id, t)
    expect(s().naPotezu).toBe('B')
    igra.odgovori('B', 'bela reka', t)
    expect(s().pokusaji.at(-1)!.ishod).toBe('ponovljeno')
    expect(igra.pregled).toEqual([expect.objectContaining({ odgovor: 'Bela reka', priznato: true })])
  })

  it('priznavanje posle eksplozije vraća život, ali samo jednom', () => {
    igra.odgovori('A', 'Bela reka', t)
    igra.odgovori('A', 'Crna reka', t)
    doEksplozije()
    const [p, q] = s().pokusaji
    igra.priznaj(p!.id, t)
    igra.priznaj(q!.id, t)
    expect(zivoti('A')).toBe(2)
  })

  it('partija ima pobednika', () => {
    while (s().faza !== 'kraj') prodji(500)
    expect(s().igraci.filter((i) => i.zivoti > 0)).toHaveLength(1)
    expect(s().igraci.find((i) => i.id === s().pobednik)!.pobede).toBe(1)
  })

  it('priznat odgovor vraća igrača koji je upravo ispao', () => {
    igra.ukloni('C', t)
    while (zivoti('A') > 1) prodji(100)
    doPoteza()
    while (s().naPotezu !== 'A') { doEksplozije(); doPoteza() }
    igra.odgovori('A', 'Bela reka', t)
    doEksplozije()
    expect(zivoti('A')).toBe(0)
    igra.priznaj(s().pokusaji.at(-1)!.id, t)
    igra.dalje(t)
    expect(s().faza).toBe('odbrojavanje')
    expect(zivoti('A')).toBe(1)
  })

  it('odsutan igrač se preskače, vraća se na mesto, a posle 30 s ispada', () => {
    igra.odsutan('A', t)
    expect(s().naPotezu).toBe('B')
    igra.dodaj('A', 'A', 0)
    expect(zivoti('A')).toBe(2)
    igra.odsutan('C', t)
    prodji(31_000)
    expect(s().igraci.map((i) => i.id)).toEqual(['A', 'B'])
  })

  it('sat stoji dok je prisutan samo jedan igrač, pa on pobeđuje', () => {
    igra.odsutan('B', t)
    igra.odsutan('C', t)
    prodji(25_000)
    expect(s().pauza).toBe(true)
    expect(zivoti('A')).toBe(2)
    prodji(6000)
    expect(s().faza).toBe('kraj')
    expect(s().pobednik).toBe('A')
  })

  it('ko uđe usred partije gleda do sledeće', () => {
    igra.dodaj('D', 'D', 0)
    igra.odgovori('A', 'Dunav', t)
    igra.odgovori('B', 'Sava', t)
    igra.odgovori('C', 'Drina', t)
    expect(s().naPotezu).toBe('A')
  })
})
