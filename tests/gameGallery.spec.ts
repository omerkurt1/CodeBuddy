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
  // Tam listede Mahalle Kargo, Sera Nöbeti'nden önce gelir: ya aynı satırda solda ya da daha yukarıda.
  if (Math.abs(second.y - first.y) < 2) expect(second.x).toBeGreaterThan(first.x);
  else expect(second.y).toBeGreaterThan(first.y);
  await page.screenshot({ path: info.outputPath('oyun-galerisi.png') });
  await page.getByRole('button', { name: 'Derslere git' }).click();
  await expect(page.getByRole('heading', { name: 'Python öğrenme rotası' })).toBeInViewport();
  await page.getByRole('button', { name: /^Dans Kombosu dersi, Koreografi/ }).click();
  await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
  await expect(page.getByRole('heading', { name: 'Hareketleri sırala' })).toBeVisible();
  await expect(page.getByText('X Bot her kart için iki vuruş dans eder.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Oyuna geç', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dans Kombosu' })).toBeVisible();
});
