import { expect, test } from '@playwright/test';

test('the gallery shows visual subjects and leads to both games and the lesson route', async ({ page }, info) => {
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Bir oyun seç' })).toBeVisible({ timeout: 45_000 });
  const cargo = page.getByRole('button', { name: /Mahalle Kargo’yu oyna, Python/ });
  const greenhouse = page.getByRole('button', { name: /Sera Nöbeti’ni oyna, Python/ });
  await expect(cargo).toBeVisible();
  await expect(greenhouse).toBeVisible();
  const first = (await cargo.boundingBox())!;
  const second = (await greenhouse.boundingBox())!;
  expect(second.x).toBeGreaterThan(first.x);
  expect(Math.abs(second.y - first.y)).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath('oyun-galerisi.png') });
  await page.getByRole('button', { name: 'Öğrenme rotasına git' }).click();
  await expect(page.getByRole('heading', { name: 'Python öğrenme rotası' })).toBeInViewport();
  await page.getByRole('button', { name: /^Dans Kombosu dersi, Koreografi/ }).click();
  await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
  await expect(page.getByRole('heading', { name: 'Hareketleri sırala' })).toBeVisible();
  await expect(page.getByText('X Bot her kart için iki vuruş dans eder.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Oyuna geç', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dans Kombosu' })).toBeVisible();
});

test('legacy language demos record the selected answers and review the actual code with Buddy', async ({ page }) => {
  await page.goto('/oyun/dalga-ritmi');
  await page.getByRole('button', { name: '4 kez' }).click();
  await page.getByRole('button', { name: '3 kez' }).click();
  await page.getByRole('button', { name: 'Oyun özeti' }).click();
  await expect(page.getByLabel('Doğru 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Yanlış 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Oyun analizi' }).click();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByText(/Sen “4 kez” seçtin/)).toBeVisible();
  await expect(page.getByTestId('lesson-blackboard').getByText(/for \(let i = 0; i < 3; i\+\+\)/)).toBeVisible();
});
