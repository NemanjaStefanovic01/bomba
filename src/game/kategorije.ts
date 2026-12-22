import type { Kategorija } from './tipovi.ts'

// Svaki JSON u src/kategorije automatski ulazi u igru.
const moduli = import.meta.glob<Kategorija>('../kategorije/*.json', { eager: true, import: 'default' })
export const KATEGORIJE = Object.values(moduli)
