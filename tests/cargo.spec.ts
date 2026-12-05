import { expect, test } from '@playwright/test';

test.use({ deviceScaleFactor: 2 });

test('the courier displays sharp assets, reacts to the Python fix, and takes a new delivery round', async ({ page }, testInfo) => {
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Mahalle Kargo’yu oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Mahalle Kargo' })).toBeVisible();
  await expect.poll(() => page.getByTestId('cargo-robot').locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(640);
  await expect.poll(() => page.getByTestId('cargo-stage').locator('img').first().evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(2160);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: testInfo.outputPath('mahalle-kargo.png'), fullPage: true });

  const editor = page.getByRole('textbox', { name: 'Python kodu' });
  const run = page.getByRole('button', { name: 'Kodu çalıştır' });
  const starter = await editor.inputValue();
  await run.click();
  await expect(page.getByTestId('cargo-stage')).toBeInViewport({ ratio: 0.65 });
  await expect(page.getByRole('alert')).toContainText('köprüden de geçebilir');
  await editor.fill(starter.replace('>=', '>'));
  await run.click();
  await expect(page.getByText('Her biri için açık olan en kısa yolu seçtin!', { exact: false })).toBeVisible();
  await expect(page.getByText('3 / 3 teslim')).toBeVisible();
  await page.getByRole('button', { name: 'Oyun özeti' }).click();
  await expect(page.getByLabel('Doğru 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Yanlış 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Oyun analizi' }).click();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByTestId('lesson-blackboard').getByText('int(agirlik) > kopru_siniri', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Özete dön' }).click();
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: 'Yeni teslimat turu' }).click();
  await expect(page.getByText('Kısa köprü en fazla 4 kg taşır.')).toBeVisible();
  await expect(editor).toHaveValue(starter.replace('>=', '>'));
  await run.click();
  await expect(page.getByText('3 / 3 teslim')).toBeVisible();
});
