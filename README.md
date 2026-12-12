CodeBuddy, 8–12 yaşındaki çocukların mini oyunlar oynayarak kodlama öğrenebileceği Türkçe bir mobil uygulama projesi. Çocuklar oyun içinde kısa kodlar yazıp çalıştıracak, yaptıkları değişikliklerin sonucunu görecek ve hata yaptıklarında yeniden deneyebilecek. Özellikle yazılım kurslarına zaman veya bütçe ayıramayan ailelerin çocuklarına evde kendi hızlarında pratik yapabilecekleri bir seçenek sunmak istiyoruz.

Her oyunun kendine özgü bir görseli olacak ve çocuk ilgisini çeken oyunu seçip doğrudan başlayabilecek. Bir oyunda nişan alma mekaniğini kodla birleştirebilir, başka bir oyunda sırayla yapılması gereken hamleleri kod satırlarına dönüştürebiliriz. Göreve göre çocuk hazır bir kodu düzenleyecek, eksik bir ifadeyi tamamlayacak veya kısa bir komutu kendisi yazacak. 

Çocuk takıldığında ekibin hazırladığı çözüm yolunu inceleyebilecek veya sohbet asistanına soru sorabilecek. Asistan, açıklamasını çocuğun oynadığı göreve, varsa son hatasına ve o görev için hazırlanan çözüm yoluna dayandıracak.
### Mevcut Çalışan Prototip Teknolojileri

| Alan | Teknoloji | CodeBuddy’deki görevi |
| --- | --- | --- |
| Mobil ve web arayüz | React Native, Expo, TypeScript, Expo Router | Oyunlar, canlı kod akışı, Beceri Karnesi ve ekran geçişleri. |
| Cihazda veri saklama | SQLite (`expo-sqlite`) + PBKDF2 | Oturum, sınıf sıralaması, kavram ustalığı (`concept_mastery`) ve ders ilerlemesini cihazda saklamak. |
| Cihaz içi Python yorumlayıcısı | `@lezer/python` + `lessonPython` + `pythonExplain` | Dış sunucuya veri göndermeden Python sözdizimi ayrıştırma, çocuk dostu hata tanısı ve Türkçe okunuş üretimi. |
| Doğrulama ve test | `node --test`, Playwright, TypeScript (`tsc`) | 50+ birim testi ile oyun/yorumlayıcı kurallarını ve tarayıcı E2E akışlarını doğrulamak. |
| Kod ve otomasyon | GitHub, GitHub Actions, Expo Web | Kod tabanını yönetmek ve otomatik kontrolleri çalıştırmak. |

### Faz 2 / Sunucu Yol Haritası

| Alan | Planlanan Teknoloji | Planlanan görevi |
| --- | --- | --- |
| Sunucu ve API | Node.js LTS, Express, TypeScript | Uzaktan sınıf senkronizasyonu ve uzman onaylı açıklama servisi. |
| Sunucu veritabanı | MySQL, Prisma ORM | Kurumsal izinli araştırma ve kullanıcı kayıtlarını yönetmek. |
| Mobil / Web dağıtım | EAS Build, EAS Update, Vercel | Mağaza test sürümleri ve çevrimiçi demo yayını. |

Mevcut prototipte tüm mini oyunlar, hazır çözüm yolları, Python yorumlayıcısı ve Beceri Karnesi tamamen çevrimdışı olarak cihazda çalışır; çocukların kişisel verileri dış yapay zekâ servislerine gönderilmez.

### Eğitim ve Dil Anlaşılabilirliği Özellikleri

