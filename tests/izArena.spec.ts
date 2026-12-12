import { expect, test } from '@playwright/test';
import { findInCatalog } from './catalog';

test('an arena crash opens a single Python revival and correct code returns the rider', async ({ page }, info) => {
  await page.goto('/oyunlar');
  await (await findInCatalog(page, 'İz Arenası’nı oyna')).click();
  await expect(page.getByRole('heading', { name: 'Selam, ben Buddy!' })).toBeVisible();
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  await expect(page.getByText('3 rakip kaldı')).toBeVisible();
  for (const id of [0, 1, 2, 3]) await expect(page.getByTestId(`iz-bike-${id}`)).toBeVisible();
  await page.getByRole('button', { name: 'Maçı başlat' }).click();
  await expect(page.getByRole('button', { name: 'Sola dön' })).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Bir can daha' })).toHaveCount(0);
  if (info.project.name === 'desktop') await page.keyboard.press('ArrowRight');
  else await page.getByRole('button', { name: 'Sağa dön' }).tap();
  await expect(page.getByTestId('iz-bike-0')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await page.screenshot({ path: info.outputPath('iz-match.png') });
  const question = page.getByRole('heading', { name: 'Bir can daha' });
  await expect(question).toBeVisible();
  await expect(page.getByTestId('iz-bike-0')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('iz-revive.png') });
  await page.getByRole('textbox', { name: 'Python cevabı' }).fill('and');
  await page.getByRole('button', { name: 'Cevabı gönder' }).click();
  await expect(page.getByLabel('Geri dönüş hakkı 0')).toBeVisible();
  await expect(page.getByTestId('iz-bike-0')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Maç bitti' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await expect(question).toHaveCount(0);
});
