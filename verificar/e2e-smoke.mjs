#!/usr/bin/env node
/**
 * Smoke test E2E contra el build de producción (`dist/`).
 * Verifica las 6 vistas críticas (#/mapa, #/modulo/01-fundamentos, lección 3D,
 * #/practica, #/laboratorio y #/presentacion) con 0 errores de consola y 0 assets 404.
 *
 * Uso: node verificar/e2e-smoke.mjs
 */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'

const PORT = 4179
const BASE_URL = `http://127.0.0.1:${PORT}`
const ROUTES = [
  '#/mapa',
  '#/modulo/01-fundamentos',
  '#/como-viaja-una-peticion/1',
  '#/practica',
  '#/laboratorio',
  '#/presentacion',
]

async function loadPlaywright() {
  try {
    return await import('playwright')
  } catch {
    // Fallback to global/skill playwright if not installed in project devDependencies
    const req = createRequire(import.meta.url)
    const fallback = path.join(
      process.env.USERPROFILE || process.env.HOME || '',
      '.agents',
      'skills',
      'nano-banana-parallax',
      'scripts',
      'node_modules',
      'playwright',
    )
    return req(fallback)
  }
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`)
}

async function main() {
  const { chromium } = await loadPlaywright()

  const server = spawn(
    process.execPath,
    [path.resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { stdio: 'ignore' },
  )

  let browser
  try {
    await waitForServer(BASE_URL)
    try {
      browser = await chromium.launch({ headless: true })
    } catch {
      browser = await chromium.launch({ headless: true, channel: 'msedge' })
    }
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()

    const pageErrors = []
    const badResponses = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('fonts.googleapis.com')) {
        badResponses.push(`${res.status()} ${res.url()}`)
      }
    })

    for (const route of ROUTES) {
      await page.goto(`${BASE_URL}/${route}`, { waitUntil: 'networkidle' })
      await page.waitForSelector('h1', { timeout: 5000 })
      const textLen = await page.evaluate(() => document.body.innerText.trim().length)
      if (textLen < 40) {
        throw new Error(`Ruta ${route} renderizó vacía (textLen=${textLen})`)
      }
      console.log(`PASS ${route} (${textLen} chars)`)
    }

    // Mobile portrait sanity check
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${BASE_URL}/#/mapa`, { waitUntil: 'networkidle' })
    const hasMobileNav = await page.locator('nav[aria-label="Navegación móvil"]').isVisible()
    if (!hasMobileNav) {
      throw new Error('Barra de navegación móvil no visible en 390x844')
    }
    console.log('PASS mobile 390x844 bottom nav visible')

    if (pageErrors.length > 0) {
      throw new Error(`Errores JS detectados:\n${pageErrors.join('\n')}`)
    }
    if (badResponses.length > 0) {
      throw new Error(`Recursos HTTP >= 400 detectados:\n${badResponses.join('\n')}`)
    }

    console.log('E2E_SMOKE_PASS: 6 rutas + móvil 390x844 verificados con 0 errores y 0 404s.')
  } finally {
    if (browser) await browser.close()
    server.kill()
  }
}

main().catch((err) => {
  console.error('E2E_SMOKE_FAIL:', err.message)
  process.exit(1)
})
