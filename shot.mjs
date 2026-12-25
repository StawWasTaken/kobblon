import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 840, height: 480 } })
p.on('pageerror', e => console.log('PAGEERR', String(e).slice(0,250)))
p.on('console', m => { if (m.text().includes('FAILED')) console.log(m.text().slice(0,160)) })
await p.goto('http://localhost:5350/tools/site/shirtcard-preview.html', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.ready === true, { timeout: 150000 })
await p.waitForTimeout(500)
await p.screenshot({ path: 'shirts.png' })
await b.close()
