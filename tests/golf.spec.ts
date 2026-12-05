import { expect, test, type Page } from '@playwright/test';

async function putt(page: Page, fraction: number, touch: boolean) {
  const target = await page.getByTestId('golf-ball').boundingBox();
  const board = await page.getByTestId('golf-board').boundingBox();
  if (!target || !board) throw new Error('Golf topu görünmüyor.');
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const distance = board.width / 8 * 1.15 * fraction;
  if (touch) {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + distance }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distance, { steps: 5 });
    await page.mouse.up();
  }
}

test('controlled shots stay in play and full power applies the answer to the locked shot', async ({ page }, info) => {
  await page.goto('/oyunlar');
  await page.getByRole('button', { name: 'Çek Bırak Golf’ü oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Selam, ben Buddy!' })).toBeVisible();
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  const touch = info.project.name !== 'desktop';
  await putt(page, .89, touch);
  await expect(page.getByRole('heading', { name: 'Top delikte!' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oyun özeti', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tam güç!' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sonraki saha' }).click();
  await expect(page.getByText('2/3 · Taşlı Viraj', { exact: true })).toBeVisible();
  await putt(page, 1.35, touch);
  await expect(page.getByRole('heading', { name: 'Tam güç!' })).toBeVisible();
  await expect(page.getByText('Vuruş 0', { exact: true })).toBeVisible();
  await expect(page.getByLabel(/saniye kaldı/)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('golf-event.png') });
  await page.getByRole('button', { name: '10', exact: true }).click();
  await expect(page.getByText('Güç %110', { exact: true })).toBeVisible();
  await expect(page.getByText('Vuruş 1', { exact: true })).toBeVisible();
  await expect(page.getByTestId('golf-ball')).toBeVisible();
  await page.getByRole('button', { name: 'Sahayı baştan oyna' }).click();
  await putt(page, 1.35, touch);
  await expect(page.getByLabel(/saniye kaldı/)).toBeVisible();
  await page.getByRole('button', { name: '90', exact: true }).click();
  await expect(page.getByText('Güç %90', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('golf-course.png') });
  await expect(page.getByTestId('golf-ball')).toBeVisible();
  await page.getByRole('button', { name: 'Sahayı baştan oyna' }).click();
  await putt(page, 1.35, touch);
  await expect(page.getByRole('heading', { name: 'Tam güç!' })).toBeVisible();
  await page.clock.setFixedTime(new Date(Date.now() + 20000));
  await expect(page.getByText('Süre doldu. Bu vuruş %90 güçle çıktı.')).toBeVisible();
  await expect(page.getByText('Vuruş 1', { exact: true })).toBeVisible();
});
