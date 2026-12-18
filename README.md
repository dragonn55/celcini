# Celcini · Fabricakit ve derin Excel havuzu

Celcini'nin ana gövdesi **Fabricakit**: tarayıcıda oynanan fabrika simülatörü (`/fabricakit/`).
Excel dosyaları "Dosyalar" altında üç rafta durur (`/fabrika/`, `/excel-klinigi/`, `/datakit/`); Datakit'in açılış sayfası
rehberli dersleri de taşır (`/datakit/<ders>/`: Excel sayfası sitede, notlarıyla); Fabrika Motoru'nun dersleri `/motor/` altında
(Fabrika rafından ve ürün sayfasından bağlanır);
tarayıcı araçları `/uzay/` altında (ROTA 3D `/uzay/rota/`, Fabrika İkizi `/uzay/ikiz/`). Üretim Arşivi (`/arsiv/`) fabrikada
sık görülen sorunları belirti, kök neden ve çözüm adımlarıyla konu konu toplar. Mülakat Testi (`/mulakat/`) en sık sorulan
30 mülakat sorusunu Ajan GM'in ağzından sorar ve sonunda raporu yazar.

Celcini sitesinin kaynağı (yayın adresi `https://celcini.vercel.app`; alan adı alınınca `scripts/derle.py` → `SITE` değiştirilir): saf HTML, CSS ve JS. Çerçeve yok. Sayfalar `data/urunler.json`'dan
`scripts/derle.py` ile üretilir ve **derlenmiş HTML depoda durur**; Vercel'de derleme adımı yoktur.
Fabricakit ES modülleriyle yazılmıştır, o da derleme istemez.

## Klasör yapısı

```
data/urunler.json        Tüm ürünler (tek kaynak)
data/arsiv.json          Üretim Arşivi: bölüm → konu → kart (belirti, kök neden, 3 çözüm adımı, ilke)
data/mulakat.json        Mülakat Testi: 30 soru, şıklar (puan, tarz, Ajan GM yorumu), örnek cevaplar, rapor şablonları
data/ingilizce/          Ajan GM İngilizce: kartlar.json (Alaylı cımbız kartları), senaryolar.json, kurallar.json ("şunu derse şunu de")
data/yolculuk/           Ajan GM Soru Yolculuğu: konular.json (5 seviye; 20 konu × 5 seviye × 6 basamaklı soru merdiveni)
data/karne-ornegi.json   Ana sayfadaki karne örneği (scripts/karne-ornegi.mjs üretir; elle düzenlenmez)
data/datakit/            Datakit rehberli dersleri: dersler.json (notlar, sorular, açılış metinleri), sayfalar/<id>.json (Excel dışa aktarımı)
data/motor/              Motor (Fabrika Motoru) rehberli dersleri, aynı yapı
assets/js/rehber/        Rehberli dersler: rehber.js (sayfa, notlar, kilit, soru), tablo.js (Excel ızgarası), grafik.js (SVG grafikler)
assets/css/rehber.css    Rehberli derslerin stili
assets/js/mulakat/       Mülakat Testi: mulakat.js (sorular, rapor, kilit), motor.js (puanlama ve rapor metni; Node'da da çalışır)
assets/css/mulakat.css   Mülakat Testi'nin stili
assets/js/ingilizce/     Ajan GM İngilizce: ingilizce.js (konuşma, mikrofon, sesli cevap, karne), motor.js (karne ve ses seçimi; Node'da da çalışır)
assets/css/ingilizce.css Ajan GM İngilizce'nin stili
assets/js/yolculuk/      Ajan GM Soru Yolculuğu: yolculuk.js (seviye, görüşme, mikrofon, "Anlamadım", karne), motor.js (ses parçaları, karne özeti, seviye ölçüleri ve önerisi, kelime grupları; Node'da da çalışır), deepgram.js ve ses-isci.js (Deepgram canlı ses tanıma), karne-pdf.js (karnenin PDF'i; ilk gerektiğinde yüklenir)
assets/css/yolculuk.css  Ajan GM Soru Yolculuğu'nun stili
api/_dersler/<urun>/     Kilitli dersler (derle.py yazar; statik yayınlanmaz, yalnızca api/ders.js okur)
api/_mulakat/            Mülakat raporunun kilitli metinleri (derle.py yazar; statik yayınlanmaz, yalnızca api/mulakat.js okur)
api/_ingilizce/          Ajan GM İngilizce'nin kartları, senaryoları ve kuralları (derle.py yazar; statik yayınlanmaz, yalnızca api/ingilizce.js okur)
api/_yolculuk/           Soru merdivenleri ve Alaylı kart başlıkları (derle.py yazar; statik yayınlanmaz, yalnızca api/yolculuk.js okur)
mulakat/veri/            Mülakat Testi'nin herkese açık verisi: sorular, şıklar, puanlar (derle.py yazar)
datakit/veri/, motor/veri/  Herkese açık ders dizini ve ücretsiz dersler (derle.py yazar)
fabricakit/js/odalar.js  Fabricakit'in dokuz odası (tek liste; ana sayfadaki oda şeridi de buradan)
fabricakit/              Simülatör: css/, js/, img/ (index.html kabuğu derle.py üretir)
api/                     Vercel işlevleri: erisim-kodu.js, ajan-gm.js, ders.js, mulakat.js, ingilizce.js, yolculuk.js (_ortak.js işlev değildir)
uzay/araclar/_sablon/    Uzay aracı iskeleti (app.js, app.css)
uzay/rota/               ROTA 3D depo toplama rotası: js/ (layout, router, scene3d, ui; ES modülü), css/rota.css (index.html derle.py üretir)
uzay/ikiz/               Fabrika İkizi: js/ (veri, hesap, sahne, arayuz; ES modülü), css/ikiz.css (index.html derle.py üretir)
assets/js/vendor/three/  Three.js r128 (npm three@0.128.0: build/three.min.js, examples/js/controls/OrbitControls.js) ve LICENSE (MIT)
assets/js/vendor/pdfmake/ pdfmake 0.3.16 (npm pdfmake@0.3.16: build/pdfmake.min.js, son satırdaki sourceMappingURL çıkarıldı) ve LICENSE (MIT);
                         Roboto 3.016 alt kümeleri (pdfmake paketindeki Regular, Medium, Italic; pyftsubset --unicodes="U+0020-007E,U+00A0-017F,
                         U+2010-2027,U+2030-203A,U+20AC,U+20BA,U+2122,U+2212" --layout-features=kern --no-hinting) ve OFL.txt (SIL OFL 1.1)
scripts/derle.py         JSON → HTML sayfaları + sitemap.xml (yalnızca Python standart kütüphanesi)
scripts/ikonlar.py       Lucide çizgi ikonları (inline SVG)
scripts/gorsel-uret.py   favicon ve og-cover.png üretimi (Pillow gerekir, yalnızca logo değişince)
scripts/check.js         Yayın öncesi kontrol (SEO etiketleri, kırık link, örnek kayıt sızıntısı, dil kuralları)
scripts/sim-test.mjs     Fabricakit motor testi: 3 oyuncu tipi × 5 gün, kayıt-yükleme, tohum, 1. gün puan dağılımı
scripts/karne-ornegi.mjs Motorun 1. gün karnesinden ana sayfa örneğini üretir (senaryo dosyanın başında)
scripts/rota-test.mjs    ROTA 3D yönlendirici testi: engel dolanma, erişilemeyen göz, optimum ≤ sıralı, Held-Karp = kaba kuvvet
scripts/ikiz-test.mjs    Fabrika İkizi model testi: veri bütünlüğü, 1. gün plan yükü = dosya, akış korunumu, kolların yönü
scripts/ikiz-veri.py     Fabrika Motoru'nun örnekli dosyasından uzay/ikiz/js/veri.js üretir (openpyxl; derlemenin parçası değildir)
scripts/api-test.mjs     api/ işlevlerinin ağsız testi (Claude API sahte fetch ile taklit edilir)
scripts/kod-hash.mjs     Erişim kodu üretimi ve SHA-256 listesi
scripts/mulakat-test.mjs Mülakat Testi: veri ayrımı (açık / kilitli), karar eşikleri, profil, duraksama, rapor metni
scripts/ingilizce-test.mjs Ajan GM İngilizce: gizli sayfa, kart metni sızıntısı, kod, kart bulma, yanıt ayıklama, karne (ağsız)
scripts/yolculuk-test.mjs Ajan GM Soru Yolculuğu: 600 soru, gizli sayfa, basamak sızıntısı, seviye ve uyum, yardım isteği, son basamak, seviyeli karne ve kelime denetimi, PDF tanımı, Deepgram geçici anahtarı ve ses tanıma sonuçları (ağsız)
scripts/rehber-disa-aktar.py  Excel sayfalarını rehber JSON'una çevirir (openpyxl gerekir; derlemenin parçası değildir)
scripts/excel-klinigi/   Excel Kliniği'nin 43 ücretsiz dosyasının derleme betikleri; uret.py hepsini dosyalar/excel-klinigi/'ye üretir
scripts/ses-*.mjs        Ajan GM sesi: ses-cumleler (→ data/ses/cumleler.json), ses-test (liste, JSON, dosyalar)
scripts/ses-piper.py     Ajan GM ses dosyaları, Piper ile (Linux/macOS; model huggingface.co'dan bir kez iner)
scripts/ses-tolga.ps1    Ajan GM ses dosyaları, Windows'ta "Microsoft Tolga" ile
data/ses/cumleler.json   Ajan GM'nin ses dosyası olan 40 sabit cümlesi (ses-cumleler üretir; elle düzenlenmez)
assets/ses/ajan-gm/      Ajan GM ses dosyaları (<id>.mp3; üretim betikleri yazar)
assets/css/style.css     Tüm stiller; palet ve ölçüler :root'ta
assets/js/config.js      Dış bağlantılar (Shopier mağaza, Google Form, e-posta, Instagram)
assets/js/main.js        Mobil menü, bağlantıları uygulama, raf ve arşiv araması (kelime başından), galeri
assets/img/              Logolar (beyaz, şeffaf), favicon'lar, og-cover.png
dosyalar/<raf>/          Ücretsiz indirilen dosyalar (data/urunler.json: ucretsiz_dosya); Excel Kliniği'nde 43 xlsx

index.html, fabricakit/index.html, mulakat/, ajan-gm/ ve ajan-gm/uygulama/ (gizli, noindex), fabrika/, excel-klinigi/, datakit/ (ve datakit/<ders>/), motor/ (ve motor/<ders>/), urun/<slug>/, uzay/, uzay/rota/index.html, uzay/ikiz/index.html,
uzay/araclar/_sablon/index.html, arsiv/ (ve arsiv/<konu>/), hakkinda/, iletisim/, sss/, gizlilik/, teslimat-ve-iade/,
404.html, sitemap.xml   ← derlenmiş çıktı, elle düzenlenmez
```

