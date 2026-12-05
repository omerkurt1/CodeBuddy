import { expect, test } from '@playwright/test';

test('ikinci sekme yerel kaydı bekler ve ilk sekme kapanınca açılır', async ({ page, context }) => {
  await page.goto('/giris', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Kod Ormanı' })).toBeVisible({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Misafir olarak oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Bir oyun seç' })).toBeVisible();
  await page.getByRole('button', { name: /^Kıyı Pusulası, .*Demoyu aç/ }).click();
  await expect(page).toHaveURL(/\/oyun\/kiyi-pusulasi$/);
  await page.getByRole('button', { name: 'Diğer oyunlara bak' }).click();
  const lastGame = { name: 'Son baktığın oyun Kıyı Pusulası, devam et' };
  await expect(page.getByRole('button', lastGame)).toBeVisible();

  const other = await context.newPage();
  const errors: string[] = [];
  other.on('pageerror', error => errors.push(error.message));
  other.on('console', message => {
    if (message.type() === 'error' && /createSyncAccessHandle/.test(message.text())) errors.push(message.text());
  });
  await other.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await expect(other.getByRole('heading', { name: 'Yerel kayıt şu an kullanılamıyor.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bir oyun seç' })).toBeVisible();
  await page.close();
  await expect(other.getByRole('heading', { name: 'Bir oyun seç' })).toBeVisible({ timeout: 30_000 });
  await expect(other.getByRole('button', lastGame)).toBeVisible();
  expect(errors).toEqual([]);
});

test('tarayıcı kayıt kilidi doluyken oyun geçici oturumda açılır', async ({ page }) => {
  await page.addInitScript(() => {
    void navigator.locks.request('codebuddy:sqlite-opfs', () => new Promise<void>(() => {}));
  });
  await page.goto('/hazine-avcisi?lesson=ilk-kod', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Yerel kayıt şu an kullanılamıyor.' }))
    .toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'Geçici olarak oyna' }).click();
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  await page.getByRole('button', { name: 'Kazıya başla' }).click();
  const cast = page.getByRole('button', { name: 'Kancayı fırlat' });
  for (let i = 0; i < 5; i++) await cast.click();
  await page.getByRole('button', { name: 'ganimet', exact: true }).click();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await cast.click();
  await expect(page.getByRole('button', { name: 'Yeni kazı' })).toBeVisible();
  await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
  await expect(page.getByRole('button', { name: /Hazine Avcısı dersi, tamamlandı/ })).toBeVisible();
});
