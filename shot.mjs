import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5391/tools/site/library-preview.html', { waitUntil: 'networkidle' })
await p.waitForTimeout(1800)
await p.screenshot({ path: '/tmp/lib1.png', fullPage: true })
// the Media shelf, where the folders live
for (const el of await p.$$('[role="tab"]')) {
  if ((await el.innerText()).startsWith('Media')) { await el.click(); break }
}
await p.waitForTimeout(1200)
await p.screenshot({ path: '/tmp/lib2.png', fullPage: true })
await b.close()
