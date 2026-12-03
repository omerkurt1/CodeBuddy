import { expect, test } from '@playwright/test';

test('the duck jumps in the parkour and gets one Python-based retry', async ({ page }, info) => {
  await page.goto('/oyunlar');
  await page.getByRole('button', { name: 'Bulut Parkuru’nu oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Metinden sayıya' })).toBeVisible();
  await page.getByRole('button', { name: 'Parkura geç' }).click();
  const stage = page.getByTestId('bulut-stage');
  await expect(stage.locator('canvas')).toBeVisible();
  const board = await stage.boundingBox();
  if (!board) throw new Error('Parkur görünmüyor.');
  await page.getByRole('button', { name: 'Koşuya başla' }).click();
  const progress = page.getByTestId('bulut-progress');
  await expect.poll(async () => Number(await progress.getAttribute('aria-valuenow')), { intervals: [12] }).toBeGreaterThan(292);
  if (info.project.name === 'desktop') await page.keyboard.press('ArrowUp');
  else await page.touchscreen.tap(board.x + board.width / 2, board.y + board.height / 2);
  await expect.poll(async () => Number(await progress.getAttribute('aria-valuenow')), { intervals: [25] }).toBeGreaterThan(380);
  await page.screenshot({ path: info.outputPath('bulut-oyun.png') });
  const question = page.getByRole('heading', { name: 'Bir can daha' });
  await expect(question).toBeVisible();
  await page.screenshot({ path: info.outputPath('bulut-soru.png') });
  await page.getByRole('button', { name: 'int', exact: true }).click();
  await expect(page.getByText('Ekstra can kullanıldı')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zıpla' })).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Koşu bitti' })).toBeVisible();
  await expect(question).toHaveCount(0);
});
