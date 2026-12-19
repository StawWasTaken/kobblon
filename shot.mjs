import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5391/tools/site/brixback-preview.html', { waitUntil: 'networkidle' })
await p.waitForTimeout(1600)
const s = p.getByRole('button', { name: 'Start it' }); if (await s.count()) { await s.first().click(); await p.waitForTimeout(800) }
for (let i=0;i<8;i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(260) }
await p.waitForTimeout(2200)
await p.screenshot({ path: '/tmp/claude-0/s/986191177394/scratchpad/f1.png', clip: { x: 170, y: 190, width: 1100, height: 450 } })
await b.close()
