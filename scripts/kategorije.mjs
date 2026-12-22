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

// ---------- spiskovi sa engleske Wikipedije (CC BY-SA) ----------

const bezOznaka = (s) =>
  s.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/'{2,}/g, '').replace(/{{[^{}]*}}/g, '').trim()
/** Prvi [[Naslov|tekst]] u redu. */
const veza = (s) => {
  const m = s.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/)
  return m && m[1].trim() && { naslov: m[1].trim(), naziv: bezOznaka(m[2] ?? m[1]).replace(/\s*\([^)]*\)$/, '') }
}

function filmovi(t) {
  return t.slice(t.indexOf('{|'), t.indexOf('== Statistics')).split(/\n\|-.*\n/).flatMap((red) => {
    const celija = red.split('||')[0]
    const m = celija.match(/{{sortname\|([^|}]*)\|([^|}]*)([^}]*)}}/i)
    if (m) {
      const naziv = `${m[1]} ${m[2]}`.trim()
      const dab = m[3].match(/dab=([^|}]+)/)?.[1]
      const cilj = m[3].match(/^\|([^|=]+)(?:\||$)/)?.[1]
      return [{ naziv, naslov: cilj ?? (dab ? `${naziv} (${dab})` : naziv) }]
    }
    return veza(celija) ?? []
  })
}

const ligaSampiona = (t) =>
  t.slice(t.indexOf('==Performance=='), t.indexOf('==See also==')).split('\n').flatMap((red) => {
    const m = red.match(/^\|\s*\d+\s*\|\|(.*)/)
    const v = m && veza(m[1])
    return v ? [{ ...v, tezina: Number(bezOznaka(m[1]).match(/\]\]\s*\((\d+)\)/)?.[1] ?? 0) }] : []
  })

const evroliga = (t) =>
  t.slice(t.indexOf('===Finishing positions'), t.indexOf('==Records==')).split(/\n(?=! style="text-align:left"\|)/).slice(1)
    .flatMap((red) => {
      const v = veza(red.split('\n')[0])
      return v ? [{ ...v, tezina: (red.match(/<!-- \d\d–\d\d/g) ?? []).length - (red.match(/Sort\|99/g) ?? []).length }] : []
    })

