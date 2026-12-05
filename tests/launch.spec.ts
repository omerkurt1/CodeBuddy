import { expect, test } from '@playwright/test';

test('finds the boundary error, launches at 60, and warns without a flight at 40', async ({ page, context }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Kalkış İzni’ni oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Kalkış İzni' })).toBeVisible();
  const room = page.getByTestId('launch-room').locator('img').last();
  await expect.poll(() => room.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('kontrol-odasi.png') });

  const run = page.getByRole('button', { name: 'Kodu çalıştır' });
  const editor = page.getByRole('textbox', { name: 'Python kodu' });
  await run.click();
  await expect(page.getByRole('alert')).toHaveText('%60 pilde kalkış izni verilmesi gerekiyor.');
  await expect(page.getByText('Pil uyarısı', { exact: true })).toBeVisible();
  await editor.fill((await editor.inputValue()).replace('> 60', '>= 60'));
  await run.click();
  if (testInfo.project.name !== 'small-phone') {
    await expect(page.getByTestId('launch-ship')).toBeVisible();
  }
  await expect(page.getByText('Gemi yörüngede', { exact: true })).toBeVisible();
  await expect(page.getByText('Kalkış başarılı! Dört pil denemesi de geçti.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await expect(page.getByTestId('launch-orbit')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('kalkis.png') });

  await page.getByRole('button', { name: 'Yüzde 40 pil' }).click();
  await run.click();
  await expect(page.getByText('Pil uyarısı doğru. Dört pil denemesi de geçti.')).toBeVisible();
  await expect(page.getByTestId('launch-ship')).toHaveCount(0);

  await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
  const name = 'Kalkış İzni, tamamlandı. Tekrar oyna';
  await expect(page.getByRole('button', { name })).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await expect(reopened.getByRole('button', { name })).toBeVisible({ timeout: 40_000 });
  expect(errors).toEqual([]);
});
