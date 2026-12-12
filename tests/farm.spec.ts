import { expect, test } from '@playwright/test';
import { findInCatalog } from './catalog';

test('the farm renders all five animals and saves the repaired morning routine', async ({ page }, testInfo) => {
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await (await findInCatalog(page, 'Hayvan Çiftliği’ni oyna')).click();
  await expect(page.getByRole('heading', { name: 'Hayvan Çiftliği' })).toBeVisible();
  for (const name of ['hen', 'chick', 'sheep', 'cow', 'duck']) {
    const image = page.getByTestId('farm-' + name).locator('img').first();
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  }
  await page.screenshot({ path: testInfo.outputPath('ciftlik.png') });

  const run = page.getByRole('button', { name: 'Kodu çalıştır' });
  const editor = page.getByRole('textbox', { name: 'Python kodu' });
  await run.click();
  await expect(page.getByRole('alert')).toHaveText('3. satır. Komutu çalıştırmak için sonuna () ekle.');
  await editor.fill((await editor.inputValue()).replace('koyunu_agila_al', 'koyunu_agila_al()'));
  await run.click();
  await expect(page.getByText('Sabah bakımı tamamlandı!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await expect(page.getByText('4 / 4', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
  await expect(await findInCatalog(page, 'Hayvan Çiftliği, tamamlandı. Tekrar oyna')).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(await findInCatalog(page, 'Hayvan Çiftliği, tamamlandı. Tekrar oyna')).toBeVisible();
});
