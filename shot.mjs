import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1100, height: 1200 }, deviceScaleFactor: 2 })
p.on('pageerror', e => console.log('ERR', e.message))
await p.goto('http://localhost:5391/tools/site/event-preview.html', { waitUntil: 'networkidle' })
await p.waitForTimeout(2500)
const sec = p.locator('section', { hasText: 'Art shapes' }).first()
await sec.screenshot({ path: '/tmp/claude-0/s/986191177394/scratchpad/art.png' })
await b.close()
