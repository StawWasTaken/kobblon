import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
for (const [h, out] of [['', '/tmp/tx.png'], ['#codes', '/tmp/code.png']]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 })
  await p.goto('http://localhost:5391/tools/site/brix-preview.html' + h, { waitUntil: 'networkidle' })
  await p.waitForTimeout(2000)
  await p.screenshot({ path: out, fullPage: true })
  await p.close()
}
await b.close()
