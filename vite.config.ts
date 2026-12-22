import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relativna putanja: radi na korisnik.github.io/bilo-koji-repo/ bez podešavanja.
export default defineConfig({ base: './', plugins: [react()] })
