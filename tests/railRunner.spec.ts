import { expect, test } from '@playwright/test';

test('three uninterrupted sections lead to one code moment and the run resumes', async ({ page }, testInfo) => {
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ray Koşusu’nu oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Selam, ben Buddy!' })).toBeVisible();
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  const stage = page.getByTestId('rail-course');
  const section = page.getByTestId('rail-section');
  const event = page.getByRole('heading', { name: 'Makası aç!' });
  await expect(stage).toBeInViewport({ ratio: .95 });
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(section).toHaveText('Parkur 1 / 3');
  await expect(event).toHaveCount(0);
  if (testInfo.project.name === 'desktop') {
    await page.keyboard.press('ArrowLeft');
  } else {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 240, y: 420 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 175, y: 420 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 95, y: 420 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
  await page.screenshot({ path: testInfo.outputPath('run.png') });
  await expect(section).toHaveText('Parkur 2 / 3');
  await expect(event).toHaveCount(0);
  await page.getByRole('button', { name: 'Sağa geç' }).click();
  await expect(section).toHaveText('Parkur 3 / 3');
  await expect(event).toHaveCount(0);
  await page.getByRole('button', { name: 'Sağa geç' }).click();
  const warning = page.getByTestId('rail-question-warning');
  await expect(warning).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zıpla' })).toBeEnabled();
  await expect(event).toBeVisible();
  await expect(warning).toHaveCount(0);
  await expect(page.getByText('makasi_ac()', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zıpla' })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('quick-event.png') });
  await page.getByRole('button', { name: 'Büyük veya eşittir' }).click();
  await expect(page.getByText('Makas açıldı. 3 yıldız kazandın!')).toBeVisible();
  await expect(section).toHaveText('Son düzlük');
  await expect(event).toHaveCount(0);
  await page.getByRole('button', { name: 'Sağa geç' }).click();
  await expect(page.getByRole('heading', { name: 'Finiş!' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
});
