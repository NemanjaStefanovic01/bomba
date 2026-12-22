// Pravi JSON fajlove kategorija iz Wikidate (CC0).
//   npm run kategorije            -> sve kategorije
//   npm run kategorije -- reke    -> samo jedna
// Retkost: ručni spisak poznatih (poznati.mjs) dobija 5-35 po redosledu, a svi
// ostali 40-95 prema tome na koliko jezika postoji članak.
import { writeFile } from 'node:fs/promises'
import { cirilicaULatinicu, kljuc } from '../src/game/tekst.ts'
import { BIH, EVROPA, IZBACI, POZNATI } from './poznati.mjs'

const EX_YU = 'wd:Q403 wd:Q224 wd:Q225 wd:Q236 wd:Q221 wd:Q215'
const YU = 'wd:Q36704 wd:Q83286 wd:Q37024'
const BEND = 'wd:Q215380 wd:Q5741069 wd:Q2088357 wd:Q9212979 wd:Q641066 wd:Q216337 wd:Q56816954'
// Bar jedan članak na nekoj od domaćih Wikipedija.
const DOMACI = `VALUES ?w { <https://sr.wikipedia.org/> <https://hr.wikipedia.org/> <https://bs.wikipedia.org/> <https://sh.wikipedia.org/> }
  ?clanak schema:about ?i; schema:isPartOf ?w.`

const KATEGORIJE = [
  {
    id: 'evropske-drzave',
    pitanje: 'Država koja je bar delom u Evropi',
    napomena: 'Članice UN i Vatikan',
    spisak: EVROPA,
  },
  {
    id: 'glavni-gradovi',
    pitanje: 'Glavni grad bilo koje države na svetu',
    upit: `?d wdt:P463 wd:Q1065; wdt:P31 wd:Q3624078; wdt:P36 ?i.`,
  },
  {
    id: 'srbija-opstine',
    pitanje: 'Grad ili opština u Srbiji',
    upit: `VALUES ?t { wd:Q783930 wd:Q37800986 } ?i wdt:P31/wdt:P279* ?t; wdt:P17 wd:Q403.`,
  },
  {
    id: 'hrvatska-gradovi',
    pitanje: 'Grad u Hrvatskoj',
    upit: `?i wdt:P31 wd:Q15105893.`,
  },
  {
    id: 'bih-opstine',
    pitanje: 'Grad ili opština u Bosni i Hercegovini',
    spisak: BIH,
  },
  {
    id: 'reke',
    pitanje: 'Reka koja teče kroz neku državu bivše Jugoslavije',
    upit: `VALUES ?d { ${EX_YU} } ?i wdt:P17 ?d; wdt:P31 ?t. VALUES ?t { wd:Q4022 wd:Q47521 wd:Q55659167 } ${DOMACI}`,
  },
  {
    id: 'jugoslovenski-filmovi',
    pitanje: 'Jugoslovenski film',
    upit: `VALUES ?d { wd:Q36704 wd:Q83286 } ?i wdt:P495 ?d; wdt:P31 wd:Q11424. ${DOMACI}`,
  },
  {
    id: 'pevaci',
    pitanje: 'Pevač ili pevačica sa prostora bivše Jugoslavije',
    prezime: true,
    upit: `VALUES ?d { ${EX_YU} ${YU} } ?i wdt:P27 ?d; wdt:P106 ?z. VALUES ?z { wd:Q177220 wd:Q488205 wd:Q2252262 } ${DOMACI}`,
  },
  {
    id: 'bendovi',
    pitanje: 'Bend ili muzička grupa iz bivše Jugoslavije',
    // Drugi upit ide preko mesta nastanka; bez "None" Wikidata ga ne završi na vreme.
    upit: [
      `VALUES ?d { ${EX_YU} ${YU} } ?i wdt:P495 ?d; wdt:P31 ?t. VALUES ?t { ${BEND} } ${DOMACI}`,
      `hint:Query hint:optimizer "None". VALUES ?t { ${BEND} } ?i wdt:P31 ?t. ?i wdt:P740 ?m. ?m wdt:P17 ?d. VALUES ?d { ${EX_YU} ${YU} }`,
    ],
  },
  {
    id: 'reprezentativci',
    pitanje: 'Fudbaler koji je igrao za Jugoslaviju ili neku reprezentaciju bivše Jugoslavije',
    prezime: true,
    upit: `VALUES ?r { wd:Q182740 wd:Q134479 wd:Q181190 wd:Q189018 wd:Q188568 wd:Q172221 wd:Q188363 wd:Q1131732 } ?i wdt:P54 ?r; wdt:P31 wd:Q5; wdt:P21 wd:Q6581097. ${DOMACI}`,
  },
]

const cekaj = (ms) => new Promise((r) => setTimeout(r, ms))
async function sparql(upit) {
  for (let pokusaj = 0; pokusaj < 4; pokusaj++) {
    const r = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: {
        'User-Agent': 'category-builder/1.0',
        Accept: 'application/sparql-results+json',
        'Content-Type': 'application/sparql-query',
      },
      body: upit,
      signal: AbortSignal.timeout(70_000),
    })
    if (r.ok) return (await r.json()).results.bindings
    await cekaj(1000 * (Number(r.headers.get('retry-after')) || 5))
  }
  throw new Error('Wikidata ne odgovara')
}

