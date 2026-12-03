import { expect, test } from '@playwright/test';

test('ikinci sekme yerel kaydı bekler ve ilk sekme kapanınca açılır', async ({ page, context }) => {
  await page.goto('/giris', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Kod Ormanı' })).toBeVisible({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Misafir olarak oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Demo Oyun Örnekleri' })).toBeVisible();
  await page.getByRole('button', { name: /^Kıyı Pusulası, .*Demoyu aç$/ }).click();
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
  await expect(page.getByRole('heading', { name: 'Demo Oyun Örnekleri' })).toBeVisible();
  await page.close();
  await expect(other.getByRole('heading', { name: 'Demo Oyun Örnekleri' })).toBeVisible({ timeout: 30_000 });
  await expect(other.getByRole('button', lastGame)).toBeVisible();
  expect(errors).toEqual([]);
});

test('tarayıcı kayıt kilidi doluyken oyun geçici oturumda açılır', async ({ page }) => {
  await page.addInitScript(() => {
    void navigator.locks.request('codebuddy:sqlite-opfs', () => new Promise<void>(() => {}));
  });
  await page.goto('/hazine-avcisi', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Yerel kayıt şu an kullanılamıyor.' }))
    .toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'Geçici olarak oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Hazine Avcısı' })).toBeVisible();
  const code = page.getByRole('textbox', { name: 'Python kodu' });
  await code.fill((await code.inputValue()).replace('kaz("sağ")', 'kaz("aşağı")'));
  await page.getByRole('button', { name: 'Kodu çalıştır' }).click();
  await expect(page.getByText('Hazineyi buldun!', { exact: false })).toBeVisible();
});
