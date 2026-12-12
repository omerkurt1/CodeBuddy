import { expect, test } from '@playwright/test';
import { findInCatalog } from './catalog';

test('two dart players get three turns and separate bonus questions', async ({ page }, info) => {
  await page.goto('/oyunlar');
  await (await findInCatalog(page, 'İki Kişilik Dart oyna')).click();
  await page.getByRole('button', { name: 'Düelloyu başlat' }).click();
  await page.screenshot({ path: info.outputPath('dart.png') });
  const orange = page.getByRole('button', { name: 'Turuncu atsın' });
  const blue = page.getByRole('button', { name: 'Mavi atsın' });
  await orange.click();
  await blue.click();
  await orange.click();
  await expect(page.getByRole('heading', { name: 'Bonus halkası' })).toBeVisible();
  await page.getByRole('button', { name: '+', exact: true }).click();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await blue.click();
  await page.getByRole('button', { name: 'Pas geç' }).click();
  await orange.click();
  await blue.click();
  await page.getByRole('button', { name: 'Oyun özeti' }).click();
  await expect(page.getByLabel('Doğru 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Yanlış 0', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: 'Rövanş' }).click();
  await expect(orange).toBeVisible();
});

test('basket accepts a swipe and grants a sixth shot for correct Python', async ({ page, context }, info) => {
  await page.goto('/oyunlar');
  await (await findInCatalog(page, 'Basket Atma oyna')).click();
  const court = page.getByTestId('basket-court');
  const size = (await court.boundingBox())!;
  const x = size.x + size.width * .26;
  const y = size.y + size.height * .82;
  if (info.project.name === 'desktop') {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 1, y - 111, { steps: 18 });
    await page.mouse.up();
  } else {
    const touch = await context.newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 14; i++) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i / 14, y: y - i * 111 / 14 }] });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
  await expect(page.getByText('1 / 5', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('basket.png') });
  const shot = page.getByRole('button', { name: 'Topu at' });
  await shot.click();
  await shot.click();
  await expect(page.getByRole('heading', { name: 'Bonus atış' })).toBeVisible();
  await page.getByRole('button', { name: 'int', exact: true }).click();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByText('3 / 6', { exact: true })).toBeVisible();
  await expect(page.getByText('Bir atış daha kazandın!')).toBeVisible();
  for (let i = 0; i < 3; i++) await shot.click();
  await page.getByRole('button', { name: 'Oyun özeti' }).click();
  await expect(page.getByLabel('Doğru 1', { exact: true })).toBeVisible();
});
