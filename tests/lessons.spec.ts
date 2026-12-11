import { expect, test } from '@playwright/test';

test('the Python route opens three intros, preserves drafts and saves completed lessons', async ({ page }, info) => {
  page.setDefaultTimeout(15_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Öğrenme rotasına git' }).click({ timeout: 45_000 });
  const titles = ['Hazine Avcısı', 'Yem Sayacı', 'Dans Kombosu'];
  const topics = ['İlk Python kodum', 'Değişkenler', 'Hareketleri sırala'];
  await expect(page.getByRole('heading', { name: 'Python öğrenme rotası' })).toBeVisible({ timeout: 45_000 });
  for (const [index, title] of titles.entries()) {
    await page.getByRole('button', { name: new RegExp('^' + title + ' dersi,') }).click();
    await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
    await expect(page.getByRole('heading', { name: topics[index], exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Python kodu' })).toHaveCount(0);
    if (index < 2) await page.screenshot({ path: info.outputPath('anlatim-' + index + '.png') });
    await page.getByRole('button', { name: 'Oyuna geç', exact: true }).click();

    if (index === 0) {
      // Ders, değişen bonus soruyu doğru cevaplamayı gerektirir; burada yalnızca oyunun açıldığı denetlenir.
      await expect(page.getByRole('button', { name: 'Kazıya başla' })).toBeVisible();
      await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
      await expect(page.getByRole('button', { name: /^Hazine Avcısı dersi, Python/ })).toBeVisible();
      continue;
    } else if (index === 2) {
      await page.getByRole('button', { name: 'Sesi kapat' }).click();
      for (let i = 1; i <= 4; i++) {
        await page.getByRole('button', { name: 'Selam', exact: true }).click();
        await page.getByRole('button', { name: i + '. yuva, boş' }).click();
      }
      await page.getByRole('button', { name: 'Dansı oynat' }).click();
      await expect(page.getByText('Kombo tamam!', { exact: true })).toBeVisible();
    } else {
      const editor = page.getByRole('textbox', { name: 'Python kodu' });
      const run = page.getByRole('button', { name: 'Kodu çalıştır', exact: true });
      await run.click();
      await expect(run).toBeEnabled();
      await expect(page.getByRole('alert')).toBeVisible();

      const corrected = (await editor.inputValue()).replace('yedek', 'sayac');
      await editor.fill(corrected);
      await page.getByRole('button', { name: 'Konuyu hatırla' }).click();
      await page.getByRole('button', { name: 'Oyuna dön' }).click();
      await expect(editor).toHaveValue(corrected);

      await run.click();
      await expect(page.getByText('İki deneme de doğru.', { exact: false })).toBeVisible();
      await expect(page.getByTestId('farm-grain')).toHaveCount(3);
      await page.getByRole('button', { name: /Sayaç: 6 yem/ }).click();
      await expect(page.getByTestId('farm-grain')).toHaveCount(6);
      await page.screenshot({ path: info.outputPath('yem-sayaci-sonuc.png') });
    }

    await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
    await expect(page.getByRole('button', { name: title + ' dersi, tamamlandı' })).toBeVisible();
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Öğrenme rotasına git' }).click();
  await expect(page.getByLabel('2 ders tamamlandı')).toBeVisible();
  await page.getByRole('button', { name: 'Yem Sayacı dersi, tamamlandı' }).click();
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  await expect(page.getByRole('textbox', { name: 'Python kodu' })).toBeVisible();
  expect(errors).toEqual([]);
});
