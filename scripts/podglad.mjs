// Wersja próbna w jednym pliku: dist-podglad/index.html
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const out = 'dist-podglad'
await build({ mode: 'podglad', logLevel: 'error', build: { outDir: out, emptyOutDir: true, copyPublicDir: false } })
const read = (path) => readFileSync(`${out}/${path}`, 'utf8')
let html = read('index.html'), script = ''
html = html
  .replace(/\s*<link rel="(icon|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, f) => `<style>${read(f)}</style>`)
  .replace(/\s*<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, f) => { script = read(f).replace(/<\/script/gi, '<\\/script'); return '' })
  .replace('</title>', () => '</title>\n    <meta name="claude:search" content="Lontra to aplikacja do nauki włoskiego dla osób mówiących po polsku. Codzienna sesja około 15 minut łączy słownictwo, gramatykę i mówienie. Ma 10 lekcji, powtórki w odstępach, tryb jasny i ciemny oraz ilustrację wydry na rzece. Italian learning app, flashcards, spaced repetition.">')
  .replace('</body>', () => `  <script type="module">${script}</script>\n  </body>`)
rmSync(`${out}/assets`, { recursive: true })
writeFileSync(`${out}/index.html`, html)
console.log(`Gotowe: ${out}/index.html (${Math.round(html.length / 1024)} KB)`)
