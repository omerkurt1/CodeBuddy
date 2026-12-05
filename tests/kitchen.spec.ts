import { expect, test } from '@playwright/test';

test('opens sushi after pizza, runs the corrected loop, and saves both orders', async ({ page, context }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  const kitchen = page.getByRole('button', { name: 'Kod Mutfağı’nı oyna' });
  await kitchen.click();

  await expect(page.getByRole('heading', { name: 'Kod Mutfağı', exact: true })).toBeVisible();
  const sushi = page.getByRole('button', { name: '2. bölüm Sushi Tezgâhı' });
  await expect(sushi).toBeDisabled();
  const editor = page.getByRole('textbox', { name: 'Python kodu' });
  const run = page.getByRole('button', { name: 'Kodu çalıştır' });
  const dish = page.getByTestId('kitchen-dish').locator('img').last();

  await expect(dish).toHaveAttribute('src', /pizza-0/);
  await expect.poll(() => dish.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('pizza.png'), fullPage: true });
  await run.click();
  await expect(page.getByRole('alert')).toContainText('3. satır. Komutun sonuna parantez ekle.');
  await editor.fill((await editor.inputValue()).replace('peynir_ekle', 'peynir_ekle()'));
  await run.click();
  await expect(page.getByText('Pizza hazır!', { exact: true })).toBeVisible();
  await expect(dish).toHaveAttribute('src', /pizza-box/);
  await page.getByRole('button', { name: 'Sushi tezgâhına geç' }).click();

  await expect(dish).toHaveAttribute('src', /sushi-0/);
  await run.click();
  await expect(page.getByRole('alert')).toContainText('3. satır.');
  const withColon = (await editor.inputValue()).replace('range(3)', 'range(3):');
  await editor.fill(withColon);
  await run.click();
  await expect(page.getByRole('alert')).toContainText('dört boşluk');
  await editor.fill(withColon.replace('\nsomon_ekle', '\n    somon_ekle'));
  await run.click();
  if (testInfo.project.name !== 'small-phone') {
    await expect(page.locator('img[src*="panda-work-"]').last()).toBeVisible();
    await expect(dish).toHaveAttribute('src', /sushi-[234]/);
    await expect(page.locator('img[src*="panda-chop-"]').last()).toBeVisible();
  }
  await expect(page.getByText('Sushi hazır. İki siparişi de tamamladın!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await expect(dish).toHaveAttribute('src', /sushi-6/);
  await expect(page.locator('img[src*="panda-yes-"]').last()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('sushi.png'), fullPage: true });

  await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Kod Mutfağı, tamamlandı/ })).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  const saved = reopened.getByRole('button', { name: /^Kod Mutfağı, tamamlandı/ });
  await expect(saved).toBeVisible({ timeout: 40_000 });
  await saved.click();
  await expect(reopened.getByRole('button', { name: '2. bölüm Sushi Tezgâhı' })).toBeEnabled();
  expect(errors).toEqual([]);
});
