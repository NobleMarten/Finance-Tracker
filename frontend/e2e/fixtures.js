import { analytics, at, dailyTotals, demoNow, inPeriod, summary } from './design-data.js'

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

/** The screenshot scenarios use a fixed clock, mocked data and no live account. */
export async function mockApi(page, { signedIn = true } = {}) {
  await page.clock.setFixedTime(new Date(demoNow))
  if (signedIn) {
    await page.addInitScript(() => {
      localStorage.setItem('ft_auth_user', JSON.stringify({ email: 'boris@example.com', name: 'boris' }))
    })
  }
  let nextId = 200
  // A glob would also catch Vite's /src/api/api.js.
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const req = route.request()
    const { pathname: path, searchParams: params } = new URL(req.url())
    const from = params.get('from')
    const to = params.get('to')
    if (path === '/api/expenses' && req.method() === 'GET') {
      const title = params.get('title')
      const min = Number(params.get('min_amount'))
      const items = inPeriod(from, to).filter(row => row.amount >= min &&
        (title === null || row.title.toLowerCase() === title.toLowerCase()))
      return json(route, { items, total: items.length, next_cursor: null })
    }
    if (path === '/api/expenses' && req.method() === 'POST') {
      return json(route, { id: nextId++, user_id: 1, created_at: demoNow, ...req.postDataJSON() }, 201)
    }
    if (path === '/api/expenses/summary') return json(route, summary(from, to))
    if (path === '/api/expenses/daily') return json(route, dailyTotals(inPeriod(from, to)))
    if (path === '/api/rate') return json(route, { rate: 0.0124 })
    if (path === '/api/stats' || path === '/api/analytics') return json(route, analytics)
    if (path === '/api/v1/tokens') {
      return json(route, { items: [{ token_id: 1, name: 'iPhone Shortcuts', created_at: at(30, 10, 0), last_used_at: at(0, 8, 0) }] })
    }
    return json(route, { error: 'Нет тестовых данных для ' + path }, 404)
  })
}
