import { expect, test } from '@playwright/test';

const games = [
  { button: 'Oda Atölyesi’ni oyna', intro: 'Bir listeyi sırayla gez', rejected: '1. yere', success: 'Oda hazır!', next: 'Sonraki sipariş', path: 'oda' },
];

for (const game of games) {
  test(`${game.path} teaches the concept, shows the first error and replays fixed Python`, async ({ page }, testInfo) => {
    await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: new RegExp('^' + game.button) }).click();
    await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
    await expect(page.getByRole('heading', { name: game.intro })).toBeVisible();
    const editor = page.getByRole('textbox', { name: 'Python kodu' });
    await expect(editor).toHaveCount(0);
    await page.getByRole('button', { name: 'Oyuna geç' }).click();
    const art = page.getByTestId('playground-background').locator('img').first();
    await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1440);
    const play = page.getByRole('button', { name: 'Çalıştır' });
    const next = page.getByRole('button', { name: game.next });
    await expect(next).toHaveCount(0);
    await play.click();
    await expect(page.getByRole('alert')).toContainText(game.rejected);
    await expect(next).toHaveCount(0);
    await page.getByRole('button', { name: 'İpucu', exact: true }).click();
    await page.getByRole('button', { name: 'Çözümü göster' }).click();
    await page.getByRole('button', { name: 'Çözümü editöre al' }).click();
    const fixed = await editor.inputValue();
    await page.getByRole('button', { name: 'Konuyu hatırla' }).click();
    await page.getByRole('button', { name: 'Oyuna dön' }).click();
    await expect(editor).toHaveValue(fixed);
    await play.click();
    await expect(page.getByText(game.success, { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
    await next.click();
    await expect(editor).toHaveValue(fixed);
    await play.click();
    await expect(page.getByText('Tamamlanan 2/', { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.screenshot({ path: testInfo.outputPath(`${game.path}.png`), fullPage: true });
  });
}