- **Beceri Karnesi (`concept_mastery`):** `Öğrenme Rotası` sekmesinde 5 temel Python kavramındaki (Döngüler ve Koşullar, Değişkenler, Tür Dönüşümü, Listeler, Fonksiyonlar) seviye (Lv.1–Lv.4) ve doğruluk oranı takip edilir.
- **Türkçe Okunuş ve Sözdizimi Renklendirmesi:** Kod kartlarında anahtar kelimeler, metinler, sayılar ve yorumlar renklendirilir; tek dokunuşla her satırın Türkçe okunuşu açılıp kapatılabilir.
- **Çocuk Dostu Python Sözdizimi Tanıları:** Eksik `:`, `if` içinde tek `=`, kapanmamış tırnak/parantez veya girinti hatalarında doğrudan anlaşılır Türkçe yönlendirme ve başarısız test karşılaştırma kartı gösterilir.

### Doğrulama ve Kullanıcı Gözlemi

- **Otomatik teknik doğrulama:** Proje; 52 birim testi (`npm test`), TypeScript tip denetimi (`npm run typecheck`), ESLint (`npm run lint`) ve Playwright tarayıcı akış testleri (`npm run test:e2e`) ile doğrulanır.
- **Pedagojik ayrım:** *Kalkış İzni*, *Kod Mutfağı* ve *Hayvan Çiftliği* gibi doğrudan programlama oyunlarında kod sahneyi belirler; *Mahalle Kargo*, *Drag Yarışı*, *Basket Atma* ve *Bulut Parkuru* ise 4 seviyeli pratik soruları ve canlı kod akışıyla kavramları pekiştirir.
- **Hedef yaş pilotu:** 8–12 yaş grubuyla yapılacak sınıf içi kullanılabilirlik ve öğrenme aktarımı gözlemleri (yardım kullanımı, sözdizimi hata türleri ve yardımsız yeni görev başarısı) ilgili etik/kurum izinleri sonrasında yürütülür.

## Expo prototipini çalıştır

Node.js 24 ile proje klasöründe şu komutları çalıştır.

```sh
npm ci
npm run web -- --port 8081
```

