import { Peer, type DataConnection } from 'peerjs'
import { Igra, type ZaPregled } from '../game/igra.ts'
import { KATEGORIJE } from '../game/kategorije.ts'
import type { Podesavanja, Pokusaj } from '../game/tipovi.ts'
import {
  peerId, PULS_MS, TISINA_MS,
  type Dogadjaji, type OdHosta, type OdKlijenta, type Sesija,
} from './poruke.ts'

interface Gost {
  veza: DataConnection
  id: string
  tajna: string
  cuoSam: number
}

const HOST_ID = 'host'

/** Browser domaćina: vrti igru i šalje stanje svim gostima. */
export class Host implements Sesija {
  private igra = new Igra(KATEGORIJE, HOST_ID)
  private peer: Peer | null = null
  private gosti = new Map<string, Gost>()
  private idPoTajni = new Map<string, string>()
  private izbaceni = new Set<string>()
  private brojac = 0
  private sat: ReturnType<typeof setInterval>
  private poslednjiPuls = 0
  private ugasen = false

  constructor(readonly kod: string, ime: string, avatar: number, private dog: Dogadjaji) {
    this.igra.dodaj(HOST_ID, ime, avatar)
    this.sat = setInterval(() => this.otkucaj(), 100)
    this.otvori(0)
  }

  private otvori(pokusaj: number) {
    if (this.ugasen) return
    this.dog.veza({ s: 'povezivanje' })
    const peer = new Peer(peerId(this.kod))
    this.peer = peer
    peer.on('open', () => {
      this.dog.veza({ s: 'spojeno', mojId: HOST_ID })
      this.objavi()
    })
    peer.on('connection', (v) => this.primi(v))
    // Pad veze sa posrednikom ne prekida partiju, ali bez njega niko nov ne ulazi.
    peer.on('disconnected', () => {
      if (!this.ugasen && !peer.destroyed) setTimeout(() => !this.ugasen && !peer.destroyed && peer.reconnect(), 2000)
    })
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && pokusaj < 8) {
        // Posle osvežavanja stranice posrednik još drži stari ID.
        peer.destroy()
        setTimeout(() => this.otvori(pokusaj + 1), 2500)
      } else if (!peer.open && !this.gosti.size) {
        this.dog.veza({ s: 'greska', poruka: 'Soba ne može da se otvori. Proveri internet i pokušaj ponovo.' })
      }
    })
  }

  private primi(veza: DataConnection) {
    let gost: Gost | null = null
    veza.on('data', (sirovo) => {
      const p = sirovo as OdKlijenta
      if (!p || typeof p !== 'object') return
      const sada = Date.now()
      if (gost) gost.cuoSam = sada

      if (p.t === 'zdravo' && !gost) {
        if (typeof p.tajna !== 'string' || p.tajna.length < 8) return veza.close()
        if (this.izbaceni.has(p.tajna)) return this.odbij(veza, 'izbacen')
        const id = this.idPoTajni.get(p.tajna) ?? `g${++this.brojac}`
        if (!this.igra.dodaj(id, String(p.ime ?? ''), Number(p.avatar) || 0)) return this.odbij(veza, 'puno')
        this.idPoTajni.set(p.tajna, id)
        const stari = this.gosti.get(id)
        gost = { veza, id, tajna: p.tajna, cuoSam: sada }
        this.gosti.set(id, gost)
        stari?.veza.close()
        this.salji(veza, { t: 'dobrodosao', id })
        this.objavi()
      } else if (!gost) {
        return
      } else if (p.t === 'odgovor' && typeof p.tekst === 'string') {
        this.igra.odgovori(gost.id, p.tekst, sada)
        this.objavi()
      } else if (p.t === 'kucam' && typeof p.tekst === 'string') {
        this.javiKucanje(gost.id, p.tekst.slice(0, 60))
      } else if (p.t === 'odlazim') {
        this.gosti.delete(gost.id)
        this.igra.ukloni(gost.id, sada)
        this.objavi()
      }
    })
    veza.on('close', () => gost && this.izgubljen(gost))
    veza.on('error', () => gost && this.izgubljen(gost))
  }

  private odbij(veza: DataConnection, razlog: 'puno' | 'izbacen') {
    this.salji(veza, { t: 'odbijen', razlog })
    setTimeout(() => veza.close(), 500)
  }

  private izgubljen(gost: Gost) {
    if (this.gosti.get(gost.id) !== gost) return
    this.gosti.delete(gost.id)
    this.igra.odsutan(gost.id, Date.now())
    this.objavi()
  }

  private otkucaj() {
    const sada = Date.now()
    for (const g of [...this.gosti.values()]) {
      if (sada - g.cuoSam > TISINA_MS) {
        this.izgubljen(g)
        g.veza.close()
      }
    }
    if (this.igra.otkucaj(sada) || sada - this.poslednjiPuls > PULS_MS) this.objavi()
  }

  private objavi() {
    if (this.ugasen) return
    const sada = Date.now()
    this.poslednjiPuls = sada
    const stanje = this.igra.stanje(sada)
    for (const g of this.gosti.values()) this.salji(g.veza, { t: 'stanje', stanje })
    this.dog.stanje(stanje)
  }

  private javiKucanje(id: string, tekst: string) {
    for (const g of this.gosti.values()) if (g.id !== id) this.salji(g.veza, { t: 'kucam', id, tekst })
    if (id !== HOST_ID) this.dog.kucam(id, tekst)
  }

  private salji(veza: DataConnection, p: OdHosta) {
    if (veza.open) veza.send(p)
  }

  // ---------- radnje domaćina ----------

  odgovori(tekst: string) {
    this.igra.odgovori(HOST_ID, tekst, Date.now())
    this.objavi()
  }
  kucam(tekst: string) {
    this.javiKucanje(HOST_ID, tekst)
  }
  pocni() {
    this.igra.pocni(Date.now())
    this.objavi()
  }
  podesi(p: Partial<Podesavanja>) {
    this.igra.podesi(p)
    this.objavi()
  }
  priznaj(id: number) {
    this.igra.priznaj(id, Date.now())
    this.objavi()
  }
  mozePriznati = (p: Pokusaj) => this.igra.mozePriznati(p)
  dalje() {
    this.igra.dalje(Date.now())
    this.objavi()
  }
  uCekaonicu() {
    this.igra.uCekaonicu()
    this.objavi()
  }
  izbaci(id: string) {
    const g = this.gosti.get(id)
    if (g) {
      this.izbaceni.add(g.tajna)
      this.gosti.delete(id)
      this.odbij(g.veza, 'izbacen')
    }
    this.igra.ukloni(id, Date.now())
    this.objavi()
  }
  get zaPregled(): readonly ZaPregled[] {
    return this.igra.pregled
  }

  napusti() {
    this.ugasen = true
    clearInterval(this.sat)
    this.peer?.destroy()
  }
}