## Komutlar

```bash
python3 scripts/derle.py              # üretim derlemesi (depo köküne yazar)
python3 scripts/derle.py --onizleme   # önizleme: _onizleme/ klasörüne, örnek kayıtlar "ÖRNEK" etiketiyle
npm install                           # yalnızca api/ için gereken @anthropic-ai/sdk (api-test'in tamamı için)
npm run check                         # üretim çıktısı + sim-test + rota-test + ikiz-test + api-test + ses-test + mulakat-test
npm run ses-cumleler                  # Ajan GM cümle listesi değişince data/ses/cumleler.json'ı yenile (sonra sesleri üret)
node scripts/karne-ornegi.mjs         # oyun kuralı ya da Ajan GM şablonu değişince karne örneğini yenile, sonra derle
npm run check:onizleme                # önizleme çıktısını kontrol et
npm run dev                           # http://localhost:3000 (üretim)
npm run onizleme                      # önizlemeyi derle ve http://localhost:3001'de aç
```

`_onizleme/` git'e girmez ve yayınlanmaz.

## Ürün ekleme

Ürün görselleri (`assets/img/urun/<slug>/`): 1600 px genişlik, PNG + yanında WebP. Excel sayfasının görseli için sayfa
`scripts/rehber-disa-aktar.py` ile JSON'a çevrilip sitenin ızgarasıyla (`assets/js/rehber/tablo.js`) çizilir ve ekran görüntüsü
alınır; Excel Kliniği'ndeki yedi analiz motorunun görselleri böyle üretildi.

