// Svodi odgovor na ključ u kojem su isti: latinica i ćirilica, sa kvačicama
// i bez njih, đ/dj, ekavica i ijekavica.

const CIR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'đ', е: 'e', ж: 'ž', з: 'z', и: 'i', ј: 'j', к: 'k',
  л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'ć', у: 'u',
  ф: 'f', х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š', ѓ: 'đ', ќ: 'ć', ѕ: 'dz', й: 'j', ѐ: 'e', ѝ: 'i',
}

export function cirilicaULatinicu(s: string): string {
  return s.replace(/[\u0400-\u045f]/g, (z) => {
    const malo = z.toLowerCase()
    const lat = CIR[malo] ?? z
    return z === malo ? lat : lat.charAt(0).toUpperCase() + lat.slice(1)
  })
}

export function kljuc(s: string): string {
  return cirilicaULatinicu(s)
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' i ')
    .replace(/dj/g, 'd')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i')
    .replace(/x/g, 'ks')
    .replace(/q/g, 'k')
    .replace(/ije/g, 'e')
    .replace(/([bcdfghklmnpstvz])je/g, '$1e')
    .replace(/[^a-z0-9]+/g, '')
}

/** Rastojanje sa zamenom susednih slova (Damerau-Levenshtein, OSA). */
export function rastojanje(a: string, b: string, granica: number): number {
  if (Math.abs(a.length - b.length) > granica) return granica + 1
  let pp: number[] = []
  let p = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const red = [i]
    let najmanje = i
    for (let j = 1; j <= b.length; j++) {
      const cena = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(p[j]! + 1, red[j - 1]! + 1, p[j - 1]! + cena)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2]! + 1)
      red[j] = v
      if (v < najmanje) najmanje = v
    }
    if (najmanje > granica) return granica + 1
    pp = p
    p = red
  }
  return p[b.length]!
}

export function dozvoljenoGresaka(duzina: number): number {
  if (duzina < 5) return 0
  return duzina < 10 ? 1 : 2
}
