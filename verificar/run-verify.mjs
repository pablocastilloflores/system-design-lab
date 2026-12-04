import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const isWin = process.platform === 'win32'
const npmCmd = isWin ? 'npm.cmd' : 'npm'
const npxCmd = isWin ? 'npx.cmd' : 'npx'
const MAX_CHUNK_BYTES = 500 * 1024

function fail(message) {
  console.error(`\n[FAIL] ${message}`)
  console.error('==============================================')
  console.error('VERIFY RESULT: FAIL')
  console.error('==============================================')
  process.exit(1)
}

console.log('=== System Design Lab · Verification Suite ===\n')

// 0. Static HTML contracts (default light theme + modern text-scale)
const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf-8')
if (!html.includes('<meta name="color-scheme" content="light" />')) {
  fail('0. Light theme default contract in index.html missing!')
}
if (!html.includes('<meta name="text-scale" content="scale" />')) {
  fail('0. Modern text-scale meta tag in index.html missing!')
}
console.log('[OK] 0. Static HTML contracts (light default + text-scale)\n')

const checks = [
  { name: '1. Lint (oxlint)', cmd: npmCmd, args: ['run', 'lint'] },
  { name: '2. Typecheck (tsc -b)', cmd: npxCmd, args: ['tsc', '-b'] },
  { name: '3. Unit & AABB Integrity Tests (vitest)', cmd: npxCmd, args: ['vitest', 'run'] },
  { name: '4. Production Build (vite build)', cmd: npmCmd, args: ['run', 'build'] },
]

for (const check of checks) {
  console.log(`> Running: ${check.name}`)
  const res = spawnSync(check.cmd, check.args, {
    stdio: 'inherit',
    shell: isWin,
  })
  if (res.status !== 0) {
    fail(`${check.name} exited with code ${res.status}`)
  }
  console.log(`[OK] ${check.name}\n`)
}

// 5. Bundle chunk budget check (0 JS chunks > 500 kB)
const assetsDir = resolve(process.cwd(), 'dist', 'assets')
const jsFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.js'))
let largestName = ''
let largestSize = 0
for (const file of jsFiles) {
  const size = statSync(resolve(assetsDir, file)).size
  if (size > largestSize) {
    largestSize = size
    largestName = file
  }
  if (size > MAX_CHUNK_BYTES) {
    fail(`5. Bundle budget exceeded: ${file} is ${(size / 1024).toFixed(1)} kB (limit: 500 kB)`)
  }
}
console.log(
  `[OK] 5. Bundle budget: ${jsFiles.length} JS chunks, largest is ${largestName} (${(largestSize / 1024).toFixed(1)} kB <= 500 kB)\n`,
)

console.log('==============================================')
console.log('VERIFY RESULT: PASS')
console.log('==============================================')
process.exit(0)
