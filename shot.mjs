import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5391/tools/site/event-preview.html', { waitUntil: 'networkidle' })
await p.waitForTimeout(1500)
await p.screenshot({ path: '/tmp/art2.png', clip: { x: 0, y: 40, width: 1100, height: 580 } })
await b.close()
