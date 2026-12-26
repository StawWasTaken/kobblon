import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })
await p.goto('http://localhost:5370/index.html', { waitUntil: 'networkidle' }).catch(()=>{})
await p.evaluate(() => window.history.pushState({}, '', '/catalog'))
await p.evaluate(() => window.dispatchEvent(new PopStateEvent('popstate')))
await p.waitForTimeout(5000)
const rows = await p.evaluate(() => {
  const marks = []
  const push = (name, el) => { if (el) { const r = el.getBoundingClientRect(); marks.push([name, Math.round(r.height)]) } }
  push('search box', document.querySelector('input[type=search], input[placeholder*="Catalog"]')?.closest('div'))
  for (const h of document.querySelectorAll('h2')) {
    const sec = h.closest('section') || h.parentElement?.parentElement
    push(h.textContent.trim(), sec)
  }
  return marks
})
console.log(rows.map(([n,h]) => `${String(h).padStart(5)}px  ${n}`).join('\n'))
console.log('--- page height', await p.evaluate(()=>document.body.scrollHeight))
await b.close()
