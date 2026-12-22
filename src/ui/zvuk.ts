// Svi zvuci se prave u browseru, bez audio fajlova.
let ctx: AudioContext | null = null
let ukljucen = localStorage.getItem('bomba-zvuk') !== 'ne'

export const zvukUkljucen = () => ukljucen
export function postaviZvuk(da: boolean) {
  ukljucen = da
  localStorage.setItem('bomba-zvuk', da ? 'da' : 'ne')
}

/** Browser dozvoljava zvuk tek posle klika ili tastera. */
export function otkljucajZvuk() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

function ton(f: number, trajanje: number, jacina: number, tip: OscillatorType = 'square', doF = f, kasni = 0) {
  if (!ukljucen || !ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + kasni
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = tip
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(doF, t + trajanje)
  g.gain.setValueAtTime(jacina, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + trajanje)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + trajanje)
}

export const zvuk = {
  kucaj: (hitno: boolean) => ton(hitno ? 1250 : 850, 0.05, 0.05),
  bacanje: () => ton(260, 0.22, 0.12, 'sine', 760),
  greska: () => ton(190, 0.18, 0.09, 'sawtooth', 110),
  /** Tri uzlazna zvona, jača od ostalih zvukova da se čuju i kad ne gledaš u ekran. */
  tvojPotez: () =>
    [784, 988, 1319].forEach((f, i) => {
      ton(f, i === 2 ? 0.5 : 0.18, 0.28, 'triangle', f, i * 0.11)
      ton(f * 2, i === 2 ? 0.35 : 0.12, 0.09, 'sine', f * 2, i * 0.11)
    }),
  zivot: () => [523, 659, 784, 1047].forEach((f, i) => ton(f, 0.16, 0.1, 'triangle', f, i * 0.08)),
  pobeda: () => [392, 523, 659, 784, 659, 1047].forEach((f, i) => ton(f, 0.22, 0.12, 'triangle', f, i * 0.13)),
  eksplozija() {
    if (!ukljucen || !ctx || ctx.state !== 'running') return
    const n = ctx.sampleRate
    const b = ctx.createBuffer(1, n, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3
    const s = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const g = ctx.createGain()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2400, ctx.currentTime)
    filter.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.9)
    g.gain.value = 0.55
    s.buffer = b
    s.connect(filter).connect(g).connect(ctx.destination)
    s.start()
    ton(130, 0.7, 0.35, 'sine', 32)
  },
}