1. `data/urunler.json`'a bir kayıt ekle. Alanlar:

   | Alan | Açıklama |
   |---|---|
   | `slug` | Adres: `/urun/<slug>/`. Küçük harf, rakam, tire. |
   | `ad`, `kisa`, `aciklama` | Ürün adı, tek cümle özet, paragraf. |
   | `raf` | `fabrika` (Fabrika Dosyaları) · `excel-klinigi` · `datakit` |
   | `ozellikler[]` | "Ne yapar" maddeleri. |
   | `kimin_icin` | Tek paragraf. |
   | `etiketler[]` | Raf sayfasındaki etiket süzgecine girer. `yapay zeka` etiketi turuncu rozet olur. |
   | `fiyat`, `liste_fiyat` | TL, tam sayı. Açılış fiyatı ve üstü çizili liste fiyatı. `fiyat` `null` ise fiyat yazmaz ("Shopier'de yakında" / "Fiyatı Shopier'de"); `liste_fiyat` `null` ise üstü çizili fiyat çıkmaz. Üstü çizili fiyat yalnızca ürün o fiyattan indirimden önceki son 10 günde gerçekten satıldıysa yazılır (Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği md. 14, 1.8.2026'dan beri). |
   | `sayfa_basligi` | İsteğe bağlı. Ücretli ürün sayfasının `<title>`'ı; yoksa "Ad · Raf". Aranan kelimeyi içersin (ör. "PLANLA: Excel'de MRP ve sipariş takvimi"). |
   | `shopier_url` | Shopier ürün bağlantısı. **Boşsa ürün üretimde görünmez** (`yakinda: true` değilse). |
   | `yakinda` | İsteğe bağlı. `true` ise bağlantı boşken de sayfa çıkar: pasif "Shopier'de yakında" düğmesi ve mağaza ana sayfası bağlantısı (`config.js`). Bağlantı gelince yalnızca `shopier_url` doldurulur. |
   | `ucretsiz_dosya` | İsteğe bağlı. Sitede duran ücretsiz dosya: `"/dosyalar/<raf>/<dosya>.xlsx"`. Doluysa `shopier_url` ve `fiyat` boş olmalı. Sayfada "Ücretsiz indir" düğmesi ve dosya boyutu çıkar. Rafta bu ürünler "Ücretsiz dosyalar" bölümünde, "ücretsiz" süzgeciyle görünür. |
   | `gorseller[]` | `"/assets/img/urun/<slug>/1-panel.png"` ya da `{"src": "...", "alt": "..."}`. Yanında aynı adlı `.webp` varsa önce o yüklenir; boyut PNG'den okunur. Boşsa "Ekran görüntüleri hazırlanıyor" kutusu çıkar. |
   | `excel_surum`, `makro`, `sayfa_sayisi` | Teknik bilgi. |
   | `one_cikan` | `true` ise ana sayfada "Öne çıkan" bölümüne girer. |
   | `ornek` | `true` ise yalnızca önizlemede görünür. |
   | `soz`, `icindekiler[]`, `adimlar[]`, `teknik_not`, `sss[]` | İsteğe bağlı, genişletilmiş ürün sayfası: tek cümlelik söz (yoksa `kisa`), "İçinde ne var" (`{"sayfa", "aciklama"}`), "Nasıl kullanılır" adımları, teknik not, ürün SSS'si (`{"soru", "cevap"}`). |

2. `python3 scripts/derle.py` çalıştır, `npm run check` ile kontrol et, commit et.

Üretim derlemesi; `ornek: true` olan ve `shopier_url`'si boş (`yakinda` ya da `ucretsiz_dosya` olmayan) kayıtların sayfasını üretmez,
raf sayılarına, öne çıkanlara ve sitemap'e katmaz, eski sayfası varsa `urun/` altından siler.

Ücretsiz dosyalar `dosyalar/<raf>/` altında durur (önizleme derlemesine de kopyalanır). Excel Kliniği'nin 43 ücretsiz dosyası
5 Ekim 2026 sohbetindeki derleme betiklerinden üretildi; betikler `scripts/excel-klinigi/` altında. Örnek kişi ve firma adları
"Müşteri Alfa, Beta, Gama…" biçimindedir. Yeniden üretmek için `python3 scripts/excel-klinigi/uret.py`. Bunun için openpyxl,
LibreOffice, `recalc.py` (`RECALC` ortam değişkeni) ve libfaketime gerekir. Betikler örnek veriyi 4 Ekim 2026'ya göre doğrular;
tarih o güne sabitlenir. Her dosyanın sayfası `rehber-disa-aktar.py` ve `tablo.js` ile tek görsel (`1-ozet`) olarak çizildi.
Bir rafta hem Shopier'deki hem ücretsiz ürün varsa raf iki bölümle çıkar. Rafın `RAFLAR` kaydında `ucretli_baslik` üst bölümün
başlığını, `etiket_esigi` süzgeç düğmesi olacak etiketin en az kaç üründe geçmesi gerektiğini belirler (Excel Kliniği'nde 2).

## Bağlantılar

`assets/js/config.js` tek yerdir. Boş bırakılan bağlantının bölümü sayfada gizlenir (örneğin `google_form`
boşsa e-posta listesi bölümü ve satışta olmayan ürünlerdeki "Açılınca haber ver" düğmeleri, `eposta` boşsa iletişimdeki
e-posta satırı). JavaScript kapalıyken de bu öğeler gizli kalır; kırık link oluşmaz. `config.js` değişince yeniden
derlemek gerekmez. `fabricakit_kod` Fabricakit erişim kodu ürününün Shopier bağlantısıdır (boşsa kilit ekranı mağazaya
gider); `fabricakit_kod_fiyat` (ör. "199 TL") yalnızca `fabricakit_kod` doluyken kilit ekranındaki düğmede yazar.

Ücretsiz dosya sayfalarında `<title>` ve başlık aranan işle başlar ("Gelir Gider Defteri Excel Şablonu · Ücretsiz İndir ·
NABIZ"); kod adı rozet olarak kalır. Rafta satışta olmayan ("Shopier'de yakında") ürünler sona dizilir; iki bölümlü rafta
ücretli dosyaların hiçbiri satışta değilse ücretsiz bölüm önce gelir. Sitenin Instagram ya da Facebook'un uygulama içi
tarayıcısında açıldığını `main.js` algılar; dosya indirilen sayfalarda (`a[download]`) üstte "tarayıcıda açın" uyarısı
gösterir (Android'de "Chrome'da aç" düğmesiyle). Kapatılınca o oturumda bir daha çıkmaz (sessionStorage).

## Fabricakit

Tarayıcıda çalışan tek sayfalık uygulama: `fabricakit/index.html` kabuğu, `fabricakit/css/`, `fabricakit/js/`.
Harici kütüphane ve derleme yok; motor arayüzden bağımsızdır ve Node'da da çalışır (`npm run sim-test`).

```
fabricakit/js/ayarlar.js   Oyunun kural ve denge sayıları: puanlar, sayaçlar, tedarik süreleri, oyun saati, eşikler, tohumlar, Ajan GM ayarları
fabricakit/js/odalar.js    Dokuz oda ve fabrika adı (kod adı "" yapılırsa her yerde gerçek ad görünür)
fabricakit/js/veri/        Tohumlu rastgelelik, katalog, sipariş ve olay üretimi
fabricakit/js/motor/       Tek store, eylemler, MRP, satın alma, üretim, olaylar, gün sonu, karne, kayıt
fabricakit/js/ajan-gm/     Kural şablonları (yorumlar.js) ve yapay zeka kaynağı (kaynak.js)
fabricakit/js/arayuz/      Harita, paneller, görev notu, sayaçlar, bildirimler, karne, kilit ekranı, sesler (ses.js)
fabricakit/js/uygulama.js  Tarayıcı giriş noktası
```

- Kayıt yalnızca tarayıcıda: `fabricakit-kayit` (oyun, `KAYIT_SURUMU` alanıyla), `fabricakit-oyuncu` (hitap, açılan kilit)
  ve `fabricakit-ses` (ses açık/kapalı).
  Kayıt yapısını bozan bir değişiklikte `KAYIT_SURUMU`'nu bir artırın; eski kayıtlar sıfırlanır ve oyuncuya söylenir.
- Efektler dosyasız: `arayuz/ses.js`'te Web Audio API ile üretilir. Ses motoru askıdayken (iPhone'da ilk dokunuştan hemen
  sonra) gelen efekt atlanmaz, motor açılınca çalar. Ses kapalıyken hiçbir ses çalmaz (Ajan GM dahil).
- Ajan GM'nin sesi iki parçalı: sabit cümleler (en fazla 40; `ajan-gm/cumleler.js`) `assets/ses/ajan-gm/<id>.mp3`'ten sabit
  erkek sesle çalar, aradaki değişken parçalar (hitap, sayı, ürün adı) tarayıcının SpeechSynthesis API'siyle cihazdaki erkek
  Türkçe sesle okunur (tr-TR, hız 0,95, perde 0,85). Ajan GM yalnızca erkek sesle konuşur: cihaz sesi, adı `ayarlar.js`'teki
  `ERKEK_SESLER` listesinden birini içeren yerel sestir (başlangıçta yalnızca "Tolga"); iPhone'daki Yelda gibi sesler kullanılmaz.
  Böyle bir ses yoksa değişken parça atlanır; ses dosyaları henüz üretilmediyse (`ajan-gm/ses-dosyalari.js`) sabit cümleler de
  cihazdaki erkek sesle okunur. Ne ses dosyası ne yerel erkek ses varsa "Sesli oku" ve "Ajan GM konuşsun" düğmeleri görünmez
  (yazı zaten ekranda); efektler ve hoparlör düğmesi bundan etkilenmez.
  Cümle listesi değişince: `npm run ses-cumleler` (→ `data/ses/cumleler.json`), sonra sesleri yeniden üretin:
  `scripts/ses-piper.py` (Piper, Türkçe erkek ses; modeli bir kez huggingface.co'dan indirir) ya da Windows'ta
  `powershell -ExecutionPolicy Bypass -File scripts\ses-tolga.ps1` ("Microsoft Tolga" + ffmpeg). İkisi de aynı dosya adlarını
  yazar, sesi -30 LUFS'a eşitler (oyunun en yüksek efektleri yaklaşık -35 LUFS; değiştirmek için `--duzey` / `-Duzey`) ve
  `ses-dosyalari.js`'i günceller. `npm run check` (`scripts/ses-test.mjs`) liste, JSON ve dosyaların birebir eşleştiğini denetler.
  Metin okunmadan önce sese hazırlanır: sayı, tutar, yüzde ve saat yazıya çevrilir ("135.200 TL" → "yüz otuz beş bin iki yüz lira",
  "08:00'de" → "saat sekizde"); `npm run sim-test` Ajan GM metinlerinde okunmamış rakam kalmadığını denetler.
- Ajan GM görselleri `assets/img/` altında: büyük portre `ajan-gm-yuz.webp` / `ajan-gm-yuz.png` (ana sayfa, mülakat ve İngilizce sayfaları) ve daire
  avatar `ajan-gm-yuz-avatar.webp` / `ajan-gm-yuz-avatar.png` (giriş, karne, sorgula, kilit ekranı, simülatör ve ana sayfadaki karne örneği);
  karne PDF'inin yuvarlak portresi `pdf/ajan-gm-karne.jpg` (aynı yüz, beyaz zemin, deniz yeşili halka); Soru Yolculuğu'nun
  yüzü Jr. Ajan GM: `ajan-gm-jr.webp` (720 px) / `ajan-gm-jr.png` (512 px). Tarayıcı WebP destekliyorsa
  WebP, değilse PNG yüklenir (`<picture>`). Görsel değişirse `python3 scripts/derle.py` ana sayfadaki sürüm etiketini yeniler.
- Oda kod adı değişirse ana sayfadaki oda şeridi için yeniden derleyin; `npm run check` ikisinin uyumunu denetler.

### Ajan GM

| Ayar (`ayarlar.js`) | Değerler |
|---|---|
| `AJAN_GM_KAYNAK` | `"kural"` (varsayılan; şablonlar, sunucuya istek yok) · `"yapay-zeka"` (`api/ajan-gm.js`) |
| `AJAN_GM_YAPAY_ZEKA_KIME` | `"kodlu"` (varsayılan; yalnız geçerli erişim kodu girenler, kod her istekte yeniden doğrulanır) · `"herkes"` |

Yapay zeka modunda sağlayıcıya yalnızca günün karnesinden seçilen oyun verisi ve oyuncunun kısa sorusu gider;
hitap gönderilmez. Anahtar yoksa, süre dolarsa ya da yanıt kurallara uymazsa Ajan GM sessizce şablonlara döner.
Sunucu da `ayarlar.js`'i okur: ayar `"kural"`sa işlev sağlayıcıyı hiç çağırmaz.

### Erişim kodu

1. `node scripts/kod-hash.mjs --uret 20` 20 yeni kod ve hash'lerini yazar (var olan kodlar için:
   `node scripts/kod-hash.mjs KOD1 KOD2`). Büyük-küçük harf, boşluk ve tire fark etmez.
2. Son satırdaki listeyi Vercel'de `ERISIM_KOD_HASHLERI` değerine yapıştırın (yeni kodları virgülle sona ekleyin),
   ardından yeniden yayınlayın.
3. Kodları Shopier'deki erişim kodu ürünüyle teslim edin. Kodları repoya, sohbete ya da günlüğe yazmayın.

`ERISIM_KOD_HASHLERI` boşsa kilit ekranı "Erişim kodları henüz satışta değil." der. Kilit tarayıcıda tutulur;
bu statik bir oyun için yumuşak bir kilittir (günlerin verisi tarayıcı kodundadır).

### Ortam değişkenleri (Vercel)

| Ad | Gerekli mi | Açıklama |
|---|---|---|
| `ERISIM_KOD_HASHLERI` | Kod satışı için | Virgülle ayrılmış SHA-256 listesi (`scripts/kod-hash.mjs`) |
| `DATAKIT_KOD_HASHLERI` | Datakit kodu için | Datakit'in kilitli derslerini açan kodların listesi (Fabricakit'inkinden ayrı; aynı betikle) |
| `MOTOR_KOD_HASHLERI` | Motor kodu için | Motor'un kilitli derslerini açan kodların listesi (Datakit'inkinden ayrı; aynı betikle) |
| `MULAKAT_KOD_HASHLERI` | Mülakat kodu için | Mülakat raporunun kilitli metinlerini açan kodların listesi (diğerlerinden ayrı; aynı betikle) |
| `INGILIZCE_KOD_HASHLERI` | Ajan GM İngilizce testi için | `/ajan-gm/` bölümünü açan kodların listesi (diğerlerinden ayrı; aynı betikle). `/ajan-gm/uygulama/` kod istemez |
| `ANTHROPIC_API_KEY` | Ajan GM yapay zeka modu, Ajan GM İngilizce ve Soru Yolculuğu için | Claude API anahtarı. Koda ya da repoya yazılmaz. |
| `AJAN_GM_MODEL` | Hayır | Varsayılan `claude-haiku-5-5` (en ucuz güncel Claude modeli) |
| `INGILIZCE_MODEL` | Hayır | Ajan GM İngilizce'nin ve Soru Yolculuğu'nun modeli; yoksa `AJAN_GM_MODEL`, o da yoksa `claude-haiku-5-5` |
| `DEEPGRAM_API_KEY` | Hayır | Soru Yolculuğu'nun canlı ses tanıması (Deepgram, en az Member yetkili anahtar). Yoksa tarayıcının kendi ses tanıması kullanılır. Koda ya da repoya yazılmaz. |

`npm run dev` yalnızca statik dosyaları sunar; `/api` işlevlerini yerelde denemek için Vercel CLI ile `vercel dev`.

## Rehberli dersler (Datakit, Motor)

İki ürünün dersleri aynı kodla çalışır: Datakit (`/datakit/`, 12 ders, ilk 4 ücretsiz) ve Motor (`/motor/`, Fabrika Motoru'nun
12 ana sayfası, ilk 4 ücretsiz). `scripts/derle.py`'deki `REHBERLER` listesi ürünü, rafını ve adresini tanımlar; adres rafın
adresiyle aynıysa (Datakit) raf sayfası açılış sayfasına dönüşür, değilse (Motor) raf sayfası olduğu gibi kalır ve derslere
bir kutuyla bağlanır.

Excel dosyasının sayfaları sitede dosyadaki değerleri, renkleri, birleşik hücreleri, dondurulmuş bölmeleri ve grafikleriyle açılır.
Notlu alanın sağ üst köşesinde turuncu üçgen durur; alandaki bir hücreye dokununca Ajan GM'nin notu açılır (masaüstünde yanında,
telefonda alttan, yatay tutulan telefonda ekranın yarısında yanda; alan kartın örtmediği yere kaydırılır). "Notları sırayla gez"
notları sırayla dolaşır, ad kutusu tıklanan hücrenin değerini ve formül sonucu olup olmadığını gösterir, her dersin sonunda tek soru
vardır (cevap tarayıcıda hatırlanır: `celcini-rehber`). Site veri almaz. Dondurulmuş sütunlar ızgaranın yarısından genişse
(dar telefon) yalnızca sığan kadarı dondurulur; uzaklaştırınca ya da ekran genişleyince (telefon yan çevrilince) yer yettiği
ölçüde dosyadaki dondurma geri gelir (`tablo.js` → `donukSutunAyarla`).

