import { expect, test } from '@playwright/test';

test('casts the hook, offers one extra grab and records the lesson', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/oyunlar');
  await page.getByRole('button', { name: /^Hazine Avcısı dersi,/ }).click();
  await page.getByRole('button', { name: 'Oyuna geç', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hazine Avcısı' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('magara.png') });
  await page.getByRole('button', { name: 'Kazıya başla' }).click();
  const cast = page.getByRole('button', { name: 'Kancayı fırlat' });
  for (let i = 0; i < 5; i++) await cast.click();
  await expect(page.getByRole('heading', { name: 'Bir kanca hakkı daha' })).toBeVisible();
  await page.getByRole('button', { name: 'ganimet', exact: true }).click();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByText('Bir kanca hakkı daha kazandın!')).toBeVisible();
  await cast.click();
  await expect(page.getByRole('button', { name: 'Yeni kazı' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Hazine Avcısı dersi, tamamlandı' })).toBeVisible();
  expect(errors).toEqual([]);
});
