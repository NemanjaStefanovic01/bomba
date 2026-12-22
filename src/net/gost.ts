import { Peer, type DataConnection } from 'peerjs'
import {
  peerId, PULS_MS, TISINA_MS,
  type Dogadjaji, type OdHosta, type OdKlijenta, type Sesija,
} from './poruke.ts'

const MAX_POKUSAJA = 8

/** Igrač koji je ušao preko linka. Sam se vraća u partiju ako veza pukne. */
export class Gost implements Sesija {
  private peer: Peer | null = null
  private veza: DataConnection | null = null
  private sat: ReturnType<typeof setInterval>
  private cuoSam = 0
  private pokusaj = 0
  private bioUnutra = false
  private gotovo = false
  private cekaPonovo: ReturnType<typeof setTimeout> | undefined

  constructor(
    readonly kod: string,
    private ime: string,
    private avatar: number,
    private tajna: string,
    private dog: Dogadjaji,
  ) {
    this.sat = setInterval(() => {
      if (!this.veza?.open) return
      this.salji({ t: 'puls' })
      if (Date.now() - this.cuoSam > TISINA_MS) this.ponovo()
    }, PULS_MS)
    this.povezi()
  }

  private povezi() {
    if (this.gotovo) return
    this.dog.veza(this.bioUnutra ? { s: 'prekid' } : { s: 'povezivanje' })
    const peer = new Peer()
    this.peer = peer
    // Ako se kanal ne otvori na vreme (npr. stroga mreža), probaj iznova.
    const rok = setTimeout(() => this.peer === peer && this.ponovo(), 12_000)
    peer.on('open', () => {
      const veza = peer.connect(peerId(this.kod), { reliable: true })
      this.veza = veza
      veza.on('open', () => {
        clearTimeout(rok)
        this.cuoSam = Date.now()
        this.salji({ t: 'zdravo', tajna: this.tajna, ime: this.ime, avatar: this.avatar })
      })
      veza.on('data', (p) => this.primi(p as OdHosta))
      veza.on('close', () => this.peer === peer && this.ponovo())
    })
    peer.on('error', (e) => {
      clearTimeout(rok)
      if (this.peer !== peer) return
      if (e.type === 'peer-unavailable' && !this.bioUnutra && this.pokusaj >= 1)
        return this.kraj('Soba ne postoji ili ju je domaćin zatvorio.')
      this.ponovo()
    })
  }

  private primi(p: OdHosta) {
    this.cuoSam = Date.now()
    if (p.t === 'dobrodosao') {
      this.pokusaj = 0
      this.bioUnutra = true
      this.dog.veza({ s: 'spojeno', mojId: p.id })
    } else if (p.t === 'stanje') this.dog.stanje(p.stanje)
    else if (p.t === 'kucam') this.dog.kucam(p.id, p.tekst)
    else if (p.t === 'odbijen')
      this.kraj(p.razlog === 'puno' ? 'Soba je puna, staje najviše 8 igrača.' : 'Domaćin te je izbacio iz sobe.')
  }

  private ponovo() {
    if (this.gotovo) return
    this.zatvoriPeer()
    if (++this.pokusaj > MAX_POKUSAJA) {
      return this.kraj(
        this.bioUnutra
          ? 'Veza sa domaćinom je prekinuta.'
          : 'Ne mogu da se povežem sa domaćinom. Probajte da jedan od vas promeni mrežu, npr. sa mobilnog interneta na WiFi.',
      )
    }
    this.dog.veza(this.bioUnutra ? { s: 'prekid' } : { s: 'povezivanje' })
    clearTimeout(this.cekaPonovo)
    this.cekaPonovo = setTimeout(() => this.povezi(), Math.min(4000, 700 * this.pokusaj))
  }

  private kraj(poruka: string) {
    this.ugasi()
    this.dog.veza({ s: 'greska', poruka })
  }

  private zatvoriPeer() {
    const p = this.peer
    this.peer = null
    this.veza = null
    p?.destroy()
  }

  private ugasi() {
    this.gotovo = true
    clearInterval(this.sat)
    clearTimeout(this.cekaPonovo)
    this.zatvoriPeer()
  }

  private salji(p: OdKlijenta) {
    if (this.veza?.open) this.veza.send(p)
  }

  odgovori(tekst: string) {
    this.salji({ t: 'odgovor', tekst })
  }
  kucam(tekst: string) {
    this.salji({ t: 'kucam', tekst })
  }
  napusti() {
    this.salji({ t: 'odlazim' })
    this.gotovo = true
    clearInterval(this.sat)
    // Kratko sačekaj da poruka ode pre gašenja.
    setTimeout(() => this.ugasi(), 200)
  }
}
