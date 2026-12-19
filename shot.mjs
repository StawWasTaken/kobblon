import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1100, height: 700 } })
await p.goto('http://localhost:5391/tools/site/event-preview.html', { waitUntil: 'networkidle' })
const sec = p.locator('section', { hasText: 'Three of them, turning' }).first()
const at = () => sec.locator('[style*="translateX"]').first().getAttribute('style')
for (const [t, w] of [[2000,'t=2s'],[20000,'t=22s'],[9500,'t=31.5s'],[30000,'t=61.5s']]) { await p.waitForTimeout(t); console.log(w, await at()) }
await b.close()
