# mixora-balance

**Gelir, gider, alacak ve borçlarını Windows’ta çevrimdışı takip et.** Bugün elinde ne kadar para olduğunu, kimden ödeme beklediğini ve hangi borcun vadesinin yaklaştığını tek ekranda gör. Hesap açman gerekmez. Kayıtların kendi bilgisayarında kalır.

[**Windows x64 için indir**](https://github.com/mixorastudiodev/mixora-balance/releases/download/v1.1.1/mixora-balance-1.1.1-windows-x64-setup.exe) · [Tüm sürümler](https://github.com/mixorastudiodev/mixora-balance/releases) · [English guide](README.md)

![Örnek verilerle genel bakış ekranında bakiye, yaklaşan ödemeler, son altı ay ve son işlemler](docs/genel-bakis.png)

## İlk kaydını oluştur

1. [Kurulum dosyasını](https://github.com/mixorastudiodev/mixora-balance/releases/download/v1.1.1/mixora-balance-1.1.1-windows-x64-setup.exe) çalıştır veya [kurulumsuz EXE’yi](https://github.com/mixorastudiodev/mixora-balance/releases/latest/download/mixora-balance.exe) indir. İki seçenek de [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) kullanır. Bilgisayarında WebView2 yoksa kurulum sırasında internet gerekir. Dosyalar dijital olarak imzalanmadığı için Windows yayıncı uyarısı gösterebilir.
2. İlk açılışta **Kişisel** profili 0,00 ₺ bakiye ve boş geçmişle gelir. Ekran görüntülerindeki kayıtlar yalnızca örnektir. Ev ve iş harcamalarını ayrı tutmak için **Kişisel → Yeni Profil** seçebilirsin.
3. **Hızlı İşlemler** bölümünde **Gelir** veya **Gider** seç. Tutarı yaz, kategoriyi seç ve kaydet. Örneğin `1250,90` yazdığında tutar `1.250,90` olarak görünür.
4. **Ayarlar → Görünüm → Dil / Language** bölümünden Türkçe veya İngilizce seçebilirsin. Bu tercih kilit ekranında da geçerlidir. Tarih seçicinin biçimini Windows belirler. Para birimini değiştirdiğinde tüm profillerde simge değişir, kur dönüşümü yapılmaz.

## Beklenen ödeme bakiyeye ne zaman eklenir?

Bir müşterinden 2.500 ₺ alacağın olduğunu düşün. **Alacaklar** bölümüne adını, tutarı ve vadeyi gir. Ödeme beklerken mevcut bakiyen değişmez. Para geldiğinde **Tahsil Edildi** seçeneğine bas. O günün gelirlerine otomatik olarak 2.500 ₺ eklenir. Aynı tutarı ayrıca gelir olarak girmene gerek kalmaz. Erken işaretlediysen **Geri Al** ile düzeltebilirsin. Borçlarda da **Ödendi** seçeneği aynı şekilde bir gider oluşturur.

| Merak ettiğin konu | Nereden bakabilirsin? |
| --- | --- |
| Şu an elimde ne kadar para var? | **Genel Bakış** ekranındaki net bakiye, toplam gelirden giderleri çıkarır. Bekleyen ödemeler vade sırasıyla ayrı görünür. |
| En çok nereye harcadım? | **Grafikler** giderleri kategoriye göre sıralar. İki tarih seçerek yeşil gelir ve kırmızı gider çizgilerini karşılaştırabilirsin. |
| Geçen ay hangi kayıtlar değişti? | **Geçmiş** içinde kişi veya açıklama ara. Ay, tür ve hareket filtrelerini birlikte kullanabilirsin. Silinen kayıtların yalnızca türü ve silinme zamanı kalır. |
| Bu ay markete ne kadar ödedim? | **Gelir - Gider** ekranında ay ve kategori seç. Alttaki toplamlar filtrelediğin kayıtlara göre güncellenir. |

![Altı aylık gelir ve gider çizgileri, öngörülen net tutar ve giderlerin kategori dağılımı](docs/grafikler.png)

Başlangıç ve bitiş günleri hesaba katılır. Gelir ve giderler işlem gününe göre gösterilir. Öngörülen net tutar hesaplanırken o dönemde vadesi gelen bekleyen alacaklar eklenir, borçlar çıkarılır.

## Kayıtlarını taşı ve koru

Windows, uygulamanın WebView2 verilerini `%LOCALAPPDATA%\app.mixora-balance.desktop` altında saklar. Kurulum dosyasını veya EXE’yi arkadaşına gönderdiğinde kayıtların paylaşılmaz.

- **Önceki isimle çalışan sürümden veya başka bir bilgisayardan geçiyorsan** eski uygulamada **Ayarlar → JSON Dışa Aktar** seç. Ardından mixora-balance içinde **Ayarlar → JSON İçe Aktar** seç. Yeni uygulama ayrı bir klasör kullanır. İçe aktarma tüm profillerin, temanın ve para biriminin yerini alacağı için önce mevcut kayıtlarını yedekle.
- **JSON Dışa Aktar** tüm profilleri geçmiş ve kategorilerle birlikte yedekler. **CSV Dışa Aktar** aktif profili Excel’de incelemek içindir. CSV’de borç ve alacaklarla birlikte bağlı işlemler de bulunur. Nakit bakiyesini hesaplarken yalnızca Gelir ve Gider satırlarını topla.
- **Ayarlar → Uygulama Şifresi → Şifre Belirle** ile en az sekiz karakterli bir şifre oluşturabilirsin. Tüm profiller bu cihazda şifrelenir. Üst çubuktaki kilit düğmesiyle uygulamayı kapatmadan kilitleyebilirsin. Yerel şifreleme için 600.000 yinelemeli PBKDF2-SHA-256 ve XChaCha20-Poly1305 kullanılır. JSON içe aktardığında şifren ve dil tercihin değişmez.

**Unutulan şifre kurtarılamaz. JSON ve CSV dosyaları şifresizdir.** Yedeklerini güvenli bir yerde sakla. Şifreyi açmak eski yedekleri veya diskteki eski veri kalıntılarını korumaz.

## Kaynaktan derleme

Windows x64, Node.js 24+, npm, Rust stable MSVC, Visual Studio C++ Build Tools, Windows SDK ve WebView2 gerekir. [Tauri ön koşullarını incele](https://v2.tauri.app/start/prerequisites/).

```powershell
npm ci
npm test
npm run installer
```

Proje kökünde `mixora-balance.exe`, `src-tauri/target/release/bundle/nsis/` altında Windows kurulum dosyası oluşur. Geliştirme için `npm run desktop`, yalnızca EXE için `npm run exe` kullan.

Arayüz React, TypeScript ve Tailwind CSS ile geliştirildi. Tauri 2 masaüstü penceresini ve dosya kaydetme işlemlerini yönetir. Hesaplamalar `src/domain`, veri saklama ve yedekleme `src/storage`, çeviriler `src/i18n.ts` içindedir.

## Lisans

[MIT](LICENSE). [Geist](docs/Geist-LICENSE.txt) ve [Lucide](docs/Lucide-LICENSE.txt) kendi lisanslarıyla kullanılır.
