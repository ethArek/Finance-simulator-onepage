import { test, expect, type Page } from '@playwright/test'
async function open(page: Page) {
  await page.goto('./')
  await expect(page.locator('.big')).toContainText('zł')
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
for (const [width, height] of [
  [320, 568],
  [360, 800],
  [375, 812],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
]) {
  test('Nawigacja ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await open(page)
    for (const [tab, title] of [
      ['Historia', 'Symulator historyczny'],
      ['Kapitał', 'Procent składany'],
      ['FIRE', 'Kalkulator FIRE'],
      ['Mój plan', 'Mój plan'],
      ['Zapisane', 'Zapisane symulacje'],
    ]) {
      await page.getByRole('link', { name: tab, exact: true }).click()
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      if (tab === 'Mój plan') await expect(button(page, 'Utwórz mój plan')).toBeVisible()
      else if (tab !== 'Zapisane') {
        await expect(page.locator('.recharts-surface').first()).toBeVisible()
        if (width < 960) {
          await button(page, 'Zmień parametry').click()
          await expect(page.locator('.sheet')).toBeVisible()
          expect(
            await page.locator('.form-scroll').evaluate((el) => el.scrollWidth - el.clientWidth),
          ).toBeLessThanOrEqual(1)
          await button(page, 'Pokaż wyniki').click()
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
    }
    expect(errors).toEqual([])
  })
}
test('Parametry, waluta, motyw i porównanie', async ({ page }) => {
  await open(page)
  await page.getByRole('textbox', { name: 'Kapitał początkowy', exact: true }).fill('12000')
  await page.getByLabel('Waluta').selectOption('EUR')
  await expect(page.locator('.hero-info')).toContainText('12 000,00 EUR')
  await button(page, 'Włącz jasny motyw').click()
  await expect(page.locator('html')).toHaveClass('light')
  await button(page, 'Porównaj').click()
  await expect(page.getByText('Porównanie inwestycji')).toBeVisible()
  await button(page, 'Dodaj aktywo').click()
  await page.getByLabel('Szukaj aktywa').fill('ETH')
  await button(page, 'Dodaj Ethereum').click()
  await expect(page.locator('.legend').first()).toContainText('Ethereum')
  await button(page, 'Powiększ wykres').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await button(page, 'Zamknij').click()
  await page.reload()
  await expect(page.locator('html')).toHaveClass('light')
})
test('Edycja i zapis z telefonu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./#kapital')
  await button(page, 'Zmień parametry').click()
  const output = page.locator('.summary-bar strong')
  const before = await output.innerText()
  await page.getByRole('textbox', { name: 'Wpłata miesięczna', exact: true }).fill('3200')
  await expect(output).not.toHaveText(before)
  await button(page, 'Pokaż wyniki').click()
  await button(page, 'Zapisz symulację').click()
  await page.getByLabel('Nazwa symulacji').fill('Plan testowy')
  await button(page, 'Zapisz').click()
  await page.getByText('Zapisane', { exact: true }).click()
  await page.reload()
  await expect(page.getByText('Plan testowy')).toBeVisible()
  await button(page, 'Duplikuj').click()
  await expect(page.locator('.saved-grid section')).toHaveCount(2)
  await button(page, 'Usuń').first().click()
  await button(page, 'Usuń trwale').click()
  await expect(page.locator('.saved-grid section')).toHaveCount(1)
  await button(page, 'Otwórz').click()
  await expect(page.locator('.big')).toBeVisible()
})
test('Lokalny import JSON bez przesyłania pliku', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (req) => requests.push(req.url()))
  await open(page)
  expect(requests.some((r) => r.endsWith('ETH-USD.json'))).toBeFalsy()
  await page.locator('aside input[type=file]').setInputFiles({
    name: 'prywatny.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        name: 'Moje notowania',
        symbol: 'PRI',
        currency: 'PLN',
        source: 'lokalne',
        lastUpdated: '2024-01-03',
        prices: [
          { date: '2024-01-02', close: 1 },
          { date: '2024-01-03', close: 2 },
        ],
      }),
    ),
  })
  await expect(page.locator('.big')).toContainText('20 000,00')
  expect(requests.every((url) => url.includes('127.0.0.1') && !url.includes('PRI'))).toBeTruthy()
})
test('GitHub Pages i praca offline', async ({ page, context }) => {
  await open(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.big')).toContainText('zł')
  for (const hash of ['kapital', 'fire', 'zapisane', 'historia']) {
    await page.goto('./#' + hash)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page).toHaveURL(new RegExp('/Finance-simulator-onepage/#' + hash))
    if (hash !== 'zapisane') await expect(page.locator('.big')).toBeVisible()
  }
})
test('Prywatny scenariusz po ponownym otwarciu nie zapisuje notowań', async ({ page }) => {
  await open(page)
  const sample = {
    name: 'Lokalny fundusz',
    symbol: 'MYFUND',
    currency: 'PLN',
    source: 'lokalne',
    lastUpdated: '2024-01-03',
    prices: [
      { date: '2024-01-02', close: 1 },
      { date: '2024-01-03', close: 2 },
    ],
  }
  const input = page.locator('aside input[type=file]')
  const file = {
    name: 'fundusz.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sample)),
  }
  await input.setInputFiles(file)
  await expect(page.locator('.big')).toContainText('20 000,00')
  await button(page, 'Zapisz symulację').click()
  await page.getByLabel('Nazwa symulacji').fill('Prywatny')
  await button(page, 'Zapisz').click()
  await page.getByRole('link', { name: 'Zapisane' }).click()
  await page.reload()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('prices')
  await button(page, 'Otwórz').click()
  await expect(page.getByRole('alert')).toContainText('Zaimportuj ponownie')
  await input.setInputFiles(file)
  await expect(page.locator('.big')).toContainText('20 000,00')
})
test('Eksport CSV i import zapisanego scenariusza', async ({ page }) => {
  await page.goto('./#fire')
  const csv = page.waitForEvent('download')
  await button(page, 'Eksport CSV').first().click()
  expect((await csv).suggestedFilename()).toBe('finora.csv')
  await button(page, 'Zapisz symulację').click()
  await page.getByLabel('Nazwa symulacji').fill('Scenariusz FIRE')
  await button(page, 'Zapisz').click()
  await page.getByRole('link', { name: 'Zapisane' }).click()
  await button(page, 'Zmień nazwę').click()
  await page.getByLabel('Nowa nazwa').fill('Plan emerytalny')
  await button(page, 'Zapisz').click()
  const file = page.waitForEvent('download')
  await button(page, 'Eksportuj JSON').click()
  await page.locator('input[type=file]').setInputFiles(await (await file).path())
  await expect(page.getByText('Plan emerytalny', { exact: true })).toHaveCount(2)
  await page.getByRole('checkbox').first().check()
  await page.getByRole('checkbox').last().check()
  await expect(page.getByText('Porównanie zapisanych')).toBeVisible()
})
test('Wyszukiwanie ETF na małym ekranie', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await button(page, 'Zmień parametry').click()
  await button(page, 'Zmień aktywo').click()
  await button(page, 'ETF-y').click()
  await page.getByLabel('Szukaj aktywa').fill('sp500')
  await page.getByRole('button', { name: /^S&P 500 IVV/ }).click()
  await button(page, 'Pokaż wyniki').click()
  await expect(page.locator('.hero-label')).toContainText('IVV')
  await expect(page.locator('.etf-info')).toContainText('reinwestycją dywidend')
  await expect(page.locator('.stats')).not.toContainText('Jednostki')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
})
test('Porównanie ETF i złota działa też offline', async ({ page, context }) => {
  await open(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  for (const offline of [false, true]) {
    if (offline) {
      await context.setOffline(true)
      await page.reload()
    }
    await page.getByRole('button', { name: /^Porównaj ETF-y/ }).click()
    await expect(page.locator('tbody').first().locator('tr')).toHaveCount(4)
    await expect(page.locator('.legend').first()).toContainText('Nasdaq-100')
    await page.getByLabel('Wyniki dla serii').selectOption('3')
    await expect(page.locator('.hero-label')).toContainText('GLD')
    await expect(page.locator('.stats')).toContainText('Jednostki')
  }
})

test('Wyjaśnienia pokazują bieżący wynik realny, działają myszą i klawiaturą', async ({ page }) => {
  await page.goto('./#kapital')
  const tooltip = page.getByRole('tooltip')
  const real = button(page, 'Wyjaśnij: Realnie')
  await real.hover()
  await expect(tooltip).toContainText('dziś')
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  const input = (name: string) => page.getByRole('textbox', { name, exact: true })
  await input('Wpłata miesięczna').fill('0')
  await input('Roczna stopa zwrotu').fill('0')
  await input('Horyzont inwestycji').fill('1')
  await input('Inflacja').fill('10')
  await button(page, 'Realnie').click()
  const gain = button(page, 'Wyjaśnij: Wynik realny')
  await gain.focus()
  await expect(tooltip).toContainText('9 090,91 zł')
  await expect(tooltip).toContainText('10 000,00 zł')
  await expect(tooltip).toContainText('-909,09 zł')
  await expect(gain).toHaveAccessibleDescription(/wpłat/)
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expect(gain).toBeFocused()
  await expect(button(page, 'Wynik realny')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Enter')
  await expect(tooltip).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(tooltip).toHaveCount(0)
})
test.describe('Pomoc na telefonie', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } })
  test('Dymek zamyka się po kolejnym dotknięciu i nie zmienia formularza', async ({ page }) => {
    await open(page)
    const tooltip = page.getByRole('tooltip')
    await expect(page.locator('.recharts-surface').first()).toBeVisible()
    const roi = button(page, 'Wyjaśnij: ROI')
    await roi.scrollIntoViewIfNeeded()
    await roi.tap()
    await expect(tooltip).toContainText('Łączna stopa zwrotu')
    await roi.tap()
    await expect(tooltip).toHaveCount(0)
    await button(page, 'Zmień parametry').tap()
    const strategy = button(page, 'Wyjaśnij: Strategia')
    await strategy.tap()
    await expect(tooltip).toContainText('DCA')
    await expect(button(page, 'Jednorazowo')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(tooltip).toHaveCount(0)
    await expect(page.locator('.sheet')).toBeVisible()
    await button(page, 'Pokaż wyniki').tap()
    await page.getByRole('link', { name: 'FIRE' }).tap()
    await expect(page.locator('.recharts-surface').first()).toBeVisible()
    await button(page, 'Wyjaśnij: Warianty FIRE').tap()
    await expect(tooltip).toContainText('75%')
    const rect = await tooltip.boundingBox()
    expect(rect!.x).toBeGreaterThanOrEqual(0)
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(320)
    expect(rect!.y).toBeGreaterThanOrEqual(0)
    expect(rect!.y + rect!.height).toBeLessThanOrEqual(568)
    await button(page, 'Wyjaśnij: Warianty FIRE').tap()
    await button(page, 'Zmień parametry').tap()
    await button(page, 'Wyjaśnij: Roczna stopa wypłat (SWR)').tap()
    await expect(tooltip).toContainText('3 333,33 zł')
  })
})
