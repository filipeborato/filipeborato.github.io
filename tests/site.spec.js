// Opens the real page in a browser; the GitHub API is always simulated.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'http://site.test/';
const REPOS = ['borato-neural-tape', 'borato-224', 'borato-eq', 'borato-waves', 'borato-LA-2A', 'borato-gravitas', 'borato-morphium'];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };

const release = (repo) => ({
  tag_name: 'v9.9.9',
  published_at: '2030-01-02T03:04:05Z',
  html_url: `https://github.com/filipeborato/${repo}/releases/tag/v9.9.9`,
});
const ok = (route, repo) => route.fulfill({ json: release(repo) });

async function open(page, api = ok, { missing } = {}) {
  const calls = [];
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'api.github.com') {
      const repo = url.pathname.split('/')[3];
      calls.push(repo);
      return api(route, repo);
    }
    if (url.hostname !== 'site.test') return route.abort();
    const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname);
    if (url.pathname === missing || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ contentType: TYPES[path.extname(file)], body: fs.readFileSync(file) });
  });
  await page.goto(SITE);
  return { calls, errors };
}

const state = (page) => page.locator('[data-repo]').evaluateAll((els) => els.map((el) => ({
  repo: el.dataset.repo,
  version: el.querySelector('[data-version]').textContent,
  date: el.querySelector('[data-date]')?.textContent,
  href: el.querySelector('[data-download]').href,
})));

function expectFallback(items) {
  expect(items).toHaveLength(10);
  for (const i of items) {
    expect(i.version).toMatch(/^v0\./);
    expect(i.href).toBe(`https://github.com/filipeborato/${i.repo}/releases/latest`);
  }
}

test('shows the latest release in cards and table', async ({ page }) => {
  const { calls } = await open(page);
  await expect(page.getByText('v9.9.9')).toHaveCount(10);
  for (const i of await state(page)) {
    expect(i.href).toBe(release(i.repo).html_url);
    if (i.date !== undefined) expect(i.date).toBe('2030-01-02');
  }
  expect(calls.sort()).toEqual([...REPOS].sort());
});

test('caches releases for 60 minutes', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-01-03T00:00:00Z') });
  const { calls } = await open(page);
  await expect(page.getByText('v9.9.9')).toHaveCount(10);
  await page.clock.fastForward('59:00');
  await page.reload();
  await expect(page.getByText('v9.9.9')).toHaveCount(10);
  expect(calls).toHaveLength(7);
  await page.clock.fastForward('02:00');
  await page.reload();
  await expect.poll(() => calls.length).toBe(14);
});

const failures = {
  'HTTP 403': (route) => route.fulfill({ status: 403, json: { message: 'rate limit' } }),
  'network error': (route) => route.abort(),
  'invalid JSON': (route) => route.fulfill({ body: '<html>' }),
  'missing fields': (route) => route.fulfill({ json: {} }),
  'unexpected link': (route, repo) => route.fulfill({ json: { ...release(repo), html_url: 'https://evil.example/' } }),
};
for (const [name, api] of Object.entries(failures)) {
  test(`keeps the known versions on ${name}`, async ({ page }) => {
    const { calls, errors } = await open(page, api);
    await expect.poll(() => calls.length).toBe(7);
    await page.waitForTimeout(200);
    expectFallback(await state(page));
    expect(errors).toEqual([]);
    // Failures are not cached.
    await page.reload();
    await expect.poll(() => calls.length).toBe(14);
  });
}

test('gives up on a slow API', async ({ page }) => {
  const { errors } = await open(page, async (route, repo) => {
    await new Promise((r) => setTimeout(r, 5000));
    await ok(route, repo).catch(() => {});
  });
  await page.waitForTimeout(5500);
  expectFallback(await state(page));
  expect(errors).toEqual([]);
});

test('one failing repository does not affect the others', async ({ page }) => {
  await open(page, (route, repo) => (repo === 'borato-224' ? route.abort() : ok(route, repo)));
  await expect(page.getByText('v9.9.9')).toHaveCount(8);
  await expect(page.locator('[data-repo="borato-224"] [data-version]')).toHaveText(['v0.0.6', 'v0.0.6']);
});

test('works with localStorage blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  const { errors } = await open(page);
  await expect(page.getByText('v9.9.9')).toHaveCount(10);
  await page.getByRole('button', { name: 'Português' }).click();
  await expect(page.getByRole('heading', { name: 'Sobre' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('switches language in place and remembers it', async ({ page }) => {
  await open(page);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'en');
  await page.evaluate(() => { window.sameDocument = true; });
  await page.getByRole('button', { name: 'Português' }).click();
  await expect(html).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('heading', { name: 'Todos os plugins' })).toBeVisible();
  await expect(page.getByAltText(/^Interface do/)).toHaveCount(3);
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);
  expect(await page.locator('body').innerText()).not.toContain('undefined');
  await page.reload();
  await expect(html).toHaveAttribute('lang', 'pt-BR');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'All plugins' })).toBeVisible();
});

test('shows the plugin name when a screenshot is missing', async ({ page }) => {
  await open(page, ok, { missing: '/assets/nt1.png' });
  const shot = page.locator('[data-repo="borato-neural-tape"] .shot');
  await expect(shot.locator('img')).toBeHidden();
  expect(await shot.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"Neural Tape NT-1"');
});

for (const width of [320, 360, 900, 1920]) {
  test(`has no horizontal page scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    for (const name of ['English', 'Português']) {
      await page.getByRole('button', { name }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('is complete, in English, with working links', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('heading', { name: 'All plugins' })).toBeVisible();
    await expect(page.locator('.lang')).toBeHidden();
    for (const repo of REPOS) {
      await expect(page.locator(`tr[data-repo="${repo}"] [data-download]`))
        .toHaveAttribute('href', `https://github.com/filipeborato/${repo}/releases/latest`);
    }
  });
});

test('page weighs under 50 KB without images', () => {
  const size = ['index.html', 'styles.css', 'script.js', 'favicon.svg']
    .reduce((sum, f) => sum + fs.statSync(path.join(ROOT, f)).size, 0);
  expect(size).toBeLessThan(50 * 1024);
});
