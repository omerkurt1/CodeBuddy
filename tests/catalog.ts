import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Anasayfadaki "Bir oyun seç" listesi sayfalıdır (sayfa başına 7 oyun).
 * Aranan oyun düğmesi görünene kadar "Sonraki sayfa" okuna basar ve düğmeyi döndürür.
 */
export async function findInCatalog(page: Page, name: string | RegExp): Promise<Locator> {
  const pager = page.getByTestId('catalog-pager');
  await expect(pager).toBeVisible({ timeout: 45_000 });
  const game = page.getByRole('button', { name });
  const next = pager.getByRole('button', { name: 'Sonraki sayfa', exact: true });
  for (let step = 0; step < 10; step += 1) {
    if ((await game.count()) > 0 || !(await next.isEnabled())) break;
    await next.click();
  }
  return game;
}
