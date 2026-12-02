#!/usr/bin/env node
/**
 * Experimento 02: 100 compradores concurrentes contra 1 solo asiento ("Dos compradores, un asiento")
 * Basado en la Sección 4.3 del currículo System Design 2025–2026.
 *
 * Uso (cero dependencias externas, solo Node 20+):
 *   node lab-local/scripts/race-seat-test.mjs                 # Modo memoria con latencia async simulada
 *   node lab-local/scripts/race-seat-test.mjs --buyers=150    # Cambiar concurrencia
 *   node lab-local/scripts/race-seat-test.mjs --mode=postgres # Ejecutar contra el contenedor sdlab-postgres
 */

import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

function parseArgs(argv) {
  const opts = { buyers: 100, mode: 'memory' }
  for (const arg of argv) {
    if (arg.startsWith('--buyers=')) opts.buyers = Math.max(2, Number(arg.split('=')[1]) || 100)
    if (arg.startsWith('--mode=')) opts.mode = arg.split('=')[1]
  }
  return opts
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function runMemoryExperiment(buyers) {
  console.log(`\n=== Experimento en memoria (${buyers} compradores simultáneos, 1 asiento A-12) ===`)
  console.log('Nota metodológica: simulación asíncrona con jitter I/O de 5–20 ms (capa conceptual/local).\n')

  // 1) ENFOQUE INGENUO (BUG): leer "AVAILABLE", esperar I/O, luego escribir "HELD" sin condición atómica
  const naiveSeat = { state: 'AVAILABLE', ownerId: null, holdId: null }
  const naiveWinners = []

  await Promise.all(
    Array.from({ length: buyers }, async (_, idx) => {
      const buyer = `comprador-${idx + 1}`
      // Paso 1: SELECT state FROM seats WHERE seat_id = 'A-12'
      if (naiveSeat.state === 'AVAILABLE') {
        // Simula latencia de red / validación entre el SELECT y el UPDATE
        await delay(5 + Math.floor(Math.random() * 15))
        // Paso 2: UPDATE seats SET state = 'HELD' (¡sin comprobar estado actual!)
        naiveSeat.state = 'HELD'
        naiveSeat.ownerId = buyer
        naiveSeat.holdId = randomUUID().slice(0, 8)
        naiveWinners.push(buyer)
      }
    }),
  )

  console.log(`[1] Enfoque INGENUO (SELECT -> esperar -> UPDATE sin guarda):`)
  console.log(`    Ganadores que creen haber reservado el mismo asiento: ${naiveWinners.length} (¡DOBLE VENTA!)`)
  console.log(`    Conflictos rechazados correctamente: ${buyers - naiveWinners.length}\n`)

  // 2) ENFOQUE ATÓMICO CONDICIONAL (CORRECCIÓN):
  //    Equivalente a: UPDATE seats SET state='HELD', hold_id=:h WHERE seat_id='A-12' AND state='AVAILABLE' RETURNING *
  const atomicSeat = { state: 'AVAILABLE', ownerId: null, holdId: null }
  const atomicWinners = []
  let conflicts = 0

  function atomicHold(buyer) {
    if (atomicSeat.state !== 'AVAILABLE') return null
    atomicSeat.state = 'HELD'
    atomicSeat.ownerId = buyer
    atomicSeat.holdId = randomUUID().slice(0, 8)
    return { ...atomicSeat }
  }

  await Promise.all(
    Array.from({ length: buyers }, async (_, idx) => {
      const buyer = `comprador-${idx + 1}`
      await delay(5 + Math.floor(Math.random() * 15))
      const held = atomicHold(buyer)
      if (held) {
        atomicWinners.push(held)
      } else {
        conflicts += 1
      }
    }),
  )

  console.log(`[2] Enfoque ATÓMICO CONDICIONAL (UPDATE ... WHERE state = 'AVAILABLE' RETURNING):`)
  console.log(`    Ganadores reales del asiento A-12: ${atomicWinners.length} (${atomicWinners[0]?.ownerId}, hold=${atomicWinners[0]?.holdId})`)
  console.log(`    Conflictos HTTP 409 devueltos de forma segura: ${conflicts}`)
  console.log(
    `    Invariante "máximo 1 venta por asiento": ${atomicWinners.length === 1 && conflicts === buyers - 1 ? 'CUMPLE (PASS)' : 'FALLA (FAIL)'}\n`,
  )

  if (atomicWinners.length !== 1 || conflicts !== buyers - 1) {
    process.exitCode = 1
  }
}

async function runPostgresExperiment(buyers) {
  console.log(`\n=== Experimento REAL contra PostgreSQL 18 (${buyers} transacciones concurrentes) ===`)

  const runPsql = async (sql) => {
    const { stdout } = await execFileAsync('docker', [
      'exec',
      '-i',
      'sdlab-postgres',
      'psql',
      '-U',
      'sdlab',
      '-d',
      'sdlab',
      '-q',
      '-t',
      '-A',
      '-c',
      sql,
    ])
    return stdout.trim()
  }

  // Reiniciar asiento A-12
  await runPsql(
    `INSERT INTO seats_lab (event_id, seat_id, state, hold_id, owner_id)
     VALUES (101, 'A-12', 'AVAILABLE', NULL, NULL)
     ON CONFLICT (event_id, seat_id)
     DO UPDATE SET state = 'AVAILABLE', hold_id = NULL, owner_id = NULL, held_until = NULL;`,
  )

  const results = await Promise.all(
    Array.from({ length: buyers }, async (_, idx) => {
      const buyer = `buyer-${idx + 1}`
      const holdId = randomUUID().slice(0, 8)
      const out = await runPsql(
        `UPDATE seats_lab
         SET state = 'HELD', hold_id = '${holdId}', owner_id = '${buyer}', held_until = NOW() + INTERVAL '5 minutes'
         WHERE event_id = 101 AND seat_id = 'A-12' AND state = 'AVAILABLE'
         RETURNING owner_id, hold_id;`,
      )
      return out.includes('|') ? out : null
    }),
  )

  const winners = results.filter(Boolean)
  const conflicts = buyers - winners.length

  console.log(`Ganadores reales en PostgreSQL 18: ${winners.length} (${winners[0] ?? 'ninguno'})`)
  console.log(`Conflictos rechazados: ${conflicts}`)
  console.log(`Invariante DB: ${winners.length === 1 ? 'CUMPLE (PASS)' : 'FALLA (FAIL)'}\n`)

  if (winners.length !== 1) process.exitCode = 1
}

const { buyers, mode } = parseArgs(process.argv.slice(2))
if (mode === 'postgres') {
  await runPostgresExperiment(buyers)
} else {
  await runMemoryExperiment(buyers)
}