- **İçerik:** `data/<urun>/dersler.json` (`data/datakit/`, `data/motor/`). Her ders: `id`, `sira`, `sayfa_adi`, `baslik`, `ozet`,
  `ucretsiz`, `ajan_gm` (isteğe bağlı `ajan_gm_ses`), `notlar[]` ve `soru`; isteğe bağlı `veri_notu` dersin sayfasının altındaki
  açıklamayı değiştirir (yoksa `acilis.ders_veri_notu`). Not: `aralik` ("B7:M9"), `baslik`, `metin`, `karar` ("Ne yapmalı?"),
  isteğe bağlı `ses` (metinde okunuşu bozan işaret ya da kısaltma varsa sesli okuma bunu okur). Soru: `metin`, `secenekler[]`,
  `dogru` (sıfırdan başlayan sıra), `aciklama`. `acilis` açılış sayfasının metinleridir. Değiştirince
  `python3 scripts/derle.py` ve `npm run check`.
- **Kilit:** ilk `ucretsiz_ders` ders herkese açıktır (`<urun>/veri/ders/<id>.json`); kalanların notu, sorusu ve sayfası yalnızca
  `api/_dersler/<urun>/<id>.json`'dadır ve `POST /api/ders/ { urun, id, kod }` geçerli kodla döndürür. Kod listesi Vercel'de
  üründen ürüne ayrıdır (`api/ders.js` → `KOD_LISTESI`): Datakit `DATAKIT_KOD_HASHLERI`, Motor `MOTOR_KOD_HASHLERI`
  (`node scripts/kod-hash.mjs --uret 20`; bir ürünün kodu ötekini, Fabricakit'in kodları hiçbirini açmaz). Kod tarayıcıda
  `celcini-kod-<urun>` olarak saklanır; sunucu saklamaz. `npm run check` kilitli bir dersin herkese açık dosyalara
  sızmadığını denetler. Liste boşsa kilit paneli "Erişim kodları henüz satışta değil." der.
- **Sayfaları yeniden dışa aktarma** (Excel değişince): `pip install openpyxl`, sonra
  `python3 scripts/rehber-disa-aktar.py <dosya.xlsx> data/datakit/sayfalar "Dashboard=dashboard" "Otomatik Yorum=otomatik-yorum" …`.
  Büyük sayfanın yalnız dolu bölümünü göstermek için seçime satır ve son sütun eklenir:
  `"MPS=mps:satir=1-45,328:sutun=CQ"` (Motor'un 12 sayfası böyle aktarıldı; seçim dışında kalan grafik `disarida` olur).
  Son sütun dolu alandan genişse araya boş sütunlar eklenir (taşan metin ve dolu alanın sağındaki grafik görünsün diye).
  Hücrelerin önbellekteki değerleri okunur (dosya Excel'de hesaplanıp kaydedilmiş olmalı); sayı biçimleri Türkçeye (bölümlü ve
  koşullu biçimler dahil), koşullu biçimler renge ve veri çubuğuna çevrilir; çubuk, halka ve pasta grafikler SVG ile çizilir.
  Excel dosyası repoda durmaz.
- **Sesli oku:** yalnızca cihazda erkek Türkçe ses (`ERKEK_SESLER`) varsa görünür; derslerde ses dosyası kullanılmaz.
- Yeni bir ürün (ör. Motor): `scripts/derle.py`'deki `REHBERLER` listesine kayıt, `api/ders.js`'teki `KOD_LISTESI`'ne ürün,
  `scripts/check.js`'teki `REHBERLER`'e satır ve `data/<urun>/`.

## Fabrika İkizi (`/uzay/ikiz/`)

Fabrika Motoru'nun örnekli dosyasındaki **kurgusal** tesis ("Örnek Isıtma-Soğutma Yan Sanayi Tesisi": 3 hat, 11 iş merkezi,
20 mamul, 20 iş günlük MPS) 3D'de gün gün oynar; hazır senaryolar (SİMÜLASYON sayfasındaki dört senaryo) ve kollar (talep,
kapasite, üçüncü vardiya, fason, arıza) sonucu Baz ile karşılaştırır. Gerçek bir firmanın verisi değildir; başka bir tesisin
verisi eklenmez.

