import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5391/tools/site/myavatar-preview.html', { waitUntil: 'networkidle' })
await p.waitForTimeout(3000)
await p.screenshot({ path: '/tmp/av.png', fullPage: true })
await b.close()
