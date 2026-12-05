import { expect, test } from '@playwright/test';

test('the Python route opens seven intros, preserves drafts and saves completed lessons', async ({ page }, info) => {
  page.setDefaultTimeout(15_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/oyunlar', { waitUntil: 'domcontentloaded' });
  const titles = ['Hazine Avcısı', 'Yem Sayacı', 'Yem Hesabı', 'Kalkış İzni', 'Dans Kombosu', 'Pizza Siparişi', 'Sushi Porsiyonu'];
  const topics = ['İlk Python kodum', 'Değişkenler', 'Girdi ve tür dönüşümü', 'Koşullar ve sınır değeri', 'Hareketleri sırala', 'Listeler', 'Fonksiyonlar ve return'];
  const fixes = [
    undefined,
    (value: string) => value.replace('yedek', 'sayac'),
    (value: string) => value.replace('yem + 2', 'int(yem) + 2'),
    (value: string) => value.replace('> 60', '>= 60'),
    undefined,
    (value: string) => value.replace('["peynir"]', '["peynir"] + ekstra'),
    (value: string) => value.replace('return 2', 'return adet * 2'),
  ];
  const wins = ['Hazineyi buldun!', 'İki deneme de doğru.', 'İki deneme de doğru.', 'Kalkış başarılı!', 'Kombo tamam!', 'İki deneme de doğru.', 'İki deneme de doğru.'];
  await expect(page.getByRole('heading', { name: 'Python öğrenme rotası' })).toBeVisible({ timeout: 45_000 });
  for (const [index, title] of titles.entries()) {
    await page.getByRole('button', { name: new RegExp('^' + title + ' dersi,') }).click();
    await page.getByRole('button', { name: 'Buddy’yle hazırlan' }).click();
    await expect(page.getByRole('heading', { name: topics[index], exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Python kodu' })).toHaveCount(0);
    if (index === 0 || index === 2) await page.screenshot({ path: info.outputPath('anlatim-' + index + '.png') });
    await page.getByRole('button', { name: 'Oyuna geç', exact: true }).click();
    const editor = page.getByRole('textbox', { name: 'Python kodu' });
    if (index === 0 || index === 4) {
      if (index === 0) {
        await page.getByRole('button', { name: 'Kazıya başla' }).click();
        for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Kancayı fırlat' }).click();
        await page.getByRole('button', { name: 'ganimet', exact: true }).click();
        await page.getByRole('button', { name: 'Devam et' }).click();
        await page.getByRole('button', { name: 'Kancayı fırlat' }).click();
        await expect(page.getByRole('button', { name: 'Yeni kazı' })).toBeVisible();
      } else {
        await page.getByRole('button', { name: 'Sesi kapat' }).click();
        for (let i = 1; i <= 4; i++) {
          await page.getByRole('button', { name: 'Selam', exact: true }).click();
          await page.getByRole('button', { name: i + '. yuva, boş' }).click();
        }
        await page.getByRole('button', { name: 'Dansı oynat' }).click();
        await expect(page.getByText('Kombo tamam!', { exact: true })).toBeVisible();
      }
      await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
      await expect(page.getByRole('button', { name: title + ' dersi, tamamlandı' })).toBeVisible();
      continue;
    }
    const run = page.getByRole('button', { name: 'Kodu çalıştır', exact: true });
    await run.click();
    await expect(run).toBeEnabled();
    const failure = page.getByRole('alert');
    await expect(failure).toBeVisible();
    if (index === 2) await expect(failure).toContainText('Çalışma hatası');

    const corrected = fixes[index]!(await editor.inputValue());
    await editor.fill(corrected);
    if (index === 2) {
      await page.getByRole('button', { name: 'Konuyu hatırla' }).click();
      await page.getByRole('button', { name: 'Oyuna dön' }).click();
      await expect(editor).toHaveValue(corrected);
    }
    await run.click();
    await expect(page.getByText(wins[index], { exact: false })).toBeVisible();
    if (index === 2) {
      await expect(page.getByTestId('farm-grain')).toHaveCount(6);
      await page.getByRole('button', { name: /Sayaç: "7"/ }).click();
      await expect(page.getByTestId('farm-grain')).toHaveCount(9);
      await page.screenshot({ path: info.outputPath('yem-hesabi-sonuc.png') });
    }
    if (index === 3) await expect(page.getByRole('button', { name: 'Yüzde 61 pil' })).toBeVisible();
    if (index === 6) {
      await expect(page.getByTestId('sushi-portion')).toHaveCount(2);
      await page.getByRole('button', { name: /3 kişilik/ }).click();
      await expect(page.getByTestId('sushi-portion')).toHaveCount(6);
    }
    await page.getByRole('button', { name: 'Oyunlar', exact: true }).click();
    await expect(page.getByRole('button', { name: title + ' dersi, tamamlandı' })).toBeVisible();
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('7 ders tamamlandı')).toBeVisible();
  await page.getByRole('button', { name: 'Yem Hesabı dersi, tamamlandı' }).click();
  await page.getByRole('button', { name: 'Oyuna geç' }).click();
  await expect(page.getByRole('textbox', { name: 'Python kodu' })).toBeVisible();
  expect(errors).toEqual([]);
});