[Kod Ormanı girişini](http://localhost:8081/giris) aç. **Deneme bilgilerini doldur** düğmesi örnek alanları doldurur. **Oyuna gir** veya **Misafir olarak oyna** seçildiğinde form kapanır. Yavru kapibara ok taşlarına basarak dereyi geçer ve annesine sarılır. Ardından oyun listesi açılır.

Bu prototip oturum ve oyun ilerlemesini SQLite ile cihazda saklar. Giriş için deneme hesabını kullan. Tarayıcı yerel kaydı açamazsa geçici olarak oynayabilirsin. İlerlemen yalnızca açık sekmede kalır.

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

Tarayıcı testleri için Chrome kurulu olmalı ve Expo sunucusu 8081 numaralı portta çalışmalı. Testler girişten oyun listesine geçişi, animasyonda hareket azaltma ayarını ve iki sekme arasında SQLite kaydının korunduğunu denetler.

## Python öğrenme rotası

**Oyunlar → Python öğrenme rotası** bölümünde yedi ders var. Her ders kendi Buddy anlatımıyla açılır. Görevi tamamlamak için anlatımı izlemek yeterli değildir. Anlatım ve görev durumu ayrı kaydedilir. Aynı oyunun önceki görevlerine **Serbest demolar** bölümünden ulaşılabilir.

Ders sırası ilk kod ve çağrılar, değişkenler, tür dönüşümü, koşullar, döngüler, listeler ve fonksiyonlar şeklindedir. Müfredat için [Bro Code Python kursu](https://www.youtube.com/watch?v=ix9cRaBkVe0) referans alındı.

- Tilki, kalkış ve dans dersleri, ilgili oyunun Lezer tabanlı ayrıştırıcısını kullanır. Kalkış dersi pil sınırının iki yanını test eder. Dans dersi yanlış tekrarları da sahneye aktarır.
- Yem ve mutfak dersleri, Lezer sözdizimi ağacını yorumlar. Desteklenen alt küme değişken ataması, sınırlı tam sayı ve metin işlemleri, düz listeler, bir girdili `input()`, temel `int()`, pozisyonel parametreli `def` ve `return` ile dersin sahne komutudur. Tam Python çalışma ortamı sunulmaz. Çağrı derinliği, adımlar ve veri boyutu sınırlıdır. Dosya, modül ve ağ erişimi yoktur.
- Yeni bir ders eklemek için kimliğini `src/data/lessonIds.ts` dosyasına, anlatımı ve girdi/çıktı örneklerini `src/data/lessons.ts` dosyasına ekle. Yeni Python yapıları için dil davranışını ve sınırlarını test et.
- Tarayıcı testinde varsayılan adresi değiştirmek için `CODEBUDDY_TEST_URL` ortam değişkenini ayarla.

## Hazine Avcısı

Tilkinin salınan kancasını doğru anda gönderip altınları ve sandıkları yüzeye çek. Turda beş atış var. Son atıştan sonra gelen Python sorusunu doğru cevaplarsan bir hak daha kazanırsın. Normal oyunda 80 puana ulaşınca, öğrenme rotasında ise bonus hakkını kullanınca ilerleme SQLite’a kaydedilir.

Tilki [Vuena Cute Pets & Wildlife ücretsiz paketinden](https://vuena.itch.io/blocky-pets-free), mağara girişi [Kenney Modular Cave Kit](https://kenney.nl/assets/modular-cave-kit), kaya ve sandık [Kenney Pirate Kit](https://kenney.nl/assets/pirate-kit), altın [Yughues / Nobiax Free LowPoly Golds](https://opengameart.org/content/free-lowpoly-golds) paketinden. Bunlar CC0 lisanslı. Yer altı dokusu [Poly Haven Cracked Red Ground](https://polyhaven.com/a/cracked_red_ground) kaynağından uyarlanmış.

## İki Kişilik Dart ve Basket Atma

Dartta iki kişi aynı cihazda sırayla üçer ok atar. İkinci atışındaki Python sorusunu doğru yanıtlayan oyuncu 10 puan kazanır. Basket Atma hem 1 kişilik antrenman hem 2 kişilik aynı cihazda düello modunu destekler. Topu sürükleyerek ya da yön ve güç düğmeleriyle atabilirsin. Üçüncü atıştan sonra doğru Python cevabı 2x Altın Top bonusunu açar.

Dart tahtası [Satyaki Mandal / Poly Haven Dartboard](https://polyhaven.com/a/dartboard), pota ve file [Armory_3D Basket ball and hoop](https://poly.pizza/m/i3LLacyQP4), top [Innerscene Basketball](https://www.innerscene.com/tools/library/3d-parts/basketball-3c93d030) kaynaklarından. Üçü de CC0 lisanslı. Spor ve mağara görselleri kaynak modellerden WebP olarak işlendi. Kareleri yeniden üretmek için kaynak dosyaları aynı klasöre koyup bpy 4.3, Pillow ve 7z okuyabilen tar kurulu ortamda çalıştır.

    python tools/arcade/render.py <kaynak-klasoru>

## Kod Mutfağı

Oyunlar listesinden **Kod Mutfağı** kartını aç. **Pizza Restoranı**'nda fonksiyon çağrısındaki eksik parantezi düzelt. Pizzayı kutulayınca **Sushi Tezgâhı** açılır. İkinci bölümde `for` satırındaki iki noktayı ve somon ekleyen satırın girintisini düzelt.

Python sözdizimi cihazda ayrıştırılır. Yalnızca tarif komutları ve sınırlı `range` döngüleri tezgâhta çalışır. Bölüm tamamlandığında ilerleme mevcut SQLite oturumuna kaydedilir.

| Kullanılan varlık | Kaynak | Kullanım koşulları |
| --- | --- | --- |
| Pizza, fırın ve tezgâh eşyaları | [Pizza Cafe, Voloshka](https://viravoloshyn.itch.io/low-poly-cafe-asset) | Kişisel ve ticari projelerde ücretsiz kullanım. |
| Peynir parçaları | [KayKit Restaurant Bits, Kay Lousberg](https://kaylousberg.itch.io/restaurant-bits) | CC0. |
| Kapalı pizza kutusu | [Cozy Pizza Shop Kit ücretsiz örneği, Lumenverse Games](https://lumenversegames.itch.io/cozy-pizza-shop-kit-free) | Uygulama içinde kullanıma izin verilir. Kaynak varlık dosyalarının yeniden dağıtımı kısıtlıdır. |
| Panda, malzemeler ve sushi eşyaları | [Sushi Restaurant Kit, Quaternius](https://quaternius.com/packs/sushirestaurantkit.html) | CC0. |

Tezgâhlar, malzemeler ve panda animasyonları WebP kareleri olarak gelir. `bpy==4.3.0`, `numpy<2` ve `Pillow` kurulu Python 3.11 ortamında, kaynak ZIP dosyalarını içeren klasörü vererek kareleri yenileyebilirsin.

```sh
python -B tools/kitchen/render.py --sources <kaynak-klasoru>
```

## Dans Kombosu

Dört boş yuvayı hareket kartlarıyla doldurup sekiz vuruşluk koreografini oluştur. Kartları sürükleyebilir veya karta ve yuvaya dokunabilirsin. **Dansı oynat** dediğinde X Bot seçtiğin sırayı takip eder. Gösteri bitince ilerleme SQLite’a kaydedilir.

- X Bot, [Adobe Mixamo](https://www.mixamo.com/) karakteri. Oyunda karakterin Blender’da renklendirilip WebP’ye dönüştürülmüş kareleri kullanılır. Kullanım bilgileri [Adobe Mixamo SSS](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) sayfasında.
- Giriş, ayak oyunu ve final [Carnegie Mellon Graphics Lab, Subject 85](https://mocap.cs.cmu.edu/search.php?subjectnumber=85) oturumunun 03, 04 ve 10 numaralı kayıtlarından uyarlandı. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- Önceki prototipin arşiv sahnesindeki modeller [Vuena Blocky Characters](https://vuena.itch.io/blocky-characters-free-sample) (CC0) ve [Joshua Burke, Robot Boy](https://sketchfab.com/3d-models/ddr-inspired-robot-boy-animated-b64532fa5544443aab20a849a8eaa0c5) (CC BY 4.0) kaynaklarından, yan adım CMU Subject 05 / Trial 11 kaydından.

Sahneyi yeniden üretmek için CMU’dan `85.asf`, `85_03.amc`, `85_04.amc` ve `85_10.amc` dosyalarını aynı klasöre indir. Blender Python ortamında çalıştır.

```sh
python -B tools/dance/breakdance.py --xbot "X Bot.fbx" --capture <kaynak-klasoru>
```

## Kalkış İzni

**Oyunlar → Kalkış İzni** kartını aç. `kontrol.py` dosyasındaki koşulu düzelt. Python ayrıştırıcısı dört pil seviyesini denetler, seçtiğin seviyenin sonucu kontrol odasında veya hangarda oynar. Dört sonuç doğruysa ilerleme SQLite'a kaydedilir.

Finn ve gemisi [Quaternius Ultimate Space Kit](https://quaternius.com/packs/ultimatespacekit.html), bilgisayar, pencere, kapı ve fan [Modular Sci-Fi MegaKit Standard](https://quaternius.com/packs/modularscifimegakit.html) paketinden. İki paket de CC0. Model kaynakları Blender'da işlenerek WebP sahnelerine dönüştürüldü.

Kaynak ZIP dosyalarını aynı klasöre koyup `bpy==4.3.0`, `numpy<2` ve `Pillow` kurulu Python 3.11 ortamıyla çalıştır.

```sh
python -B tools/launch/render.py --sources <kaynak-klasoru>
```

## Drag Yarışı görselleri

Spor Sedan, Formula ve Fütürist [Kenney Car Kit](https://kenney.nl/assets/car-kit) paketinden. Kokpitin [gaz pedalı](https://grab3d.com/models/vehicles/car-pedals/) ve [vitesi](https://grab3d.com/models/vehicles/gear-shift/) Grab3D’den. Bu kaynaklar CC0 lisanslı. Grab3D parçaları Blender betikleriyle modellenmiş. Üreticinin lisans metnine göre betikleri yazarken yapay zekâdan yardım alınmış. Geometri ve dokular üretken yapay zekâyla oluşturulmamış.

Kaynak klasöründe `car-pedals.glb`, `gear-shift.glb`, `kenney-sedan-sports.glb`, `kenney-race.glb` ve `kenney-race-future.glb` dosyalarını, ayrıca Kenney’nin `Textures/colormap.png` dokusunu bulundur. Görselleri yeniden işlemek için Chrome kurulu ortamda aşağıdaki komutu çalıştır.

```sh
node tools/drag-race/render-cockpit.cjs <kaynak-klasoru>
```

## Hayvan Çiftliği

**Oyunlar → Hayvan Çiftliği** kartından aç. `ciftlik.py` içindeki koyun çağrısını düzelt. Tavuk ve civciv, koyun, inek ve ördek sahnede sırayla hareket eder. Tamamlanan görev mevcut SQLite oturumunda saklanır.

- Tavuk, civciv, koyun ve ağaçlar [Quaternius Cube World Kit](https://quaternius.com/packs/cubeworldkit.html), inek [LowPoly Animated Animals](https://quaternius.itch.io/lowpoly-animated-animals), çiftlik yapıları [Farm Buildings Pack](https://quaternius.com/packs/farmbuildings.html) paketinden. Üç kaynak da CC0.
- Ördek, wisdom3D’nin [Lowpoly Duck (animated)](https://sketchfab.com/3d-models/lowpoly-duck-animated-0242fe38361c4bdabadcfddb42eb3325) modeli. Creative Commons Attribution (CC BY). Model ve yürüyüşü ölçeklenip döndürüldü ve Blender’da karelere işlendi.

Kaynak ZIP’leri aynı klasöre koy. `bpy==4.3.0` ve `Pillow` kurulu Python 3.11 ortamında çalıştır.

```sh
python -B tools/farm/render.py --sources <kaynak-klasoru>
```

### Orman animasyonunu yeniden oluştur

Animasyon kaynağı `tools/giris-animasyonu/orman.mjs` dosyasında. Chrome kuruluysa proje klasöründe aşağıdaki komutlarla WebP dosyalarını yeniden üretebilirsin.

```sh
npm install --prefix .impeccable/render-tools --no-save --no-package-lock three@0.187.0 sharp@0.34.5
node tools/giris-animasyonu/render.cjs --forest
```

## Mahalle Kargo

Tarayıcıda bisikletle mahalleyi dolaş, yedi posta kutusuna gazete ulaştır. Virajlarda drift yaparak turbo doldurabilirsin.

Oyun yerleşik 3B bisiklet ve sürücüyle çalışır. İsteğe bağlı BMX görünümü için [VOiD1 Gaming bisiklet paketini](https://void1gaming.itch.io/free-low-poly-bike-models) indir. Paketteki FBX dosyasını `public/models/paper-route/bikes.fbx` olarak, `Textures/PBR MetalicRoughness/1024` altındaki dört dokuyu da aynı klasöre `bikes_basecolor.png`, `bikes_metallic.png`, `bikes_normal.png` ve `bikes_roughness.png` adlarıyla yerleştir. Paket lisansı kaynak dosyaların dağıtımına izin vermediği için Git bu dosyaları yerelde tutar. Jacob sürücü modelinin atıf bilgisi `public/models/paper-route/jacob-license.txt` dosyasındadır.

## Sera Nöbeti

Oyun Alanı’ndan açılır. Python kodu her gün nemi ölçüp hangi bitkileri sulayacağını belirler. Üç senaryoda sıcaklık ve seraya gelen yeni fide su ihtiyacını değiştirir. Editördeki kod tur değiştirince korunur.

Sera modeli Pixor, bitkiler ve su deposu Quaternius, saksı ve sulama kabı Isa Lousberg imzalı CC0 kaynaklardan geliyor. Sera sahnesi 1920 × 1152, ayrı büyüme kareleri 640 × 640 piksel.

Görselleri yeniden üretmek için kaynak ZIP’i ve üç GLB dosyasını aynı klasöre koy. Blender 5.2 veya üstünde sera dosyasını GLB olarak dışa aktar. Python 3.11, `bpy==4.3.0` ve `Pillow` kurulu ortamda çalıştır.

```sh
python -B tools/greenhouse/render.py --sources <kaynak-klasoru> --greenhouse <sera-modeli.glb>
```



### Buddy ile konu anlatımı

Konu anlatımlarındaki kapibara, [CheezeDoge'un Chill Capybara NPC](https://cheezedoge.itch.io/low-poly-chill-capybara) paketinden. Bekleme pozları kaynak animasyondan alınır. Selam ve baş hareketleri Blender'da uyarlanır. Sanatçı kişisel ve ticari kullanıma izin verir.

Kara tahta, kitaplı masa ve silgi [Hatty’nin Stylized School Asset Pack](https://hattylaird.itch.io/stylized-school-asset-pack) koleksiyonundan. Çöp kutusu [Quaternius](https://poly.pizza/m/vlVx279xut) imzalı CC0 model. Başlıklarda [Caveat Bold](https://github.com/googlefonts/caveat) kullanılır (OFL 1.1).

Sınıf görsellerini yeniden üretmek için Blender Python ve Pillow kurulu ortamda çalıştır.

    python -B tools/lesson-mascots/classroom.py "School Pieces (Seperated).zip" "Trashcan by Quaternius - vlVx279xut.glb"

Kareleri yeniden üretmek için Blender Python ve Pillow kurulu ortamda çalıştır.

    python tools/lesson-mascots/buddy.py <Chill_Capybara_NPC.unitypackage>

### Çizgi Arenası

Her biri üç dalgalı üç bölümden oluşan 2D dövüş. Klavyede yön tuşlarıyla ilerle, N (veya Z) ile yumruk at, K (veya X) ile tekme at ve L (veya C) ile sıyrıl. Telefonda arenanın altındaki kontrolleri kullan. Her bölümün ilk iki dalgasından sonra Python karşılaştırmalarını dene. Doğru cevap bir can, tek isabetlik aura ya da son iki bölümün ilk dalga arasında üç savuruşluk bir kılıç kazandırır. Kılıç kuşanılınca karakterin elinde görünür. Kılıç kuşanılıyken N, K ve J ile savur. Üç sıyrılma hakkını art arda harcarsan kondisyonun tamamen dolmasını bekle. Yanlış cevap sonraki dalgaya geçirir. Tur sonundaki özet doğru ve yanlış sayılarını ve cevap sürelerini gösterir. Oyun analizinde Buddy, yanlış soruları örnek kodla anlatır.

Çöp adam kareleri ve şehir arka planı [RGS_Dev’in CC0 paketinden](https://rgsdev.itch.io/animated-stick-figure-character-2d-free-cc0). Yumruk, tekme ve kılıç kareleri paketin kombo ve hava saldırısı animasyonlarından ayrıldı. Aura ve kıvılcım [Kenney Particle Pack](https://kenney.nl/assets/particle-pack) içinden alındı (CC0).

Karakter çizelgelerini yeniden üretmek için Pillow kurulu ortamda `python -B tools/stick-arena-art.py "Stick Figure Character Sprites 2D.zip"` komutunu çalıştır.
