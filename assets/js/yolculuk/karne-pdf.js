/* Ajan GM · Soru Yolculuğu: karnenin PDF dosyası (ES modülü; yolculuk.js ilk gerektiğinde içe aktarır).
   Tarayıcının yazdırma penceresi açılmaz: pdfmake 0.3.16 (MIT, assets/js/vendor/pdfmake/) A4 bir PDF üretir. Yazı tipi
   Roboto'nun Latin ve Türkçe harfli alt kümesi (SIL OFL 1.1; normal, kalın, italik; aynı klasörde). Kütüphane ve yazı
   tipleri yalnızca bu sitenin adresinden yüklenir (CSP: script-src ve connect-src 'self'). Belge tarayıcıda üretilir,
   hiçbir yere gönderilmez.
   karnePdf(veri) → Promise<Blob>. belgeTanimi(veri) saf işlevdir (tarayıcıya bağlı değil; scripts/yolculuk-test.mjs).
   veri: { konu: { ad, tr }, seviye: { kod, ad }, tarih, adres, kutular: [[etiket, değer]] (6 tane), analiz (yapay zeka
   bölümü geldi mi), degerlendirme: [{ ad, durum, durumAd, not }], seviyeOnerisi, oneriler: [{ sen, daha_iyi, neden,
   ornekler, alistirma: { soru, cevap } | null, kart }], kelimeGruplari (motor.js kelimeGruplari), yorum,
   sonraki: { kalip, neden, konuAd } | null }.
   Renkler karnenin baskı renkleridir (assets/css/yolculuk.css @media print); beyaz kâğıtta en az 4,5:1 kontrast. */
import { vurguParcalari } from "./motor.js";

const TABAN = "/assets/js/vendor/pdfmake/";
const RENK = {
  metin: "#111827", ikincil: "#4B5563", vurgu: "#0B6E63", yesil: "#166534", turuncu: "#B4400A",
  panel: "#F4F7F7", cizgi: "#CBD5D5", vurguZemin: "#E7F3F1", turuncuZemin: "#FCEEE6",
};
const DURUM_RENK = { ust: RENK.yesil, seviye: RENK.vurgu, gelisiyor: RENK.turuncu };
const GENISLIK = 499; /* A4 (595 pt) eksi 48'er pt kenar boşluğu */

/* Yazı tipinin alt kümesinde olmayan karakterler (emoji, başka alfabeler) çıkarılır; ok işareti "->" olur. kirp: false,
   satır içi parçalar için (aradaki boşluklar korunur). */
const DISARI = /[^\n -~ -ſ‐‑–-―‗-„†-•‥-‧‰′″‹›€₺™−]/gu;
export function pdfMetin(s, kirp = true) {
  const m = String(s ?? "").normalize("NFC").replace(/[→⇒➜]/g, "->").replace(/­/g, "").replace(DISARI, "").replace(/[ \t]+/g, " ");
  return kirp ? m.trim() : m;
}

