import { expect, test } from '@playwright/test';

test('arena pauses between waves and the first successful hit spends its aura', async ({ page }, info) => {
  await page.goto('/oyunlar');
  await page.getByRole('button', { name: /^Çizgi Arenası’nı oyna/ }).click();
  await expect(page.getByRole('heading', { name: 'Selam, ben Buddy!' })).toBeVisible();
  const board = page.getByTestId('lesson-blackboard').locator('img').first();
  await expect.poll(() => board.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
  await expect(page.getByRole('heading', { name: 'Bir sayı sınırı geçti mi?' })).toBeVisible();
  await page.getByRole('button', { name: 'Arenaya gir' }).click();
  await page.getByRole('button', { name: 'Dövüşe başla' }).click();

  const kick = page.getByRole('button', { name: 'Tekme' });
  const intermission = page.getByRole('heading', { name: 'Dalga bitti!' });
  await expect(kick).toBeEnabled();
  await expect(intermission).toHaveCount(0);
  if (info.project.name === 'desktop') {
    const scene = page.getByTestId('cizgi-sahne');
    const fighter = scene.locator('img[src*="fighter."]');
    const animation = await fighter.evaluate((image) => image.closest<HTMLElement>('[style*="overflow: hidden"]')!.style.top);
    await page.keyboard.press('KeyL');
    await expect.poll(() => fighter.evaluate((image) => image.closest<HTMLElement>('[style*="overflow: hidden"]')!.style.top)).not.toBe(animation);
  }
  for (let i = 0; i < 110 && !await intermission.isVisible(); i++) {
    if (info.project.name === 'desktop') await page.keyboard.press('KeyK');
    else await kick.tap({ timeout: 600 }).catch(() => {});
    await page.waitForTimeout(120);
  }
  await expect(intermission).toBeVisible();
  await page.getByRole('button', { name: 'İpucu', exact: true }).click();
  await expect(page.getByText('2’de kapalı', { exact: false })).toBeInViewport();
  await page.screenshot({ path: info.outputPath('cizgi-soru.png') });
  await page.getByRole('button', { name: '>=', exact: true }).click();
  await page.getByRole('button', { name: 'Güç', exact: true }).click();
  const aura = page.getByTestId('cizgi-aura');
  await expect(aura).toBeVisible();
  await expect(page.getByTestId('cizgi-dalga')).toHaveText('Dalga 2/3');
  await page.screenshot({ path: info.outputPath('cizgi-aura.png') });
  const punch = page.getByRole('button', { name: 'Yumruk' });
  await expect(punch).toBeEnabled();
  for (let i = 0; i < 44 && await aura.isVisible(); i++) {
    if (info.project.name === 'desktop') await page.keyboard.press('KeyN');
    else await punch.tap();
    await page.waitForTimeout(140);
  }
  await expect(aura).toHaveCount(0);
});

test('wrong answers resume play and Buddy explains them from the timed game summary', async ({ page }, info) => {
  await page.goto('/cizgi-arenasi');
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  await page.getByRole('button', { name: 'Dövüşe başla' }).click();
  const kick = page.getByRole('button', { name: 'Tekme' });
  const question = page.getByRole('heading', { name: 'Dalga bitti!' });

  async function finishWave() {
    await expect(kick).toBeEnabled();
    for (let i = 0; i < 130 && !await question.isVisible(); i++) {
      if (info.project.name === 'desktop') await page.keyboard.press('KeyK');
      else await kick.tap({ timeout: 600 }).catch(() => {});
      await page.waitForTimeout(100);
    }
    await expect(question).toBeVisible();
  }

  await finishWave();
  await page.getByRole('button', { name: '>=', exact: true }).click();
  await page.getByRole('button', { name: 'Güç', exact: true }).click();
  await finishWave();
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: '>=', exact: true }).click();
  await expect(page.getByTestId('cizgi-dalga')).toHaveText('Dalga 3/3');
  await expect(page.getByText('Birlikte bakalım', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Oyun özeti' })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByLabel('Doğru 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Yanlış 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel(/^Cevap süresi [1-9]/)).toBeVisible();
  await expect(page.getByLabel(/^Gece Çatıları, dalga 2, yanlış, [1-9].* sn$/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('cizgi-oyun-ozeti.png') });
  await page.getByRole('button', { name: 'Oyun analizi' }).click();
  await expect(page.getByRole('heading', { name: 'Buddy ile oyun analizi' })).toBeVisible();
  await expect(page.getByLabel('Kapibara Buddy')).toBeVisible();
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByText(/Sen “>=” seçtin/)).toBeVisible();
  const analysisBoard = page.getByTestId('lesson-blackboard');
  await expect(analysisBoard.getByText('print(guc >= 5)', { exact: true })).toBeVisible();
  await expect(analysisBoard.getByText('print(guc > 5)', { exact: true })).toBeVisible();
  await expect(page.getByText('print(kombo >= 3)', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('cizgi-buddy-analiz.png') });
  await page.getByRole('button', { name: 'Özete dön' }).click();
  await expect(page.getByRole('heading', { name: 'Oyun özeti' })).toBeVisible();
});