- **Veri:** `uzay/ikiz/js/veri.js` — `python3 scripts/ikiz-veri.py <FABRICAKIT_MOTOR_ORNEKLI.xlsx>` üretir (openpyxl; Excel
  dosyası repoda durmaz). HAT, MAMUL, STD_SÜRE, MPS (G01–G20 ve 20 iş günlük net talep), KAPASİTE (plan günleri ve dosyadaki
  yük oranları), SİMÜLASYON (senaryolar) ve RAF (bölge göz sayıları) sayfalarından okur.
- **Model (`hesap.js`, DOM'suz):** iş merkezi yükü = Σ plan × standart süre + hazırlık; günlük kapasite = istasyon × 900 dk ×
  verim (iki vardiya; üçüncü vardiya ×1,5; fason, fason mümkün iş merkezine dosyadaki günlük fason dakikasını ekler; arıza
  kapasiteyi sıfırlar). İş merkezleri proses sırasıyla işlenir; parça aynı gün rotanın tamamından geçer, kapasite yetmeyince
  darboğazın önünde bekler ve ertesi güne devreder; toplam aşım ve en yüksek yük bu devreden işi içerdiği için dosyadaki
  statik değerlerden farklıdır. Sevk = 20 iş günlük net talebin eşit dağılımı (birikimli yuvarlama); karşılanmayan sevk ertesi
  güne kalır (OTD). Üçüncü vardiya personel ihtiyacını birinci vardiya kadar artırır (dosyada üçüncü vardiya personeli 0). İlk günün plan yükü oranları dosyanın KAPASİTE sayfasıyla aynıdır (`scripts/ikiz-test.mjs` denetler).
- **Sahne (`sahne.js`):** Three.js r128 (ROTA 3D ile aynı vendor dosyaları). İş merkezi rengi günün yük oranına göre (normal /
  dolu >%85 / aşım >%100 / arıza), darboğazın önünde palet yığını (bekleyen iş), hat boyunca akan parçalar günün üretimiyle
  hızlanır, gün sonunda kamyon çıkar. WebGL yoksa tablo, karşılaştırma ve öneriler yine çalışır.
- **Arayüz (`arayuz.js`):** oynatıcı (gün; hız düğmeleri masaüstünde), kamera (genel / üst / hat), sekmeler Senaryo · Gün · Sonuç · Model; telefonda
  kontroller Fabricakit görev notunun çekmecesinde. "Ne yapmalı?" önerileri aynı modelle kolları tek tek deneyerek bulunur;
  yapay zeka çağrısı yoktur. Sayfa veri almaz.

## Üretim Arşivi (`/arsiv/`)

Kaynak `data/arsiv.json`; içerik Fabricakit Üretim Arşivi sunumlarından aktarıldı ve site için düzenlendi (sunum dosyaları
repoda durmaz). `scripts/derle.py` `/arsiv/` dizinini (arama kutusu, bölüm bölüm konu kartları ve sorun başlıkları) ve konu
başına `/arsiv/<konu>/` sayfasını üretir, adresleri sitemap'e ekler. Bir sorunun adresi `/arsiv/<konu>/#<kart>`.

- **Yapı:** `bolumler[]` (`slug`, `ad`) → `kategoriler[]` (`slug`, `ad`) → `kartlar[]`. Kart alanları: `slug`, `baslik`,
  `belirti`, `kok_neden`, `cozum[]` (tam üç adım), `ilke` (tek cümle), isteğe bağlı `ilgili` (ürün slug'ı).
- **İlgili dosya:** `ilgili` yalnızca üretimde görünen bir ürünü gösterebilir. Kartın altında "İlgili dosya" bağlantısı,
  ürün sayfasında "Üretim Arşivi'nde" listesi çıkar. Bağlantı yalnızca dosya o sorunu gerçekten çözüyorsa verilir.
- **Denetim:** derleme slug biçimini ve tekliğini, boş alanı, üç çözüm adımını ve `ilgili` ürünün varlığını denetler;
  hata varsa durur. Üretim derlemesi `data/arsiv.json`'da artık olmayan `/arsiv/<konu>/` klasörünü siler.
- **Arama (`main.js`, raflarda da aynı):** kelime başından eşleşir ("kalite" "kalitesi"ni bulur, "lanla" "PLANLA"yı bulmaz).
  Sorguda Türkçe harf yoksa metnin harfleri de sadeleşir ("sayim" → "sayım"); Türkçe harfle yazılan sorgu harfi harfine aranır
  ("kâr" "karar"ı bulmaz), şapkasız yazılan sorgu şapkalı yazımı da bulur ("şikayet" → "şikâyet"). Tek başına "İ" sorguyu
  Türkçe saymaz (telefon baştaki "i"yi "İ" yapar). Dizinde kartın başlığı, belirtisi, kök nedeni, çözümü, ilkesi, konu ve bölüm adı aranır; arama
  sürerken bölüm kısayolları ve konu sayıları (`data-arama-gizle`) gizlenir.
- **İçerik kuralı:** kartlar genel uygulama önerisidir; her sayfanın altında iş güvenliği ve mevzuat notu durur. Gerçek
  firma adı, müşteri ya da rakam yazılmaz; kesin yargı yerine uygulanabilir öneri yazılır.

## Mülakat Testi (`/mulakat/`)

Kaynak `data/mulakat.json` (genel set v1: gerçek mülakatlarda en sık sorulan 30 soru). Ajan GM soruyu sorar, her soruda 4 şık
vardır; şık işaretlenince sıradaki soru gelir, sonunda rapor tarayıcıda hesaplanır. Cevaplar hiçbir yere gönderilmez.

- **Puan:** her soruda tek güçlü cevap (tarz `G`, 3 puan) ve üç hata tarzından üç şık (`E` kalıp, `F` filtresiz, `C` çekingen,
  `A` iddialı; 0–2 puan, 0 kırmızı bayrak). Karar: teklif ≥ 85 ve kırmızı bayrak yok; ikinci görüşme ≥ 70 ve en fazla 1;
  beklemede ≥ 50 ve en fazla 3; altı olumsuz. Kurallar `assets/js/mulakat/motor.js`'te; `scripts/mulakat-test.mjs` denetler.
- **Ücretsiz / kilitli:** karar, puan, cevap profili, alan puanları, talimatlar ve zayıf cevapların listesi ücretsizdir.
  Her zayıf cevabın Ajan GM yorumu, örnek cevabı ve "bu soru şunu ölçer" metni kilitlidir: derleme bunları yalnızca
  `api/_mulakat/kilitli.json`'a yazar, `api/mulakat.js` geçerli kodla verir. `scripts/check.js` bu metinlerin herkese açık
  dosyalarda geçmediğini denetler.
- **Satışa açmak:** kodları `node scripts/kod-hash.mjs --uret 20` ile üretin, hash listesini Vercel'de `MULAKAT_KOD_HASHLERI`
  değerine yazın, Shopier'deki kod ürününün bağlantısını ve fiyatını `assets/js/config.js`'te `mulakat_kod` ve
  `mulakat_kod_fiyat`'a girin. Liste boşken kilit kartı "Erişim kodları henüz satışta değil." der.
- **Denetim:** derleme soru sırasını, dört şıkkı, tek güçlü cevabı, üç farklı hata tarzını ve kırmızı bayrak yorumlarını
  denetler; hata varsa durur.

## Ajan GM ile İngilizce (`/ajan-gm/`, gizli test)

Ajan GM'in İngilizce konuşma pratiği: kullanıcı senaryo seçer (toplantı, mülakat, telefon), mikrofonla ya da yazarak
İngilizce konuşur; Ajan GM rolüne göre İngilizce cevap verir, cevabı sesli okur, cümledeki hataları anlık düzeltme kartıyla
gösterir ve ders sonunda karne verir (süre, cümle, düzeltmeler, yeni kelimeler, Ajan GM yorumu, paylaş).

- **Gizli:** sayfa `noindex` (meta ve `X-Robots-Tag`), sitemap'te ve menüde yok; giriş erişim koduyla. Test bitince menüye
  ve sitemap'e eklenir.
- **Kaynak:** `data/ingilizce/`. `kartlar.json` Alaylı cımbız destesinin bölümleri (şimdilik "3. Türkün ağzındaki hatalar",
  151–293); `senaryolar.json` (ad, kısa açıklama, Ajan GM'in rolü, hedef, açılış cümlesi); `kurallar.json` "şunu derse şunu
  de" kuralları. Yeni kart bölümü, senaryo ya da kural aynı biçimde eklenir, `python3 scripts/derle.py` ile denetlenip
  `api/_ingilizce/veri.json`'a yazılır. Kart metinleri yalnızca orada durur; `scripts/ingilizce-test.mjs` herkese açık
  dosyalara sızmadığını denetler.
- **Konuşma:** `api/ingilizce.js` her cümlede kullanıcının cümlesine en çok uyan 4 kartı bulur (hatalı kalıptaki
  kelimeler), senaryoyu ve kuralları ekleyip Claude'a sorar; yanıt JSON olarak ayıklanır (cevap, en fazla 2 düzeltme, en fazla
  2 kelime). Ders başına en fazla 12 cümle, cümle başına 300 karakter. Konuşma saklanmaz, günlüğe yazılmaz.
- **Ses:** tarayıcının kendi ses tanıması (`SpeechRecognition`, `en-US`) ve seslendirmesi (`speechSynthesis`, İngilizce
  erkek ses tercihli); ek servis ve ek ücret yok. Desteklemeyen tarayıcıda yazarak konuşulur. Mikrofon izni yalnızca
  `/ajan-gm/` altında açıktır (`vercel.json` başlıkları); sitenin geri kalanında kapalıdır.
- **Açmak:** kodları `node scripts/kod-hash.mjs --uret 20` ile üretin, hash listesini Vercel'de `INGILIZCE_KOD_HASHLERI`
  değerine yazın; `ANTHROPIC_API_KEY` tanımlı olmalı. Biri eksikse sayfa "Test henüz açılmadı" ya da "Ajan GM şu an
  konuşamıyor" der.

## Ajan GM Soru Yolculuğu (`/ajan-gm/uygulama/`, gizli test)

Ajan GM uygulamasının ilk sürümü: seviye seç → konu seç → görüşme → karne. Kullanıcı başta seviyesini seçer (A1 Başlangıç,
A2 Temel, B1 Orta, B2 Orta üstü, C1 İleri; seviye testi yok, emin olmayana A2 önerilir). Her konunun her seviyede ayrı,
basitten derine 6 basamaklı bir soru merdiveni var (20 konu × 5 seviye × 6 = 600 soru; konu listesinde sıra: günlük hayat, iş hayatı, gündem): 1 tercih, 2 deneyim, 3 alışkanlık,
4 neden, 5 fikir, 6 genel. Ajan GM her soruyu sesli sorar; sıradaki soruyu kullanıcının cevabına bağlayarak ve seviyenin
soru diliyle kendi sözleriyle sorar. Sorular önceden yazılı olduğu için soru üretmek için ek yapay zeka çağrısı yoktur.

- **Uyum:** kullanıcı bir soruda "Anlamadım" dediyse ya da cevabı seviyesine göre çok kısaysa (seviyenin `kisa` eşiğinin
  altı) sıradaki soru kolaylaşır; cevap uzun ve akıcıysa (`rahat` eşiği ve üstü) biraz derinleşir ama seviyenin üstüne çıkmaz.
  Eşikler kelime sayısıdır ve `api/yolculuk.js` hesaplar (model değil).
- **Takip sorusu:** A2 ve üstünde cevap seviyenin `takip` eşiğinin altındaysa (`kisa`'dan ayrı, daha yüksek bir eşik: A2 6,
  B1 9, B2 12, C1 15 kelime; A1'de 0: hiç sorulmaz) ve o soruda "Anlamadım" denmediyse Ajan GM aynı soruda bir kez cevabı açmasını ister ("Why do you prefer
  tea?", "Can you give me an example?" gibi); oturumda en fazla 2. Basamak ilerlemez, üst çubukta "Soru 2/6 · takip"
  yazar; sevinç yok. Takip cevabından sonra merdiven sürer ve uyum bu cevaba göre hesaplanır (hâlâ kısaysa sıradaki soru
  kolaylaşır). Son basamakta da sorulur. Takip cevabı karnede ayrı cevap olarak analiz edilir ama basamak sayılmaz
  (kelimeleri o basamağa eklenir); PDF dökümünde "SORU 2 · TAKİP" diye görünür. Arayüz sorulan takip sayısını
  (`takip`) ve takip cevabı olduğunu (`takipte`) gönderir; göndermeyen eski arayüze takip sorulmaz.
- **Ses tanıma (Deepgram):** mikrofon Deepgram Nova-3 canlı ses tanımayla çalışır (`deepgram.js`, tarayıcının
  SpeechRecognition arayüzünü taklit eder; `ses-isci.js` sesi 16 kHz PCM'e çevirir). Her dinlemede `api/yolculuk.js`
  (`{ tur: "ses" }`) 30 sn geçerli geçici anahtar verir; asıl anahtar (`DEEPGRAM_API_KEY`) tarayıcıya gelmez, ses doğrudan
  `wss://api.deepgram.com`'a gider (CSP `connect-src` yalnızca `/ajan-gm/` için açık). `mip_opt_out=true`: Deepgram sesi
  yalnızca işlerken tutar. Ek ücretli özellik yok (keyterm, redaksiyon); bir dinleme en fazla 2 dakika, sayfa arka plana
  geçince biter. Anahtar yoksa ya da hiç yazı gelmeden bağlanılamazsa tarayıcının kendi tanıyıcısına geçilir (dokunuş
  sürüyorsa kullanıcı yeniden dokunmadan); yazı geldikten sonra koparsa taslak kalır, sonraki dokunuş Deepgram'ı yeniden
  dener. Deepgram'ın kesinleşen parçaları duraksamaya (speech_final, UtteranceEnd) kadar birleşir;
  noktalamayı Deepgram koyar, duraksama sınırlarında `motor.js` kuralları sürer. Cihazda deneme için adrese `?tani`
  eklenirse (`/ajan-gm/uygulama/?tani`) durum satırının altında hangi ses tanımanın çalıştığı ve Deepgram'ın adımları ya
  da hata nedeni yazar (ör. "anahtar alınamadı (hata, Deepgram 403 FORBIDDEN)", "bağlantı açılamadı (kod 1006)").
- **Sözünü kesmez:** konuşma sırasında düzeltme yok; analiz karnede gelir. Mikrofon, kullanıcı yeniden dokunana kadar
  dinler; tarayıcı dinlemeyi kendiliğinden keserse cevap gönderilmez, taslak kalır (devam edilir ya da Gönder'e basılır).
  Ekranda ne yazdıysa o gider: tarayıcı (özellikle telefonda) durdurulunca son cümleyi kesinleştirmezse o kesinleşmemiş
  parça da cevaba girer (`motor.js` dinlemeMetni); önceden yazılıp siliniyordu. Tanıyıcı son kelimeleri geri alırsa
  ("comedy movies" sonra yalnızca "comedy") ekranda görünmüş uzun hâli kalır (`kisalmasin`); kelime düzeltildiyse yenisi.
  "Bitirdim"e dokununca dinleme 700 ms daha sürer (son kelime yazıya geçsin; ekranda "Son sözlerini alıyorum…"), ikinci
  dokunuş hemen bitirir. Dinleme bittikten sonra geç gelen sonuç taslağı değiştirmez.
- **Bağlama uyan seçenek (`motor.js` secenekSec):** tanıyıcıdan her kesin sonuç için 5 seçenek istenir (maxAlternatives;
  iPhone ve Chrome verir). Sorunun, basit hâlinin, ipucunun, konunun ve önceki cevapların anlamlı kelimelerini (kökleriyle:
  increase/increasing, mood/moods; tea, gym gibi üç harfli konu kelimeleri de) en çok içeren seçenek alınır: soru "mood"
  diyorsa "mode" değil "mood". the, you, don't gibi işlev kelimeleri ve kısaltmalar sayılmaz. Eşitlikte ya
  da bağlam kelimesi yoksa tanıyıcının ilk seçeneği kalır. Chrome'un ifade listesiyle yönlendirme özelliği (phrases)
  yalnızca masaüstünde ve cihaz içi tanımada çalıştığı için kullanılmadı (telefonda yok).
- **Noktalama (`motor.js` cumleKur):** ses tanıma nokta koymaz. Tanıyıcının duraksamada böldüğü parçalar arasına nokta
  konur ve yeni cümle büyük harfle başlar; önceki parça yarım kalmış görünüyorsa (the, to, like… ile bitiyorsa: "I like …
  comedy movies") ya da sonraki bir devam sözüyle başlıyorsa (and, because, in…) nokta konmaz. Cevabın ilk harfi büyük,
  sonunda nokta; soru kalıbıyla başlayan son cümlede ("Can you repeat that") soru işareti. Tek başına "i" büyük yazılır.
  Klavyeyle yazılan cevaba dokunulmaz. Karne noktalama ve büyük harfi yok saydığı için analiz etkilenmez.
- **Anlamadım:** ilk dokunuş soruyu daha basit İngilizceyle yavaşça yeniden sorar, ikincisi Türkçesini ve cevaba başlama
  kalıbını ("Şöyle başlayabilirsin: I prefer ... because ...") yazıyla gösterir (tarayıcının Türkçe sesi Ajan GM'in sesi
  olmadığı için). Sesle "Can you repeat that?" demek de aynı yardımı açar; basamak ilerlemez. Kapat her an karneye geçer
  (hiç cevap yoksa konu listesine döner).
- **Nasıl başlarım?:** sorunun altındaki düğme yalnızca cevaba başlama kalıbını gösterir (Türkçeye geçmeden). "Anlamadım"
  sayılmaz: karnedeki kelime seçimi ve seviye önerisi değişmez.
- **Ekran:** üst çubuk (canlı, süre, seviye, soru sayısı, ilerleme) sayfa kayınca da ekranda kalır. Telefonda ya da kısa
  ekranda (en fazla 900 px yükseklik) ipuçlarından biri açıkken avatar küçülüp tek satıra iner; yeni soruda sayfa başa döner.
- **Avatarın durumları (CSS):** konuşurken yeşil halka ve hafif baş hareketi, dinlerken turuncu halka ve öne eğilme,
  düşünürken nabız ve üç noktalı düşünce balonu, iyi cevaptan sonra kısa bir sevinç sıçraması. Hareket azaltma tercihinde
  animasyonlar kapanır, renkler kalır.
- **Ağız (kafa.js, konuşan kafa):** Ajan GM'in yeni yüzü görüşmede tek tuvalde çizilir; ağzı söylediği İngilizce metne göre
  oynar (tarayıcı kelime sınırını bildirirse o kelimeye eşitlenir). Beklerken ağız kapalı; iyi cevaptan sonra Ajan GM sevinir,
  susar ve konuşmaya yarım saniye sonra başlar. Eski yüze göre çizilmiş ağız katmanları (9 Aralık) kaldırıldı.
- **Karne (seviyeye göre):** çıkılan basamak, konuşulan İngilizce kelime, süre; "Seviyene göre" bölümü: gerçek ölçüler
  (farklı kelime, cevap başına kelime, kullanılan bağlaçlar; `motor.js`) ve dil bilgisi, cümle kurma, kelime çeşitliliği için
  "Seviyenin üstünde / Seviyende / Gelişiyor" değerlendirmesi. A1 kullanıcısı C1 ölçüsüyle yargılanmaz; öneriler kullanıcının
  seviyesinde ya da en fazla bir üstünde. Sonra "Daha doğal söyle": en fazla 5 öneri, her biri kısa bir ders (Türkçe neden,
  aynı kalıpla iki örnek cümle, bir alıştırma: Türkçe görev, "Cevabı göster" ile açılan İngilizce cevap; yapay zeka yalnızca
  Türkçe cümleyi verir, "Şunu İngilizce söyle: “…”" yönergesini ve tırnakları sunucu kurar; uyuyorsa Alaylı kart
  numarası). "Öğrenmen gereken kelimeler" (en fazla 12, her birinin örnek cümlesiyle), Ajan GM'in yorumu ("Yarın için
  talimatım:") ve "Sonraki adım": çalışılacak kalıp, nedeni ve aynı seviyede hemen başlayan "Sonraki ders" (yapay zeka
  listeden bir konu önerir; gelmezse listedeki sıradaki konu). Doğru cümleler, örnekler, alıştırma cevabı, kelimeler, sorular
  ve kalıp dinle düğmesiyle Ajan GM'in sesinden dinlenir (görüşmede ses kapatılmış olsa da).
- **Karne sekmeleri:** telefonda uzun kaydırma yerine üç sekme: Özet (sayılar, seviyene göre, Ajan GM'in yorumu, sonraki adım,
  seviye önerisi), Düzeltmeler ("Daha doğal söyle") ve Kelimeler. Analiz gelince sekmenin köşesinde öneri ve kelime sayısı
  (rozet yer kaplamaz; 320 px'lik ekranda da çubuk tek satır); ekran okuyucu sayıyı düğmenin adından okur ("Düzeltmeler,
  3 öneri"). Sekme çubuğu kayarken kartın üstünde kalır; başka sekmeye geçince sayfa yeni panelin başına döner. Klavye: oklar,
  Home, End (WAI-ARIA sekme düzeni: tablist, tab, tabpanel). "PDF olarak indir" ve "Yeni konu" düğmeleri her sekmenin
  altında; PDF bütün bölümleri içerir.
- **Kelimeler:** kullanıcının bilmediği kelime ve terimler, geçtikleri soruya göre gruplu; soruda altı çizili. Önce "Anlamadım"
  denen sorulardakiler (cevaplanmamış olsa da; etiketli): `api/yolculuk.js` bu soruların aday kelimelerini (zamir, yardımcı
  fiil, edat gibi işlev kelimeleri dışındakiler) isteme kendisi ekler ve yapay zekadan çok temel olanlar dışında hepsini
  ister. Sonra diğer sorulardaki, seviyesine göre zor kelimeler. Denetim: kelime bir soruda geçmeli (düzenli çekimiyle de:
  trip/trips, commute/commuting); kullanıcı onu daha önce kendi cevabında kullandıysa (zaten biliyor) atılır, ama "Anlamadım"
  denen sorunun kelimesini yardımı gördükten sonra o sorunun ya da sonrakilerin cevabında kullanmışsa kalır.
- **PDF (`karne-pdf.js`):** "PDF olarak indir" yazdırma penceresi açmaz; PDF tarayıcıda pdfmake ile üretilir (A4, beyaz zemin,
  karnenin bütün bölümleri, sayfa numaralı; dosya hiçbir yere gönderilmez). Çalışma kitapçığı gibi: alıştırmalar numaralı,
  altında "Cevabın:" yazma çizgisi; cevaplar en sondaki "Cevap anahtarı"nda Türkçe cümleleriyle (anahtar bir alıştırmayla
  aynı sayfaya düşerse yeni sayfaya geçer). "Sonraki adım"da uygulamanın asıl adresi (sayfanın canonical adresi, `derle.py`
  SITE; önizleme ya da yerel adres PDF'e girmez) bağlantı ve QR kod olarak. Sonda "Konuşmanın tamamı": Ajan GM'in soruları
  ve kullanıcının cevapları ("Anlamadım" denenler işaretli; veri yalnızca tarayıcıda, sunucuda saklanmaz). Resimler
  `assets/img/pdf/` altında: başlıkta yuvarlak Ajan GM portresi (`ajan-gm-karne.jpg`, yeni yüzden; beyaz zemin,
  deniz yeşili halka) ve koyu Celcini logosu (`celcini-logo-koyu.png`, `logo-tam-beyaz.png`'nin şekli koyu renkle);
  portre "Ajan GM'in yorumu"nun yanında da durur. Sayfa yolları sürüm koduyla `data-pdf-portre` ve `data-pdf-logo`
  alanlarında; resim yüklenemezse PDF resimsiz çıkar. Analiz bitince ve düğme
  ekrana yaklaşınca önceden hazırlanır (kütüphane ve yazı tipleri ilk kez o an iner, yaklaşık 380 KB); dokununca dosya
  doğrudan `ajan-gm-karnesi-<seviye>-<konu>-<tarih>.pdf` olarak iner (indirmeyi yok sayan iOS tarayıcılarında yeni sekmede
  açılır); altında dosyanın bağlantısı kalır. Instagram gibi uygulamaların içindeki tarayıcıda inmeyebilir (karne bunu
  yazar). Vurgu rengi konunun rengidir, beyaz kâğıtta en az 5:1 olana dek koyulaşır. Analiz gelmezse PDF sayılar ve yedek
  yorumla çıkar; "Tekrar dene" başarılı olursa yenisi hazırlanır. Paylaş düğmesi ve yazdırma stili yok.
- **Cevap gönderme:** her cevap `tur: "konus"` isteğiyle gider (düşük effort, 2048 token, 25 sn). Geçici bir hata olursa
  (ağ kopması, yeni yayından sonraki ilk yavaş açılış, yapay zekanın gecikmesi) arayüz kullanıcı bir şey yapmadan bir kez
  yeniden dener ("Bağlantı yavaşladı, bir kez daha deniyorum…"); ikincisi de olmazsa cevap taslakta kalır ve "Bağlantı
  kurulamadı" yazar. Kullanılamayan yanıtta sunucu günlüğüne yalnızca bitiş nedeni (stop_reason) yazılır.
- **İki istek:** karne açılınca arayüz iki isteği aynı anda gönderir: `tur: "karne"` (değerlendirme, öneriler, yorum,
  sonraki adım; orta effort, 8192 token, 55 sn) ve `tur: "kelimeler"` (düşük effort, 3072 token, 40 sn); işlev sınırı 60 sn
  (`vercel.json` maxDuration; Hobby planında izinli). Her bölüm kendi yanıtı gelince çizilir; düşen bölümde "Tekrar dene"
  çıkar ve yalnızca eksik parça yeniden istenir. 20 sn'yi geçerse yükleniyor yazısı güncellenir. İkisi de bitince PDF
  hazırlanır. Kurala uymayan yanıtta günlüğe yalnızca bitiş nedeni (`stop_reason`) yazılır.
- **Karne denetimi:** `api/yolculuk.js` önerinin "sen dedin" kısmı cevaplarda aynen geçmiyorsa öneriyi atar; bilinmeyen
  değerlendirme satırını, İngilizce olmayan örnek ve kalıbı, kelimeyi (ya da çekimini) içermeyen örneği, cevabı eksik
  alıştırmayı ve listede olmayan ya da şimdiki konuyu gösteren sonraki konuyu da atar (öneri kalır).
- **Seviye önerisi:** altı soruyu "Anlamadım" demeden ve cevap başına ortalama `rahat` eşiği kadar kelimeyle bitiren bir üst
  seviyeyi; en az üç soruda "Anlamadım" diyen ya da ortalaması `kisa` eşiğinin altında kalan bir alt seviyeyi görür
  ("B1 ile yeni konu" düğmesi). Seviye yalnızca sekmenin belleğinde durur.
- **Kaynak:** `data/yolculuk/konular.json`. `seviyeler`: A1-C1 sırasıyla `kod`, `ad`, `en`, `aciklama` (seviye ekranındaki
  cümle), `soru` (yapay zekaya: bu seviyede soruların dili), `beklenti` (yapay zekaya: karnede bu seviyeden ne beklenir),
  `kisa` ve `rahat` (kelime eşikleri). Konular: `id`, `ikon` (`scripts/ikonlar.py`'deki ad), `ad` (İngilizce), `tr`;
  `seviyeler` altında her seviye için 6 basamak (`tur`, `en`; ilk basamakta ayrıca `basit`, `tr` ve `ipucu`).
  `python3 scripts/derle.py` sırayı ve alanları denetler. Sayfada her seviyenin yalnızca ilk sorusu durur (konu düğmesinin
  `data-ilk` alanında); diğer basamaklar ve seviyelerin yapay zeka metinleri `api/_yolculuk/veri.json`'da,
  `scripts/yolculuk-test.mjs` herkese açık dosyalara sızmadığını denetler.
- **Gizli ama ücretsiz:** `noindex`, sitemap'te ve menüde yok; üst şerit ve alt bilgi yok (`sayfa(..., yalin=True)`). Kod ve
  üyelik yok: girişte "Ücretsiz başla". Bunun yerine `api/yolculuk.js` iki fren uygular: POST yalnızca Celcini adreslerinden
  (Origin: canlı, Vercel önizlemeleri, celcini.com, yerel) kabul edilir; aynı IP'den 10 dakikada en fazla 120 istek geçer
  (sayaç işlevin belleğinde, IP tuzlu özetle; hiçbir yere yazılmaz). Bu frenler tarayıcıdan gelen kötüye kullanımı keser
  ama başlıkları taklit eden bir betiği durdurmaz; asıl üst sınır Anthropic bakiyesi: otomatik yükleme kapalı kalmalı. Anahtar `ANTHROPIC_API_KEY`; model `claude-haiku-5-5`, konuşmada düşük, karne analizinde orta effort.
  Ses tanımanın geçici anahtarları da aynı frenden geçer; onun üst sınırı da Deepgram bakiyesidir (otomatik yükleme kapalı kalmalı).
  Konuşma saklanmaz, günlüğe yazılmaz.

## Tasarım kuralları (özet)

- Palet: zemin `#CBE6F6`, kart `#FFFFFF`, çizgi `#9CCBEA`, okyanus mavisi `#0096C7`, koyu okyanus `#005F93`,
  metin `#0B1F3A` / `#46586D`, turuncu çizgi `#F4A27A`, turuncu zemin `#FDEBDD`.
- `#0096C7` üstünde beyaz yazı yalnızca ≥ 20px kalın (kontrast 3,39). Açık zeminde link ve ikon `#005F93`.
- Turuncu yalnızca vurgu: rozet zemini, fiyat alt çizgisi, ince çizgi. Turuncu renkte yazı yok.
- Logolar beyaz ve şeffaf; her zaman `#0096C7` zemin üstünde. Yeniden çizilmez, yalnızca boyutlandırılır.
- İkonlar Lucide, çizgi kalınlığı 1,5. Kartlar ince çizgi çerçeveli, gölge yok.
- Tek yazı ailesi (sistem yazısı), üç boyut: 16 / 20 / 32–48px. Fabricakit'in yoğun ekranında ikincil etiket 14px;
  telefonda üst şerit düğmelerinin ikon altı etiketi (Ses · Durdur · Bitir) 10px.

## Yayın (Vercel)

Framework Preset: **Other**. Build Command ve Output Directory **boş**. Depo kökü doğrudan yayınlanır.
`package.json`'daki tek bağımlılık (`@anthropic-ai/sdk`) yalnızca `api/` işlevleri içindir; Vercel kurar.
`vercel.json` temiz URL'leri, güvenlik başlıklarını ve Content-Security-Policy'yi tanımlar
(yalnızca kendi alan adından script, stil ve görsel; satır içi script/stil yok).
`.vercelignore` derleme kaynaklarını, önizlemeyi ve Claude çalışma dosyalarını yayından çıkarır.

## Lisans

Tüm hakları saklıdır © Celcini. İkonlar: Lucide (ISC lisansı).
