import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

/** Używa przeglądarki z systemu, jeśli jest; inaczej tej z `npx playwright install chromium`. */
export function launch(options = {}) {
  const path = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium'
  return chromium.launch({ ...options, ...(existsSync(path) ? { executablePath: path } : {}) })
}
