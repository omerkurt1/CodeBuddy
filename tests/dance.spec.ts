import { expect, test } from '@playwright/test';
import { findInCatalog } from './catalog';

test('builds a personal choreography with cards and saves the completed dance', async ({ page, context }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/oyunlar');
  await (await findInCatalog(page, 'Dans Kombosu’nu oyna')).click();
  await expect(page.getByRole('heading', { name: 'Dans Kombosu' })).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  const stage = page.getByRole('img', { name: 'X Bot’un dans sahnesi' });
  await expect(stage).toBeVisible();
  const idle = stage.locator('img[src*="xbot-idle"]');
  await expect.poll(() => idle.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(384);
  await page.getByRole('button', { name: 'Sesi kapat' }).click();
  const play = page.getByRole('button', { name: 'Dansı oynat' });
  await expect(play).toBeDisabled();

  const source = page.getByRole('button', { name: 'Selam', exact: true });
  const target = page.getByRole('button', { name: '1. yuva, boş' });
  await source.scrollIntoViewIfNeeded();
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  if (info.project.name === 'desktop') {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 15 });
    await page.mouse.up();
  } else {
    const touch = await context.newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (let i = 1; i <= 12; i++) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
        x: start.x + (end.x - start.x) * i / 12, y: start.y + (end.y - start.y) * i / 12,
      }] });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
  await expect(page.getByRole('button', { name: '1. yuva, Selam' })).toBeVisible();

  for (const [i, name] of ['Final pozu', 'Selam', 'Ayak oyunu'].entries()) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('button', { name: (i + 2) + '. yuva, boş' }).click();
  }
  await page.screenshot({ path: info.outputPath('koreografi.png') });
  await play.click();
  await expect(page.getByTestId('dance-clip-giris')).toBeVisible();
  await expect(page.getByTestId('dance-clip-final_pozu')).toBeVisible();
  const footwork = page.getByTestId('dance-clip-ayak_oyunu');
  await expect(footwork).toBeVisible();
  await expect(footwork.locator('img[src*="xbot-footwork"]')).toBeVisible();
  await page.screenshot({ path: info.outputPath('ayak-oyunu.png') });
  await expect(page.getByText('Kombo tamam!', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Oyun özeti' }).click();
  await expect(page.getByLabel('Doğru 0', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Oyun analizi' }).click();
  await expect(page.getByText(/Her hareket iki vuruş sürdü/)).toBeVisible();
  await page.getByRole('button', { name: 'Özete dön' }).click();
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
  await expect(await findInCatalog(page, 'Dans Kombosu, tamamlandı. Tekrar oyna')).toBeVisible();
  await page.reload();
  await expect(await findInCatalog(page, 'Dans Kombosu, tamamlandı. Tekrar oyna')).toBeVisible();
  expect(errors).toEqual([]);
});
