CodeBuddy, 8–12 yaşındaki çocukların mini oyunlar oynayarak kodlama öğrenebileceği Türkçe bir mobil uygulama projesi. Çocuklar oyun içinde kısa kodlar yazıp çalıştıracak, yaptıkları değişikliklerin sonucunu görecek ve hata yaptıklarında yeniden deneyebilecek. Özellikle yazılım kurslarına zaman veya bütçe ayıramayan ailelerin çocuklarına evde kendi hızlarında pratik yapabilecekleri bir seçenek sunmak istiyoruz.

Her oyunun kendine özgü bir görseli olacak ve çocuk ilgisini çeken oyunu seçip doğrudan başlayabilecek. Bir oyunda nişan alma mekaniğini kodla birleştirebilir, başka bir oyunda sırayla yapılması gereken hamleleri kod satırlarına dönüştürebiliriz. Göreve göre çocuk hazır bir kodu düzenleyecek, eksik bir ifadeyi tamamlayacak veya kısa bir komutu kendisi yazacak. 

Çocuk takıldığında ekibin hazırladığı çözüm yolunu inceleyebilecek veya sohbet asistanına soru sorabilecek. Asistan, açıklamasını çocuğun oynadığı göreve, varsa son hatasına ve o görev için hazırlanan çözüm yoluna dayandıracak.
Teknoloji yığını 
Alan	                     Teknoloji	                                      CodeBuddy’deki görevi
Mobil uygulama	React Native, Expo, TypeScript, Expo Router	Android ve iOS için oyunları, kod ekranını ve uygulama içi geçişleri geliştirmek.
Cihazda veri saklama	SQLite (expo-sqlite)	Oyun ilerlemesini ve uygulama ayarlarını telefonda saklamak.
Sunucu ve API	Node.js LTS, Express, TypeScript	Mobil uygulamadan gelen istekleri karşılamak ve sohbet asistanını çalıştırmak.
Sunucu veri tabanı	MySQL, Prisma ORM	Sunucuda tutulacak verileri ve veri tabanı şemasındaki değişiklikleri yönetmek.
Test	Vitest, Maestro	Oyun kurallarını ve mobil uygulamadaki ekran akışlarını test etmek.
Kod ve otomasyon	GitHub, GitHub Actions	Kod tabanını tutmak ve otomatik kontrolleri çalıştırmak.
Mobil test dağıtımı	EAS Build, EAS Update	Telefona kurulabilen test sürümlerini hazırlamak ve uyumlu güncellemeleri dağıtmak.
Web önizlemesi	Vercel	Web uyumlu bir demo hazırlandığında tarayıcıdan açılabilen test bağlantısı paylaşmak.


Mini oyunlar ve hazır çözüm yolları çevrimdışı çalışacak. Sohbet asistanı için internet bağlantısı gerekecek. Mobil uygulama, sunucudaki verilere Express API üzerinden erişecek. Yapay zekâ servisinin API anahtarı sunucuda tutulacak.

## Expo prototipini çalıştır

Node.js 24 ile proje klasöründe şu komutları çalıştır.

```sh
npm ci
npm run web -- --port 8081
```

[Kod Ormanı girişini](http://localhost:8081/giris) aç. **Deneme bilgilerini doldur** düğmesi örnek alanları doldurur. **Oyuna gir** veya **Misafir olarak oyna** seçildiğinde form kapanır. Yavru kapibara ok taşlarına basarak dereyi geçer ve annesine sarılır. Ardından oyun listesi açılır.

Bu prototip oturum ve oyun ilerlemesini SQLite ile cihazda saklar. Giriş için deneme hesabını kullan. Tarayıcıda ikinci bir CodeBuddy sekmesi açarsan ilk sekme kapanana kadar bekleme ekranı görürsün.

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

Tarayıcı testleri için Chrome kurulu olmalı ve Expo sunucusu 8081 numaralı portta çalışmalı. Testler girişten oyun listesine geçişi, animasyonda hareket azaltma ayarını ve iki sekme arasında SQLite kaydının korunduğunu denetler.

### Orman animasyonunu yeniden oluştur

Animasyon kaynağı `tools/giris-animasyonu/orman.mjs` dosyasında. Chrome kuruluysa proje klasöründe aşağıdaki komutlarla WebP dosyalarını yeniden üretebilirsin.

```sh
npm install --prefix .impeccable/render-tools --no-save --no-package-lock three@0.187.0 sharp@0.34.5
node tools/giris-animasyonu/render.cjs --forest
```
