import { describe, expect, it } from 'vitest'
import { KATEGORIJE } from '../src/game/kategorije.ts'
import { napraviIndeks, proveri } from '../src/game/provera.ts'
import { kljuc } from '../src/game/tekst.ts'

const indeks = (id: string) => napraviIndeks(KATEGORIJE.find((k) => k.id === id)!)
const nadji = (id: string, unos: string) => {
  const r = proveri(indeks(id), unos)
  return r.vrsta === 'tacno' ? r.odgovor.naziv : r.vrsta
}

describe('prepoznavanje odgovora', () => {
  it.each([
    ['evropske-drzave', 'Немачка', 'Nemačka'],
    ['evropske-drzave', 'njemacka', 'Nemačka'],
    ['evropske-drzave', 'NEMACKA', 'Nemačka'],
    ['evropske-drzave', 'svajcraska', 'Švajcarska'],
    ['evropske-drzave', 'bih', 'Bosna i Hercegovina'],
    ['evropske-drzave', 'austrija', 'Austrija'],
    ['evropske-drzave', 'australija', 'netacno'],
    ['evropske-drzave', 'iran', 'netacno'],
    ['evropske-drzave', 'japan', 'netacno'],
    ['glavni-gradovi', 'Бeograd', 'Beograd'],
    ['glavni-gradovi', 'pariz', 'Pariz'],
    ['glavni-gradovi', 'njujork', 'netacno'],
    ['glavni-gradovi', 'istanbul', 'netacno'],
    ['srbija-opstine', 'cacak', 'Čačak'],
    ['srbija-opstine', 'Arandjelovac', 'Aranđelovac'],
    ['srbija-opstine', 'Арандјеловац', 'Aranđelovac'],
    ['srbija-opstine', 'indija', 'Inđija'],
    ['srbija-opstine', 'sarajevo', 'netacno'],
    ['hrvatska-gradovi', 'rijeka', 'Rijeka'],
    ['bih-opstine', 'siroki brijeg', 'Široki Brijeg'],
    ['bih-opstine', 'mostar', 'Mostar'],
    ['reke', 'drina', 'Drina'],
    ['reke', 'velika morava', 'Morava'],
    ['reke', 'amazon', 'netacno'],
    ['pevaci', 'balasevic', 'Đorđe Balašević'],
    ['pevaci', 'djordje balasevic', 'Đorđe Balašević'],
    ['pevaci', 'Цеца', 'Ceca'],
    ['pevaci', 'madonna', 'netacno'],
    ['bendovi', 'riblja corba', 'Riblja čorba'],
    ['bendovi', 'sars', 'S.A.R.S.'],
    ['bendovi', 'metallica', 'netacno'],
    ['oskar', 'kum', 'The Godfather'],
    ['oskar', 'Гладијатор', 'Gladiator'],
    ['oskar', 'sindlerova lista', "Schindler's List"],
    ['oskar', 'maratonci', 'netacno'],
    ['liga-sampiona', 'zvezda', 'Crvena zvezda'],
    ['liga-sampiona', 'milan', 'Milan'],
    ['liga-sampiona', 'inter', 'Inter Milan'],
    ['liga-sampiona', 'mancester siti', 'Manchester City'],
    ['liga-sampiona', 'radnicki nis', 'netacno'],
    ['evroliga', 'partizan', 'Partizan'],
    ['evroliga', 'makabi', 'Maccabi Tel Aviv'],
    ['evroliga', 'lakers', 'netacno'],
    ['spotify', 'blinding lights', 'Blinding Lights'],
    ['spotify', 'the weeknd blinding lights', 'Blinding Lights'],
    ['spotify', 'despacito 2', 'netacno'],
    ['sirevi', 'mozzarella', 'Mocarela'],
    ['sirevi', 'camembert', 'Kamember'],
    ['sirevi', 'kačkavalj', 'Kačkavalj'],
    ['sirevi', 'sunka', 'netacno'],
    ['alkoholna-pica', 'sljivovica', 'Šljivovica'],
    ['alkoholna-pica', 'mojito', 'Mohito'],
    ['alkoholna-pica', 'виски', 'Viski'],
    ['alkoholna-pica', 'koka kola', 'netacno'],
    ['alkoholna-pica', 'voda', 'netacno'],
  ])('%s: %s -> %s', (kat, unos, ocekivano) => expect(nadji(kat, unos)).toBe(ocekivano))

  it('ćirilica, kvačice, đ/dj i ijekavica daju isti ključ', () => {
    expect(kljuc('Ђурђевдан')).toBe(kljuc('Djurdjevdan'))
    expect(kljuc('mlijeko')).toBe(kljuc('mleko'))
    expect(kljuc('Hljeb')).toBe(kljuc('hleb'))
  })
})

describe('kategorije', () => {
  it('ima ih četrnaest', () => expect(KATEGORIJE).toHaveLength(14))
  it.each(KATEGORIJE.map((k) => [k.id, k] as const))('%s je ispravna', (_, k) => {
    expect(k.odgovori.length).toBeGreaterThanOrEqual(50)
    const i = napraviIndeks(k)
    expect(i.tacni.size).toBe(k.odgovori.length)
    for (const o of k.odgovori) {
      expect(o.retkost).toBeGreaterThanOrEqual(5)
      expect(o.retkost).toBeLessThanOrEqual(95)
      const r = proveri(i, o.naziv)
      expect(r.vrsta === 'tacno' && r.odgovor.naziv).toBe(o.naziv)
    }
  })
})