export function belgeTanimi(v) {
  const t = (s) => pdfMetin(s);
  const etiket = (metin, renk = RENK.ikincil, ek = {}) => ({ text: metin, fontSize: 7.5, bold: true, characterSpacing: 0.8, color: renk, ...ek });
  const bos = (metin) => ({ text: metin, color: RENK.ikincil, margin: [0, 0, 0, 4] });
  /* Kart: tek hücreli tablo, solda renkli şerit; sayfa arasında bölünmez (sayfadan uzunsa bölünür) */
  const kart = (icerik, { serit = RENK.vurgu, zemin = RENK.panel } = {}) => ({
    table: { widths: ["*"], body: [[{ stack: icerik, fillColor: zemin }]] },
    layout: { hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => serit,
      paddingLeft: () => 12, paddingRight: () => 12, paddingTop: () => 9, paddingBottom: () => 9 },
    margin: [0, 0, 0, 8], unbreakable: true,
  });
  /* Bölüm: başlık ve açıklama ilk blokla aynı sayfada kalır */
  const bolum = (baslik, not, bloklar) => {
    const bas = [{ text: baslik, fontSize: 13, bold: true, color: RENK.metin, margin: [0, 16, 0, not ? 1 : 6] }];
    if (not) bas.push({ text: not, fontSize: 8.5, color: RENK.ikincil, margin: [0, 0, 0, 7] });
    return [{ stack: [...bas, ...bloklar.slice(0, 1)], unbreakable: true }, ...bloklar.slice(1)];
  };

  const kutu = ([e, d]) => ({ stack: [{ text: t(e), fontSize: 8, color: RENK.ikincil }, { text: t(d), fontSize: 13, bold: true, color: RENK.vurgu, margin: [0, 2, 0, 0] }],
    fillColor: RENK.panel });
  const kutular = Array.isArray(v.kutular) ? v.kutular : [];
  const satirlar = [kutular.slice(0, 3), kutular.slice(3, 6)].filter((s) => s.length === 3).map((s) => s.map(kutu));

  const deg = (v.degerlendirme || []).map((d) => kart([
    { columns: [{ text: t(d.ad), bold: true, width: "*" },
      { text: t(d.durumAd), bold: true, fontSize: 8.5, color: DURUM_RENK[d.durum] || RENK.vurgu, width: "auto", margin: [8, 1, 0, 0] }] },
    { text: t(d.not), margin: [0, 3, 0, 0] },
  ], { serit: DURUM_RENK[d.durum] || RENK.vurgu }));
  if (!deg.length) deg.push(bos(v.analiz ? "Bu kez seviye değerlendirmesi gelmedi; yukarıdaki sayılar cevaplarından." : "Analiz alınamadı; yukarıdaki sayılar cevaplarından."));
  if (v.seviyeOnerisi) deg.push(kart([{ text: t(v.seviyeOnerisi) }], { serit: RENK.turuncu, zemin: RENK.turuncuZemin }));

  const oneriler = (v.oneriler || []).map((x) => {
    const ic = [
      etiket("SEN DEDİN"), { text: t(x.sen), color: RENK.ikincil, margin: [0, 1, 0, 6] },
      etiket("DAHA DOĞAL", RENK.yesil), { text: t(x.daha_iyi), bold: true, fontSize: 11.5, color: RENK.yesil, margin: [0, 1, 0, 4] },
    ];
    if (x.neden) ic.push({ text: t(x.neden), margin: [0, 0, 0, 2] });
    const ornekler = (x.ornekler || []).filter(Boolean);
    if (ornekler.length) ic.push(etiket("ÖRNEKLER", RENK.vurgu, { margin: [0, 6, 0, 2] }), { ul: ornekler.map(t), markerColor: RENK.vurgu });
    if (x.alistirma && x.alistirma.soru && x.alistirma.cevap) {
      ic.push(etiket("ALIŞTIRMA", RENK.vurgu, { margin: [0, 6, 0, 2] }), { text: t(x.alistirma.soru) },
        { text: [{ text: "Cevap: ", color: RENK.ikincil }, { text: t(x.alistirma.cevap), bold: true, color: RENK.yesil }], margin: [0, 2, 0, 0] });
    }
    if (x.kart) ic.push(etiket(`ALAYLI KART ${x.kart}`, RENK.turuncu, { margin: [0, 6, 0, 0] }));
    return kart(ic);
  });
  if (!oneriler.length) oneriler.push(bos(v.analiz ? "Cevaplarında düzeltilecek bir şey çıkmadı. Böyle devam." : "Analiz alınamadı."));

  /* Kelimeler: soru (kelimeleri altı çizili), altında kelime · Türkçesi · örnek tablosu */
  const kelimeDuzeni = { hLineWidth: () => 0, vLineWidth: () => 0, fillColor: (i) => (i % 2 === 0 ? RENK.panel : null),
    paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 4, paddingBottom: () => 4 };
  const gruplar = (v.kelimeGruplari || []).filter((g) => g && Array.isArray(g.kelimeler) && g.kelimeler.length).map((g) => {
    const parcalar = vurguParcalari(g.soru, g.kelimeler.map((w) => w.bicim || w.en));
    return {
      stack: [
        g.yardim ? etiket("ANLAMADIM DEDİĞİN SORU", RENK.turuncu) : etiket("SORU"),
        g.soru ? { text: parcalar.map((p) => (p.vurgu
          ? { text: pdfMetin(p.metin, false), bold: true, color: RENK.metin, decoration: "underline", decorationColor: RENK.vurgu }
          : pdfMetin(p.metin, false))), color: RENK.ikincil, margin: [0, 2, 0, 5] } : null,
        { table: { widths: [104, 116, "*"], dontBreakRows: true,
            body: g.kelimeler.map((w) => [{ text: t(w.en), bold: true }, { text: t(w.tr), color: RENK.vurgu }, { text: t(w.ornek), italics: true, color: RENK.ikincil }]) },
          layout: kelimeDuzeni },
      ].filter(Boolean),
      margin: [0, 0, 0, 12], unbreakable: true,
    };
  });
  if (!gruplar.length) gruplar.push(bos(v.analiz ? "Sorularda zor kelime çıkmadı." : "Analiz alınamadı."));

  const s = v.sonraki || {};
  const sonraki = [];
  if (s.kalip) sonraki.push(etiket("ÇALIŞACAĞIN KALIP"), { text: t(s.kalip), fontSize: 13, bold: true, color: RENK.vurgu, margin: [0, 2, 0, 4] });
  if (s.neden) sonraki.push({ text: t(s.neden), margin: [0, 0, 0, 6] });
  if (s.konuAd) sonraki.push({ text: [{ text: "Sonraki ders: ", color: RENK.ikincil }, { text: t(s.konuAd), bold: true }], margin: [0, 0, 0, 2] });
  if (v.adres) sonraki.push({ text: t(v.adres.replace(/^https?:\/\//, "")), link: v.adres, fontSize: 9, color: RENK.vurgu, decoration: "underline" });

  return {
    pageSize: "A4",
    pageMargins: [48, 44, 48, 56],
    language: "tr-TR",
    info: { title: t(`Ajan GM karnesi · ${v.seviye.kod} · ${v.konu.ad}`), author: "Ajan GM · Celcini", subject: "İngilizce konuşma karnesi", creator: "Celcini", producer: "Celcini" },
    defaultStyle: { font: "Roboto", fontSize: 10, lineHeight: 1.3, color: RENK.metin },
    footer: (sayfa, toplam) => ({ margin: [48, 22, 48, 0], columns: [
      { text: "Ajan GM · Celcini · İngilizce konuşma pratiği", fontSize: 8, color: RENK.ikincil },
      { text: `Sayfa ${sayfa}/${toplam}`, fontSize: 8, color: RENK.ikincil, alignment: "right", width: "auto" },
    ] }),
    content: [
      { columns: [etiket("AJAN GM · KONUŞMA KARNESİ", RENK.vurgu, { fontSize: 8.5 }), { text: t(v.tarih), fontSize: 9, color: RENK.ikincil, alignment: "right", width: "auto" }] },
      { text: t(v.konu.ad), fontSize: 22, bold: true, lineHeight: 1.1, margin: [0, 10, 0, 3] },
      { text: [v.konu.tr ? `${t(v.konu.tr)} · ` : "", { text: `${t(v.seviye.kod)} ${t(v.seviye.ad)}`, bold: true, color: RENK.vurgu }], fontSize: 11, color: RENK.ikincil },
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: GENISLIK, y2: 0, lineWidth: 1.5, lineColor: RENK.vurgu }], margin: [0, 10, 0, 12] },
      satirlar.length ? { table: { widths: ["*", "*", "*"], body: satirlar },
        layout: { hLineWidth: (i, n) => (i === 0 || i === n.table.body.length ? 0 : 5), vLineWidth: (i) => (i === 0 || i === 3 ? 0 : 5),
          hLineColor: () => "#FFFFFF", vLineColor: () => "#FFFFFF", paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 7, paddingBottom: () => 7 } } : null,
      ...bolum(`Seviyene göre · ${t(v.seviye.kod)} ${t(v.seviye.ad)}`, "Cevapların yalnızca seçtiğin seviyeye göre değerlendirilir.", deg),
      ...bolum("Daha doğal söyle", "Her öneri kısa bir ders: nedeni, aynı kalıpla iki örnek ve bir alıştırma.", oneriler),
      ...bolum("Öğrenmen gereken kelimeler", "Ajan GM'in sorularındaki, seviyene göre zor kelimeler ve terimler. \"Anlamadım\" dediğin sorulardakiler en üstte.", gruplar),
      ...bolum("Ajan GM'in yorumu", "", [kart([{ text: t(v.yorum) }], { zemin: RENK.vurguZemin })]),
      ...(sonraki.length ? bolum("Sonraki adım", "", [kart(sonraki)]) : []),
    ].filter(Boolean),
  };
}

/* pdfmake bir kez yüklenir (sitenin kendi adresinden); yüklenemezse sonraki denemede yeniden denenir */
let yukleme = null;
function kutuphane() {
  if (window.pdfMake) return Promise.resolve(window.pdfMake);
  if (!yukleme) {
    yukleme = new Promise((tamam, hata) => {
      const s = document.createElement("script");
      s.src = `${TABAN}pdfmake.min.js`;
      s.onload = () => (window.pdfMake ? tamam(window.pdfMake) : hata(new Error("pdfmake yüklenmedi")));
      s.onerror = () => { s.remove(); hata(new Error("pdfmake yüklenmedi")); };
      document.head.append(s);
    });
    yukleme.catch(() => { yukleme = null; });
  }
  return yukleme;
}

export async function karnePdf(veri) {
  const pdfMake = await kutuphane();
  const kok = `${location.origin}${TABAN}`;
  /* Yalnızca kendi yazı tipi dosyalarımız indirilebilir; bir kez inince sayfa açık kaldıkça bellekte kalır */
  pdfMake.setUrlAccessPolicy((u) => typeof u === "string" && u.startsWith(kok));
  pdfMake.setUrlResourceCaching(true);
  pdfMake.setFonts({ Roboto: { normal: `${kok}Roboto-Regular.ttf`, bold: `${kok}Roboto-Medium.ttf`, italics: `${kok}Roboto-Italic.ttf`,
    bolditalics: `${kok}Roboto-Medium.ttf` } });
  return pdfMake.createPdf(belgeTanimi(veri)).getBlob();
}
