import { expect, test } from '@playwright/test';

for (const method of ['Oyuna gir', 'Misafir olarak oyna']) {
  test(`${method} formu kapatır ve köprü sahnesinden sonra oyunları açar`, async ({ page }) => {
    await page.goto('/giris', { waitUntil: 'domcontentloaded' });
    const form = page.getByRole('heading', { name: 'Kod Ormanı' });
    await expect(form).toBeVisible({ timeout: 40_000 });
    const boxes = await form.boundingBox();
    const viewport = page.viewportSize()?.width ?? 0;
    if (viewport >= 760) {
      // Masaüstünde panel ekranın ortasında durur.
      expect(boxes?.x).toBeGreaterThan(viewport * 0.25);
      expect(boxes?.x).toBeLessThan(viewport * 0.5);
    } else {
      expect(boxes?.x).toBeLessThan(160);
      // Telefonda site menüsü iki satır olduğu için panel onun hemen altında başlar.
      expect(boxes?.y).toBeLessThan(280);
    }
    if ((page.viewportSize()?.width ?? 0) < 760) {
      const guest = await page.getByRole('button', { name: 'Misafir olarak oyna' }).boundingBox();
      const scenery = await page.getByTestId('orman-bekleyis').boundingBox();
      expect(scenery?.y).toBeGreaterThan((guest?.y ?? 0) + (guest?.height ?? 0));
    }
    if (method === 'Oyuna gir') {
      await page.getByRole('button', { name: 'Hesap oluştur' }).click();
      await page.getByLabel('Oyuncu adı').fill('orman_oyuncu');
      await page.getByLabel('Şifre').fill('kod123');
      await page.getByRole('button', { name: 'Hesap oluştur ve gir', exact: true }).click();
    } else {
      await page.getByRole('button', { name: method, exact: true }).click();
    }
    const scene = page.getByTestId('orman-gecis-animasyonu');
    await expect(scene).toBeVisible();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Atölye', exact: true })).toHaveCount(0);
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    await expect(scene.locator(reduced ? 'img[src*="orman-kucak"]' : 'img[src*="orman-gecisi"]')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bir oyun seç' })).toBeVisible();
  });
}
