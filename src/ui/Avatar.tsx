const BOJE = ['#ff7a59', '#58c4a7', '#6fa8ff', '#f48fc0', '#b18cf0', '#9bd14b', '#ffffff', '#e0a36a']
export const BROJ_AVATARA = BOJE.length
export const NAZIVI = ['Šajkača', 'Naočare', 'Slušalice', 'Marama', 'Kruna', 'Čuperak', 'Kuvar', 'Šešir']

const INK = '#1d1a26'
const dodatak = [
  <path key="0" d="M10 25 14 11 32 18 50 11 54 25Z" fill="#5d6b4a" />,
  <g key="1" fill="#fff"><circle cx="23" cy="35" r="9" /><circle cx="42" cy="35" r="9" /><path d="M31 34h3" /></g>,
  <g key="2" fill="#e5301f"><path d="M10 36C8 4 56 4 54 36" fill="none" /><rect x="4" y="30" width="10" height="18" rx="5" /><rect x="50" y="30" width="10" height="18" rx="5" /></g>,
  <path key="3" d="M9 28C12 4 52 4 55 28 42 20 22 20 9 28Zm43-2 9 12-13-6Z" fill="#e5301f" />,
  <path key="4" d="M13 24 10 5l12 9L32 3l10 11 12-9-3 19Z" fill="#ffc928" />,
  <path key="5" d="M20 17C16 6 28 8 29 3c5 3 4 7 5 8 3-3 8-2 9-5 3 6-1 9 0 12Z" fill="#1d1a26" />,
  <path key="6" d="M16 25v-8C4 14 12 0 22 5c4-7 17-7 20 0 11-4 18 9 6 12v8Z" fill="#f2efe6" />,
  <path key="7" d="M4 25h56M16 24V9h32v15Z" fill="#7a4a24" />,
]

export function Avatar({ broj, mrtav = false }: { broj: number; mrtav?: boolean }) {
  const n = Math.abs(Math.trunc(broj)) % BOJE.length
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <g stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="32" cy="37" r="23" fill={BOJE[n]} />
        {dodatak[n]}
        {mrtav ? (
          <path d="m19 32 7 7m0-7-7 7m19-7 7 7m0-7-7 7M25 51q7-6 14 0" fill="none" />
        ) : (
          <>
            <path d="M23 34v3M42 34v3" strokeWidth="6" />
            <path d="M25 47q8 6 15 0" fill="none" />
          </>
        )}
      </g>
    </svg>
  )
}