const pesme = (t) => {
  const sve = t.slice(t.indexOf('== Most-streamed songs =='), t.indexOf('=== Notes ===')).split(/\n\|-.*\n/).flatMap((red) => {
    const m = red.match(/! scope="row"\s*\|(.*)\n([\s\S]*)/)
    const v = m && veza(m[1])
    if (!v) return []
    const izvodjac = veza(m[2])?.naziv
    return [{ naziv: v.naziv, sinonimi: izvodjac ? [`${izvodjac} ${v.naziv}`, `${v.naziv} ${izvodjac}`] : [] }]
  })
  // Ista pesma ume da bude dvaput (dva snimka), a tabela da ima i koji red viška.
  return [...new Map(sve.map((p) => [kljuc(p.naziv), p])).values()].slice(0, 100)
}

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
    id: 'oskar',
    pitanje: 'Film koji je osvojio Oskara',
    napomena: 'Bilo koja kategorija, i počasni Oskari',
    stranica: 'List of Academy Award–winning films',
    parsiraj: filmovi,
  },
  {
    id: 'liga-sampiona',
    pitanje: 'Fudbalski klub koji je igrao u Ligi šampiona',
    napomena: 'Grupna ili ligaška faza, od sezone 1992/93.',
    stranica: 'UEFA Champions League clubs performance comparison',
    parsiraj: ligaSampiona,
  },
  {
    id: 'evroliga',
    pitanje: 'Košarkaški klub koji je igrao u Evroligi',
    napomena: 'Od sezone 1999/2000.',
    stranica: 'EuroLeague',
    parsiraj: evroliga,
  },
  {
    id: 'spotify',
    pitanje: 'Jedna od 100 najslušanijih pesama na Spotify-ju',
    napomena: `Stanje: ${new Date().toLocaleDateString('sr-Latn-RS', { month: 'long', year: 'numeric' })}`,
    stranica: 'List of Spotify streaming records',
    parsiraj: pesme,
  },
  {
    id: 'sirevi',
    pitanje: 'Vrsta sira',
    skrati: true,
    upit: `?t wdt:P279* wd:Q10943. ?i wdt:P31|wdt:P279 ?t; wikibase:sitelinks ?b. FILTER(?b > 2)`,
  },
  {
    id: 'alkoholna-pica',
    pitanje: 'Alkoholno piće',
    napomena: 'Vrsta, koktel ili marka',
    skrati: true,
    upit: [
      `?i wdt:P279+ wd:Q154; wikibase:sitelinks ?b. FILTER(?b > 3)`,
      `VALUES ?t { wd:Q154 wd:Q134768 wd:Q15075508 wd:Q44 wd:Q282 wd:Q56139 wd:Q374 wd:Q281 } ?i wdt:P31 ?t; wikibase:sitelinks ?b. FILTER(?b > 3)`,
    ],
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

// "Asiago PDO" -> "Asiago", "Gouda cheese" -> "Gouda"
const bezSufiksa = (s) => s.replace(/ (PDO|PGI|DOCG?|AOC|cheese|\(DO\))$/i, '').trim()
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
    let naziv = bezPrefiksa(s.nazivi[jezik])
    if (k.skrati) {
      naziv = bezSufiksa(naziv)
      naziv = naziv.charAt(0).toUpperCase() + naziv.slice(1)
      for (const x of [...s.svi]) s.svi.add(bezSufiksa(x))
    }
    const kl = kljuc(naziv)
    if (!kl || /^Q\d+$/.test(naziv) || izbaceni.has(kl) || /(vino|pivo|wine|beer) (u|na|in) /i.test(naziv)) continue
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

async function saWikipedije(k) {
  const r = await fetch(`https://en.wikipedia.org/w/index.php?action=raw&title=${encodeURIComponent(k.stranica)}`, {
    headers: { 'User-Agent': 'category-builder/1.0' },
  })
  if (!r.ok) throw new Error(`Wikipedia ${r.status}`)
  const stavke = k.parsiraj(await r.text())
  // Prevodi i drugi nazivi stižu iz Wikidate, preko naslova članka.
  const poNaslovu = new Map(stavke.filter((s) => s.naslov).map((s) => [s.naslov, s]))
  const naslovi = [...poNaslovu.keys()]
  for (let i = 0; i < naslovi.length; i += 250) {
    const redovi = await sparql(`SELECT ?naslov ?l ?n WHERE {
      VALUES ?naslov { ${naslovi.slice(i, i + 250).map((x) => JSON.stringify(x) + '@en').join(' ')} }
      ?a schema:name ?naslov; schema:isPartOf <https://en.wikipedia.org/>; schema:about ?i.
      ?i wikibase:sitelinks ?n; rdfs:label|skos:altLabel ?l.
      FILTER(LANG(?l) IN (${JEZICI.map((j) => `"${j}"`).join(',')})) }`)
    for (const x of redovi) {
      const s = poNaslovu.get(x.naslov.value)
      s.tezina ??= Number(x.n.value)
      ;(s.sinonimi ??= []).push(ocisti(x.l.value))
    }
  }
  const poKljucu = new Map()
  for (const s of stavke.sort((a, b) => (b.tezina ?? 0) - (a.tezina ?? 0))) {
    const kl = kljuc(s.naziv)
    const cilj = poKljucu.get(kl) ?? { naziv: s.naziv, sinonimi: [], retkost: 0 }
    cilj.sinonimi.push(...(s.sinonimi ?? []))
    const bezClana = s.naziv.replace(/^(The|A|An) /, '')
    if (bezClana !== s.naziv) cilj.sinonimi.push(bezClana)
    const vec = new Set([kl])
    cilj.sinonimi = cilj.sinonimi.filter((x) => kljuc(x).length > 1 && !vec.has(kljuc(x)) && vec.add(kljuc(x)))
    poKljucu.set(kl, cilj)
  }
  return [...poKljucu.values()]
}

async function napravi(k) {
  const stavke = k.spisak ? [] : k.stranica ? await saWikipedije(k) : await izWikidate(k)
  stavke.forEach((s, i) => (s.retkost = Math.round(40 + (55 * i) / Math.max(1, stavke.length - 1))))

  // Bez ručnog spiska poznatih, poznato je ono sa vrha izvora.
  if (!k.spisak && !POZNATI[k.id])
    stavke.forEach((s, i) => {
      s.retkost = Math.round(5 + (90 * i) / Math.max(1, stavke.length - 1))
      if (i < 40) s.poznat = true
    })
  const poznati = k.spisak ?? POZNATI[k.id] ?? []
  const doKraja = k.spisak ? 95 : 35
  const nedostaju = []
  poznati.forEach((red, i) => {
    const [naziv, ...sinonimi] = red.split('|')
    const retkost = Math.round(5 + ((doKraja - 5) * i) / Math.max(1, poznati.length - 1))
    const kl = kljuc(naziv)
    // Isti pojam može u izvoru da stoji pod našim i stranim imenom ("Kamember", "Camembert").
    const moji = new Set([kl, ...sinonimi.map(kljuc)])
    const isti = stavke.filter((x) => !x.poznat && moji.has(kljuc(x.naziv)))
    let s =
      isti.shift() ??
      [...moji].map((m) => stavke.find((x) => !x.poznat && x.sinonimi.some((y) => kljuc(y) === m))).find(Boolean)
    for (const x of isti) {
      s.sinonimi.push(x.naziv, ...x.sinonimi)
      stavke.splice(stavke.indexOf(x), 1)
    }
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
  const { upit, spisak, stranica, parsiraj, skrati, ...meta } = k
  const zaglavlje = JSON.stringify({ ...meta, izvor: spisak ? 'Ručni spisak' : stranica ? `Wikipedia (CC BY-SA 4.0): ${stranica}` : 'Wikidata (CC0) i ručni spisak' }, null, 2).slice(0, -2)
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
