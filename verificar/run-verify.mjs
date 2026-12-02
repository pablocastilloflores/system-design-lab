import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const isWin = process.platform === 'win32'
const npmCmd = isWin ? 'npm.cmd' : 'npm'
const npxCmd = isWin ? 'npx.cmd' : 'npx'

console.log('=== System Design Lab · Verification Suite ===\n')

// Static HTML default theme contract check
const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf-8')
if (!html.includes('<meta name="color-scheme" content="light" />')) {
  console.error('[FAIL] 0. Light theme default contract in index.html missing!')
  console.error('==============================================')
  console.error('VERIFY RESULT: FAIL')
  console.error('==============================================')
  process.exit(1)
}
console.log('[OK] 0. Light theme default contract (index.html)\n')

const checks = [
  { name: '1. Lint (oxlint)', cmd: npmCmd, args: ['run', 'lint'] },
  { name: '2. Typecheck (tsc -b)', cmd: npxCmd, args: ['tsc', '-b'] },
  { name: '3. Unit & AABB Integrity Tests (vitest)', cmd: npxCmd, args: ['vitest', 'run'] },
  { name: '4. Production Build (vite build)', cmd: npmCmd, args: ['run', 'build'] },
]

console.log('=== System Design Lab · Verification Suite ===\n')

let allPassed = true

for (const check of checks) {
  console.log(`> Running: ${check.name}`)
  const res = spawnSync(check.cmd, check.args, {
    stdio: 'inherit',
    shell: isWin,
  })
  if (res.status !== 0) {
    console.error(`\n[FAIL] ${check.name} exited with code ${res.status}`)
    allPassed = false
    break
  }
  console.log(`[OK] ${check.name}\n`)
}

if (allPassed) {
  console.log('==============================================')
  console.log('VERIFY RESULT: PASS')
  console.log('==============================================')
  process.exit(0)
} else {
  console.error('==============================================')
  console.error('VERIFY RESULT: FAIL')
  console.error('==============================================')
  process.exit(1)
}
