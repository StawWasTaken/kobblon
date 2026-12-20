import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1440, height: 1400 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5391/tools/site/brix-preview.html#boards', { waitUntil: 'networkidle' })
await p.waitForTimeout(2000)
await p.screenshot({ path: '/tmp/lb.png', fullPage: true })
await b.close()
