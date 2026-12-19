import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: 1440, height: 850 }, deviceScaleFactor: 1 })
p.on('pageerror', e => console.log('PAGEERR', e.message))
p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text().slice(0,120)) })
await p.goto('http://localhost:5391/tools/site/brixback-preview.html', { waitUntil: 'networkidle' })
await p.waitForTimeout(2500)
await p.screenshot({ path: '/tmp/claude-0/s/986191177394/scratchpad/g0.png' })
const s = p.getByRole('button', { name: 'Start it' }); if (await s.count()) { await s.first().click(); await p.waitForTimeout(2000) }
await p.screenshot({ path: '/tmp/claude-0/s/986191177394/scratchpad/g1.png' })
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2200)
await p.screenshot({ path: '/tmp/claude-0/s/986191177394/scratchpad/g2.png' })
console.log('level', await p.evaluate(() => 'ok'))
await b.close()
