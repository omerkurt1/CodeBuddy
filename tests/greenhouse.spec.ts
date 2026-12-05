import { expect, test } from '@playwright/test';

test.use({ deviceScaleFactor: 2 });

test('the greenhouse grows the supplied plants and carries edited Python into the next round', async ({ page }, testInfo) => {
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Sera Nöbeti’ni oyna' }).click();
  await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
  await expect(page.getByRole('heading', { name: 'Saksıyı ne zaman sulamalı?' })).toBeVisible();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByText('olcum = nem(bitki)')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Python kodu' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  await expect(page.getByRole('heading', { name: 'Sera Nöbeti' })).toBeVisible();
  const image = page.getByTestId('sera-scene-art').locator('img').first();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1920);
  const plant = page.getByTestId('sera-plant-art').first().locator('img').first();
  await expect.poll(() => plant.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(640);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  const editor = page.getByRole('textbox', { name: 'Python kodu' });
  const play = page.getByRole('button', { name: '3 günü oynat' });
  const starter = await editor.inputValue();
  await play.click();
  await expect(page.getByTestId('sera-stage')).toBeInViewport({ ratio: .65 });
  await expect(page.getByRole('alert')).toContainText('3. gün domates susuz kaldı');
  const fixed = starter.replace('        if su > 0:', '        olcum = nem(bitki)\n        if su > 0 and olcum < 2:');
  await editor.fill(fixed);
  await page.getByRole('button', { name: 'Konuyu hatırla' }).click();
  await expect(page.getByRole('heading', { name: 'Saksıyı ne zaman sulamalı?' })).toBeVisible();
  await page.getByRole('button', { name: 'Oyuna dön' }).click();
  await expect(editor).toHaveValue(fixed);
  await play.click();
  await expect(page.getByText('Üç günü de tamamladın. Depoda 1 doz su kaldı!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('sera-nobeti.png') });
  await page.getByRole('button', { name: 'Sonraki sera turu' }).click();
  await expect(page.getByText('İkinci gün sıcak geçecek. Üçüncü güne de su ayır.')).toBeVisible();
  await expect(editor).toHaveValue(fixed);
  await play.click();
  await expect(page.getByText('Üç günü de tamamladın. Depoda 4 doz su kaldı!')).toBeVisible();
});
