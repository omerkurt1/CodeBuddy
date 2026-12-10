import { expect, test } from '@playwright/test';

test('mahalle kargo opens the 3D bicycle paper route, starts driving, and accepts drift & throw controls', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Mahalle Kargo’yu oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Selam, ben Buddy!' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Oyuna geç', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Mahalle Kargo' })).toBeVisible();
  await expect(page.getByTestId('paper-route-stage')).toBeVisible();
  await page.getByRole('button', { name: 'Turu başlat' }).click();

  await expect(page.getByText('0 / 7 gazete')).toBeVisible();

  // Drive, drift, and throw newspaper at the first mailbox
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(550);
  await page.keyboard.down('KeyD');
  await page.keyboard.down('Space');
  await page.waitForTimeout(600);
  await page.keyboard.up('Space');
  await page.keyboard.up('KeyD');
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(700);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: testInfo.outputPath('mahalle-kargo-3d.png') });
  expect(errors).toEqual([]);
});
