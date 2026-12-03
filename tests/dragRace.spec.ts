import { expect, test } from '@playwright/test';

test('the drag cockpit shifts gears and awards nitro before the finish', async ({ page }, info) => {
  await page.goto('/oyunlar');
  await page.getByRole('button', { name: 'Drag Yarışı’nı oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Bir değişkenin değeri nasıl artar?' })).toBeVisible();
  await page.getByRole('button', { name: 'Piste çık' }).click();
  await page.getByRole('button', { name: 'Yarışa başla' }).click();
  const gas = page.getByRole('button', { name: 'Gaz pedalı' });
  const gear = page.getByTestId('drag-gear');
  const speed = page.getByTestId('drag-speed');
  const bounds = await gas.boundingBox();
  if (!bounds) throw new Error('Gaz pedalı görünmüyor.');
  // Exercise the visible pedal before switching to keyboard control for reproducible shifts.
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  if (info.project.name === 'desktop') {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect.poll(async () => Number(await speed.innerText())).toBeGreaterThan(14);
    await page.mouse.up();
  } else {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await expect.poll(async () => Number(await speed.innerText())).toBeGreaterThan(14);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
  await page.keyboard.down('ArrowUp');
  await expect(page.getByText('Şimdi vites yükselt.')).toBeVisible();
  await page.getByRole('button', { name: 'Vites yükselt' }).click();
  await expect(gear).toHaveText('Vites 2');
  await page.screenshot({ path: info.outputPath('drag-cockpit.png') });
  const question = page.getByRole('heading', { name: 'Nitroyu aç!' });
  await expect(question).toBeVisible();
  const before = Number(await speed.innerText());
  await page.getByRole('button', { name: 'Toplama' }).click();
  await expect(page.getByTestId('nitro-flame')).toBeVisible();
  await expect.poll(async () => Number(await speed.innerText())).toBeGreaterThanOrEqual(before + 13);
  await page.screenshot({ path: info.outputPath('drag-nitro.png') });
  await expect(page.getByRole('button', { name: 'Sonraki rakip' })).toBeVisible();
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: 'Sonraki rakip' }).click();
  await expect(page.getByText('Garaj düellosu · 402 m')).toBeVisible();
});
