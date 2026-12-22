import { useEffect, useRef } from 'react'

const FITILJ = 'M112 48C116 20 136 12 152 26c10 9 20 4 24-8'

/** `napredak` vraća 0-1, koliko je fitilj izgoreo. Čita se u svakom kadru. */
export function Bomba({ napredak, zapaljena }: { napredak: () => number; zapaljena: boolean }) {
  const koren = useRef<SVGSVGElement>(null)
  const fitilj = useRef<SVGPathElement>(null)
  const varnica = useRef<SVGGElement>(null)

  useEffect(() => {
    const mirno = matchMedia('(prefers-reduced-motion: reduce)').matches
    const duzina = fitilj.current!.getTotalLength()
    let id = 0
    const kadar = () => {
      const p = zapaljena ? napredak() : 0
      const svg = koren.current!
      const trese = mirno || p < 0.45 ? 0 : (p - 0.45) * 9
      const dx = (Math.random() - 0.5) * trese
      const dy = (Math.random() - 0.5) * trese
      svg.style.setProperty('--p', p.toFixed(3))
      svg.style.transform = `translate(${dx}px, ${dy}px) scale(${0.75 + p ** 1.6 * 1.2})`
      svg.dataset.lice = p > 0.75 ? 'panika' : p > 0.42 ? 'nervoza' : 'mir'
      const ostalo = duzina * (1 - p * 0.92)
      fitilj.current!.style.strokeDasharray = `${ostalo} ${duzina}`
      const t = fitilj.current!.getPointAtLength(ostalo)
      const s = zapaljena ? 0.85 + (mirno ? 0 : Math.random() * 0.4) : 0
      varnica.current!.setAttribute('transform', `translate(${t.x} ${t.y}) scale(${s})`)
      id = requestAnimationFrame(kadar)
    }
    kadar()
    return () => cancelAnimationFrame(id)
  }, [napredak, zapaljena])

  return (
    <svg ref={koren} className="bomba" viewBox="0 0 200 200" aria-hidden="true">
      <path ref={fitilj} d={FITILJ} fill="none" stroke="#8a5a2b" strokeWidth="9" strokeLinecap="round" />
      <rect x="88" y="42" width="38" height="24" rx="5" transform="rotate(14 107 54)" className="bomba-grlo" />
      <circle cx="96" cy="122" r="66" className="bomba-telo" />
      <path d="M52 104c4-16 14-26 28-31" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="9" strokeLinecap="round" />
      <g className="oci">
        <circle cx="74" cy="122" r="15" fill="#fff" />
        <circle cx="118" cy="122" r="15" fill="#fff" />
        <circle cx="76" cy="123" r="6" className="zenica" />
        <circle cx="116" cy="123" r="6" className="zenica" />
      </g>
      <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round">
        <path className="usta mir" d="M84 152q12 9 24 0" />
        <path className="usta nervoza" d="M80 155l8-5 8 5 8-5 8 5" />
        <ellipse className="usta panika" cx="96" cy="158" rx="12" ry="9" fill="#5c0d10" />
      </g>
      <g ref={varnica}>
        <path d="m0-20 5 12 13-6-6 13 12 5-13 4 5 13-12-7-5 12-4-13-14 5 7-12-12-5 13-4-5-13 12 7Z" fill="#ff5a1f" />
        <circle r="7" fill="#fff3b0" />
      </g>
    </svg>
  )
}

export function Eksplozija() {
  return (
    <svg className="eksplozija" viewBox="-100 -100 200 200" aria-hidden="true">
      <path className="prasak spolja" d="M0 -98L15 -62L41 -79L42 -48L66 -46L60 -23L97 -12L64 8L83 32L53 36L53 60L30 57L23 95L-0 64L-21 87L-30 57L-53 60L-53 36L-92 35L-64 8L-89 -11L-60 -23L-66 -46L-42 -48L-46 -87L-15 -62Z" />
      <path className="prasak unutra" d="M0 -70L14 -48L36 -55L38 -33L56 -26L49 -7L69 10L45 21L50 43L27 42L17 59L0 50L-20 67L-27 42L-50 43L-45 21L-61 9L-49 -7L-64 -29L-38 -33L-36 -55L-14 -48Z" />
      <text y="11" textAnchor="middle">BUM!</text>
    </svg>
  )
}