const JEZICI = ['sr-el', 'sr-latn', 'sr', 'sr-ec', 'sr-cyrl', 'sh', 'bs', 'hr', 'mk', 'sl', 'mul', 'en']
// Naziv za prikaz; mk/sl/en su tek rezerva.
const ZA_PRIKAZ = ['sr-el', 'sr-latn', 'sr', 'sr-ec', 'sr-cyrl', 'sh', 'bs', 'hr', 'mul', 'sl', 'en']
const ocisti = (s) => cirilicaULatinicu(s).replace(/\s*\([^)]*\)/g, '').trim()

const bezPrefiksa = (s) => s.replace(/^(Opština|Općina|Grad|Gradska opština) (?=[A-ZČĆŠĐŽ])/i, '').trim()

async function izWikidate(k) {
  const clanovi = []
  for (const upit of [k.upit].flat())
    clanovi.push(
      ...(await sparql(`SELECT ?i (SAMPLE(?s) AS ?n) WHERE { ${upit} ?i wikibase:sitelinks ?s. } GROUP BY ?i`)),
    )
  const stavke = new Map(
    clanovi.map((b) => [b.i.value.split('/').pop(), { n: Number(b.n.value), nazivi: {}, svi: new Set() }]),
  )
  const ids = [...stavke.keys()]
  for (let i = 0; i < ids.length; i += 400) {
    const redovi = await sparql(`SELECT ?i ?p ?l WHERE {
      VALUES ?i { ${ids.slice(i, i + 400).map((x) => 'wd:' + x).join(' ')} }
      VALUES ?p { rdfs:label skos:altLabel }
      ?i ?p ?l. FILTER(LANG(?l) IN (${JEZICI.map((j) => `"${j}"`).join(',')})) }`)
    for (const r of redovi) {
      const s = stavke.get(r.i.value.split('/').pop())
      const tekst = ocisti(r.l.value)
      if (!tekst) continue
      if (r.p.value.endsWith('#label')) s.nazivi[r.l['xml:lang']] = tekst
      s.svi.add(tekst)
    }
  }

  const poKljucu = new Map()
  const izbaceni = new Set((IZBACI[k.id] ?? []).map(kljuc))
  for (const s of [...stavke.values()].sort((a, b) => b.n - a.n)) {
    const jezik = ZA_PRIKAZ.find((j) => s.nazivi[j])
    if (!jezik) continue
    const naziv = bezPrefiksa(s.nazivi[jezik])
    const kl = kljuc(naziv)
    if (!kl || /^Q\d+$/.test(naziv) || izbaceni.has(kl)) continue
    const cilj = poKljucu.get(kl) ?? { naziv, sinonimi: [], retkost: 0 }
    const vec = new Set([kl, ...cilj.sinonimi.map(kljuc)])
    for (const x of s.svi) {
      const kratko = bezPrefiksa(x)
      const kx = kljuc(kratko)
      if (kx.length < 2 || vec.has(kx)) continue
      vec.add(kx)
      cilj.sinonimi.push(kratko)
    }
    poKljucu.set(kl, cilj)
  }
  return [...poKljucu.values()]
}

async function napravi(k) {
  const stavke = k.spisak ? [] : await izWikidate(k)
  stavke.forEach((s, i) => (s.retkost = Math.round(40 + (55 * i) / Math.max(1, stavke.length - 1))))

  const poznati = k.spisak ?? POZNATI[k.id] ?? []
  const doKraja = k.spisak ? 95 : 35
  const nedostaju = []
  poznati.forEach((red, i) => {
    const [naziv, ...sinonimi] = red.split('|')
    const retkost = Math.round(5 + ((doKraja - 5) * i) / Math.max(1, poznati.length - 1))
    const kl = kljuc(naziv)
    let s =
      stavke.find((x) => kljuc(x.naziv) === kl) ?? stavke.find((x) => x.sinonimi.some((y) => kljuc(y) === kl))
    if (!s) {
      s = { naziv, sinonimi: [], retkost }
      stavke.push(s)
      if (!k.spisak) nedostaju.push(naziv)
    }
    if (kljuc(s.naziv) !== kl) s.sinonimi.push(s.naziv)
    s.naziv = naziv
    s.retkost = retkost
    s.poznat = true
    const vec = new Set([kl])
    s.sinonimi = [...sinonimi, ...s.sinonimi].filter((x) => !vec.has(kljuc(x)) && vec.add(kljuc(x)))
  })
  if (nedostaju.length) console.warn(`${k.id}: nema u Wikidati, dodato ručno -> ${nedostaju.join(', ')}`)
  const odgovori = stavke.sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr-Latn'))
  const { upit, spisak, ...meta } = k
  const zaglavlje = JSON.stringify({ ...meta, izvor: spisak ? 'Ručni spisak' : 'Wikidata (CC0) i ručni spisak' }, null, 2).slice(0, -2)
  await writeFile(
    new URL(`../src/kategorije/${k.id}.json`, import.meta.url),
    `${zaglavlje},\n  "odgovori": [\n${odgovori.map((o) => '    ' + JSON.stringify(o)).join(',\n')}\n  ]\n}\n`,
  )
  console.log(`${k.id}: ${odgovori.length}`)
}

const samo = process.argv.slice(2)
const red = KATEGORIJE.filter((k) => !samo.length || samo.includes(k.id))
await Promise.all(
  [0, 1, 2].map(async () => {
    for (let k; (k = red.shift()); ) await napravi(k).catch((e) => console.error(`${k.id}: GREŠKA ${e.message}`))
  }),
)
