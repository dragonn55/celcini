/* Ajan GM · Soru Yolculuğu: karnenin PDF dosyası (ES modülü; yolculuk.js ilk gerektiğinde içe aktarır).
   Tarayıcının yazdırma penceresi açılmaz: pdfmake 0.3.16 (MIT, assets/js/vendor/pdfmake/) A4 bir PDF üretir ve dosya
   doğrudan iner ya da yeni sekmede açılır. Yazı tipi Roboto'nun Latin ve Türkçe harfli alt kümesi (SIL OFL 1.1; normal,
   kalın, italik; aynı klasörde). Kütüphane ve yazı tipleri yalnızca bu sitenin adresinden yüklenir (CSP: script-src ve
   connect-src 'self'). Belge tarayıcıda üretilir, hiçbir yere gönderilmez.
   karnePdf(veri) → Promise<Blob>. belgeTanimi(veri) saf işlevdir (tarayıcıya bağlı değil; scripts/yolculuk-test.mjs).
   veri: { konu: { ad, tr }, seviye: { kod, ad }, renk (konunun rengi, #RRGGBB; yoksa deniz yeşili), tarih, adres (uygulamanın
   adresi: bağlantı ve QR kod), kutular: [[etiket, değer]] (6 tane), analiz (yapay zeka analizi geldi mi), degerlendirme:
   [{ ad, durum, durumAd, not }], seviyeOnerisi, oneriler: [{ sen, daha_iyi, neden, ornekler, alistirma: { soru, cevap } | null,
   kartNot }], kelimeGruplari (motor.js kelimeGruplari), yorum, sonraki: { kalip, neden, konuAd } | null, konusma: [{ soru,
   cevap, yardim, takip }], resimler: { ajanGm, logo } }. karnePdf'e resimlerin site içi yolu verilir (/assets/img/pdf/:
   yuvarlak Ajan GM portresi ve koyu Celcini logosu), belgeTanimi'ne data: adresleri.
   Alıştırma gelirse numaralanır, altında yazma çizgisi, cevabı en sondaki cevap anahtarında (anahtar bir alıştırmayla aynı
   sayfaya düşerse yeni sayfaya geçer). Vurgu rengi konunun rengidir, beyaz kâğıtta en az 5:1 olana dek koyulaştırılır. */
import { vurguParcalari } from "./motor.js";

const TABAN = "/assets/js/vendor/pdfmake/";
const TEMEL = {
  metin: "#111827", ikincil: "#4B5563", vurgu: "#0B6E63", yesil: "#166534", turuncu: "#B4400A",
  panel: "#F4F7F7", cizgi: "#CBD5D5", vurguZemin: "#E7F3F1", turuncuZemin: "#FCEEE6",
};

/* Konunun rengi: beyaz kâğıtta en az 5:1 kontrast olana dek siyahla karıştırılır (WCAG göreli parlaklık); zemini %10'u */
const rgb = (h) => (/^#[0-9a-f]{6}$/i.test(h || "") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : null);
const onaltilik = (c) => `#${c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const parlaklik = (c) => {
  const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const beyazKontrast = (h) => { const c = rgb(h); return c ? 1.05 / (parlaklik(c) + 0.05) : 0; };
export function vurguRengi(renk) {
  const c = rgb(renk);
  if (!c) return TEMEL.vurgu;
  for (let k = 0; k <= 1; k += 0.02) {
    const d = c.map((x) => x * (1 - k));
    if (1.05 / (parlaklik(d) + 0.05) >= 5) return onaltilik(d);
  }
  return TEMEL.vurgu;
}
function renkler(renk) {
  const c = rgb(renk);
  if (!c) return TEMEL;
  return { ...TEMEL, vurgu: vurguRengi(renk), vurguZemin: onaltilik(c.map((x) => 255 - (255 - x) * 0.1)) };
}
const GENISLIK = 499; /* A4 (595 pt) eksi 48'er pt kenar boşluğu */
const YAZI_CIZGISI = 420; /* alıştırmadaki yazma çizgisi: kart içi (499 - 3 şerit - 24 iç boşluk) eksi "Cevabın:" */

/* Yazı tipinin alt kümesinde olmayan karakterler (emoji, başka alfabeler) çıkarılır; ok işareti "->" olur. kirp: false,
   satır içi parçalar için (aradaki boşluklar korunur). */
const DISARI = /[^\n\u0020-\u007E\u00A0-\u017F\u2010\u2011\u2013-\u2015\u2017-\u201E\u2020-\u2022\u2025-\u2027\u2030\u2032\u2033\u2039\u203A\u20AC\u20BA\u2122\u2212]/gu;
export function pdfMetin(s, kirp = true) {
  const m = String(s ?? "").normalize("NFC").replace(/\t/g, " ").replace(/[\u2192\u21D2\u279C]/g, "->").replace(/\u00AD/g, "").replace(DISARI, "").replace(/ {2,}/g, " ");
  return kirp ? m.trim() : m;
}

export function belgeTanimi(v) {
  const RENK = renkler(v.renk);
  const DURUM_RENK = { ust: RENK.yesil, seviye: RENK.vurgu, gelisiyor: RENK.turuncu };
  const t = (s) => pdfMetin(s);
  const etiket = (metin, renk = RENK.ikincil, ek = {}) => ({ text: metin, fontSize: 7.5, bold: true, characterSpacing: 0.8, color: renk, ...ek });
  const bos = (metin) => ({ text: metin, color: RENK.ikincil, margin: [0, 0, 0, 4] });
  /* Sayfa kırma işareti: görünmez, yer kaplamayan çizim (metin katmanına bir şey eklemez). pdfmake yalnızca sayfada yeri
     olan düğümleri pageBreakBefore'a sorar; bölünmez blokların içindeki düğümle sayfa kırmak içerik kaybettirebilir, bu
     yüzden işaretler blokların dışında durur. */
  const isaret = (id) => ({ id, canvas: [{ type: "line", x1: 0, y1: 0, x2: 0.01, y2: 0, lineWidth: 0.01, lineColor: "#FFFFFF" }] });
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

  /* Alıştırmalar numaralanır, cevapları en sondaki cevap anahtarına gider (önce kendin söyle, sonra bak) */
  const anahtar = [];
  const oneriler = (v.oneriler || []).map((x) => {
    const ic = [
      etiket("SEN DEDİN"), { text: t(x.sen), color: RENK.ikincil, margin: [0, 1, 0, 6] },
      etiket("DAHA DOĞAL", RENK.yesil), { text: t(x.daha_iyi), bold: true, fontSize: 11.5, color: RENK.yesil, margin: [0, 1, 0, 4] },
    ];
    if (x.neden) ic.push({ text: t(x.neden), margin: [0, 0, 0, 2] });
    const ornekler = (x.ornekler || []).filter(Boolean);
    if (ornekler.length) ic.push(etiket("ÖRNEKLER", RENK.vurgu, { margin: [0, 6, 0, 2] }), { ul: ornekler.map(t), markerColor: RENK.vurgu });
    if (x.alistirma && x.alistirma.soru && x.alistirma.cevap) {
      /* Anahtarda Türkçe cümle de durur (sunucu "Şunu İngilizce söyle: “…”" biçiminde kurar): sağı kapatıp kendini sınarsın */
      const tirnakli = /[“"]([^“”"]+)[”"]\s*$/.exec(x.alistirma.soru);
      anahtar.push({ tr: tirnakli ? tirnakli[1] : x.alistirma.soru, cevap: x.alistirma.cevap });
      ic.push(etiket(`ALIŞTIRMA ${anahtar.length}`, RENK.vurgu, { margin: [0, 6, 0, 2] }), { text: t(x.alistirma.soru) },
        { columns: [{ text: "Cevabın:", width: "auto", fontSize: 9, color: RENK.ikincil },
          { width: "*", canvas: [{ type: "line", x1: 0, y1: 11, x2: YAZI_CIZGISI, y2: 11, lineWidth: 0.7, lineColor: RENK.cizgi }] }],
          columnGap: 6, margin: [0, 10, 0, 2] });
    }
    if (x.kartNot) ic.push(etiket("ALAYLI NOTU", RENK.turuncu, { margin: [0, 6, 0, 1] }), { text: t(x.kartNot), color: RENK.ikincil });
    return kart(ic);
  });
  /* Alıştırmalı kartın hemen arkasına işaret (kart bölünmez, işaret kartın bittiği sayfada durur); ilk kart bölüm başlığıyla
     aynı bölünmez blokta olduğundan işaretler ikinci sıradan itibaren dizide ayrı öğe */
  const oneriBloklari = [];
  let alistirmaNo = 0;
  (v.oneriler || []).forEach((x, i) => {
    oneriBloklari.push(oneriler[i]);
    if (x.alistirma && x.alistirma.soru && x.alistirma.cevap) oneriBloklari.push(isaret(`alistirma-${++alistirmaNo}`));
  });
  if (!oneriBloklari.length) oneriBloklari.push(bos(v.analiz ? "Cevaplarında düzeltilecek bir şey çıkmadı. Böyle devam." : "Analiz alınamadı."));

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
        g.kelimeler.some((w) => w.ornek)
          ? { table: { widths: [104, 116, "*"], dontBreakRows: true,
              body: g.kelimeler.map((w) => [{ text: t(w.en), bold: true }, { text: t(w.tr), color: RENK.vurgu }, { text: t(w.ornek), italics: true, color: RENK.ikincil }]) },
            layout: kelimeDuzeni }
          : { table: { widths: [150, "*"], dontBreakRows: true,
              body: g.kelimeler.map((w) => [{ text: t(w.en), bold: true }, { text: t(w.tr), color: RENK.vurgu }]) },
            layout: kelimeDuzeni },
      ].filter(Boolean),
      margin: [0, 0, 0, 12], unbreakable: true,
    };
  });
  /* Kelimeler ayrı istekle gelir: kelimeAnaliz verilmemişse (eski çağrı) analiz bayrağına bakılır */
  const kelimeGeldi = typeof v.kelimeAnaliz === "boolean" ? v.kelimeAnaliz : !!v.analiz;
  if (!gruplar.length) gruplar.push(bos(kelimeGeldi ? "Sorularda zor kelime çıkmadı." : "Kelimeler alınamadı."));

  const s = v.sonraki || {};
  const sonraki = [];
  if (s.kalip) sonraki.push(etiket("ÇALIŞACAĞIN KALIP"), { text: t(s.kalip), fontSize: 13, bold: true, color: RENK.vurgu, margin: [0, 2, 0, 4] });
  if (s.neden) sonraki.push({ text: t(s.neden), margin: [0, 0, 0, 6] });
  if (s.konuAd) sonraki.push({ text: [{ text: "Sonraki ders: ", color: RENK.ikincil }, { text: t(s.konuAd), bold: true }], margin: [0, 0, 0, 2] });
  /* Uygulamanın asıl adresi: QR kod (kâğıttan telefonla okutulur) ve bağlantı */
  if (v.adres) {
    sonraki.push({ columns: [
      { width: 66, qr: v.adres, fit: 66, eccLevel: "M", foreground: RENK.metin },
      { width: "*", margin: [12, 6, 0, 0], stack: [
        etiket("YENİ KONUYA GEÇ", RENK.vurgu),
        { text: t(v.adres.replace(/^https?:\/\//, "").replace(/\/$/, "")), link: v.adres, fontSize: 9.5, color: RENK.vurgu, decoration: "underline", margin: [0, 3, 0, 3] },
        { text: "Telefonunun kamerasıyla okut ya da bağlantıya dokun.", fontSize: 8.5, color: RENK.ikincil },
      ] },
    ], margin: [0, 6, 0, 0] });
  }

  /* Ek: konuşmanın tamamı (soru, cevap; Anlamadım denenler işaretli) ve cevap anahtarı (önünde işaret: bir alıştırmayla
     aynı sayfaya düşerse yeni sayfaya geçer) */
  /* Takip sorusu ayrı numara almaz: önceki sorunun numarasıyla "TAKİP" etiketi */
  let soruNo = 0;
  const konusma = (Array.isArray(v.konusma) ? v.konusma : []).filter((k) => k && (k.soru || k.cevap)).map((k) => ({
    stack: [
      etiket(`SORU ${k.takip ? Math.max(1, soruNo) : ++soruNo}${k.takip ? " · TAKİP" : ""}${k.yardim ? " · ANLAMADIM DEDİN" : ""}`, k.yardim ? RENK.turuncu : RENK.ikincil),
      { text: t(k.soru), color: RENK.ikincil, margin: [0, 1, 0, 1] },
      { text: [{ text: "Sen: ", bold: true, color: RENK.vurgu }, { text: t(k.cevap) }] },
    ],
    fontSize: 9.5, margin: [0, 0, 0, 7], unbreakable: true,
  }));
  const anahtarTablosu = { table: { widths: [14, "*", "*"], dontBreakRows: true,
    body: anahtar.map((a, i) => [{ text: `${i + 1}.`, color: RENK.ikincil }, { text: t(a.tr), color: RENK.ikincil }, { text: t(a.cevap), bold: true, color: RENK.yesil }]) },
    layout: kelimeDuzeni };
  const ek = [
    ...(konusma.length ? bolum("Konuşmanın tamamı", "Ajan GM'in soruları ve senin cevapların.", konusma) : []),
    ...(anahtar.length ? [isaret("cevap-anahtari"), ...bolum("Cevap anahtarı", "Alıştırmaları önce kendin söyle, sonra buradan bak.", [anahtarTablosu])] : []),
  ];

  /* Resimler (data: adresi; karnePdf yükler): Ajan GM portresi başlıkta ve yorumun yanında, Celcini logosu sağ üstte.
     Yüklenemeyen resim yoksa yeri de olmaz; PDF yine çıkar. */
  const r = v.resimler || {};
  const resimler = Object.fromEntries(["ajanGm", "logo"].filter((k) => typeof r[k] === "string" && r[k]).map((k) => [k, r[k]]));
  const baslik = {
    columns: [
      resimler.ajanGm ? { image: "ajanGm", width: 60, height: 60 } : null,
      { width: "*", margin: [resimler.ajanGm ? 12 : 0, 2, 8, 0], stack: [
        etiket("AJAN GM · KONUŞMA KARNESİ", RENK.vurgu, { fontSize: 8.5 }),
        { text: t(v.konu.ad), fontSize: 21, bold: true, lineHeight: 1.1, margin: [0, 5, 0, 2] },
        { text: [v.konu.tr ? `${t(v.konu.tr)} · ` : "", { text: `${t(v.seviye.kod)} ${t(v.seviye.ad)}`, bold: true, color: RENK.vurgu }], fontSize: 10.5, color: RENK.ikincil },
      ] },
      { width: "auto", stack: [
        resimler.logo ? { image: "logo", width: 74, alignment: "right" } : null,
        { text: t(v.tarih), fontSize: 9, color: RENK.ikincil, alignment: "right", margin: [0, resimler.logo ? 6 : 0, 0, 0] },
      ].filter(Boolean) },
    ].filter(Boolean),
  };
  const yorumKart = kart([{ text: t(v.yorum) }], { zemin: RENK.vurguZemin });
  const yorum = resimler.ajanGm
    ? { columns: [{ image: "ajanGm", width: 36, height: 36, margin: [0, 1, 0, 0] }, { width: "*", stack: [yorumKart] }], columnGap: 10 }
    : yorumKart;

  return {
    pageSize: "A4",
    pageMargins: [48, 44, 48, 56],
    language: "tr-TR",
    info: { title: t(`Ajan GM karnesi · ${v.seviye.kod} · ${v.konu.ad}`), author: "Ajan GM · Celcini", subject: "İngilizce konuşma karnesi", creator: "Celcini", producer: "Celcini" },
    defaultStyle: { font: "Roboto", fontSize: 10, lineHeight: 1.3, color: RENK.metin },
    images: resimler,
    /* Cevap anahtarı alıştırmalarla aynı sayfada durmaz (pdfmake 0.3: düğüm bilgisi ve sayfadaki düğümleri veren işlevler) */
    pageBreakBefore: (dugum, sayfa) => dugum.id === "cevap-anahtari"
      && sayfa.getPreviousNodesOnPage().some((n) => typeof n.id === "string" && n.id.startsWith("alistirma-")),
    footer: (sayfa, toplam) => ({ margin: [48, 22, 48, 0], columns: [
      { text: "Ajan GM · Celcini · İngilizce konuşma pratiği", fontSize: 8, color: RENK.ikincil },
      { text: `Sayfa ${sayfa}/${toplam}`, fontSize: 8, color: RENK.ikincil, alignment: "right", width: "auto" },
    ] }),
    content: [
      baslik,
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: GENISLIK, y2: 0, lineWidth: 1.5, lineColor: RENK.vurgu }], margin: [0, 12, 0, 12] },
      satirlar.length ? { table: { widths: ["*", "*", "*"], body: satirlar },
        layout: { hLineWidth: (i, n) => (i === 0 || i === n.table.body.length ? 0 : 5), vLineWidth: (i) => (i === 0 || i === 3 ? 0 : 5),
          hLineColor: () => "#FFFFFF", vLineColor: () => "#FFFFFF", paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 7, paddingBottom: () => 7 } } : null,
      ...bolum(`Seviyene göre · ${t(v.seviye.kod)} ${t(v.seviye.ad)}`, "Cevapların yalnızca seçtiğin seviyeye göre değerlendirilir.", deg),
      ...bolum("Daha doğal söyle", anahtar.length
        ? "Her öneri kısa bir ders: nedeni, aynı kalıpla iki örnek ve bir alıştırma. Alıştırmaların cevabı en sondaki cevap anahtarında."
        : (v.oneriler || []).some((x) => (x.ornekler || []).length)
          ? "Her öneri kısa bir ders: nedeni ve aynı kalıpla iki örnek."
          : "Senin cümlen, daha doğal hâli ve nedeni.", oneriBloklari),
      ...bolum("Öğrenmen gereken kelimeler", "Ajan GM'in sorularındaki, seviyene göre zor kelimeler ve terimler. \"Anlamadım\" dediğin sorulardakiler en üstte.", gruplar),
      ...bolum("Ajan GM'in yorumu", "", [yorum]),
      ...(sonraki.length ? bolum(s.kalip || s.konuAd ? "Sonraki adım" : "Yeniden konuş", "", [kart(sonraki)]) : []),
      ...ek,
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

/* PDF resimleri: yalnızca sitenin /assets/img/ altından, JPEG ya da PNG; data: adresine çevrilir ve sayfa açık kaldıkça
   bellekte kalır. Yüklenemezse boş döner (PDF resimsiz çıkar). */
const resimBellek = new Map();
async function resimVerisi(yol) {
  if (typeof yol !== "string" || !yol.startsWith("/assets/img/")) return "";
  if (resimBellek.has(yol)) return resimBellek.get(yol);
  try {
    const c = await fetch(yol);
    if (!c.ok || !/^image\/(jpeg|png)\b/.test(c.headers.get("content-type") || "")) return "";
    const blob = await c.blob();
    const veri = await new Promise((tamam) => {
      const r = new FileReader();
      r.onload = () => tamam(typeof r.result === "string" ? r.result : "");
      r.onerror = () => tamam("");
      r.readAsDataURL(blob);
    });
    if (veri) resimBellek.set(yol, veri);
    return veri;
  } catch {
    return "";
  }
}

export async function karnePdf(veri) {
  const r = veri.resimler || {};
  const [pdfMake, ajanGm, logo] = await Promise.all([kutuphane(), resimVerisi(r.ajanGm), resimVerisi(r.logo)]);
  const kok = `${location.origin}${TABAN}`;
  /* Yalnızca kendi yazı tipi dosyalarımız indirilebilir; bir kez inince sayfa açık kaldıkça bellekte kalır */
  pdfMake.setUrlAccessPolicy((u) => typeof u === "string" && u.startsWith(kok));
  pdfMake.setUrlResourceCaching(true);
  pdfMake.setFonts({ Roboto: { normal: `${kok}Roboto-Regular.ttf`, bold: `${kok}Roboto-Medium.ttf`, italics: `${kok}Roboto-Italic.ttf`,
    bolditalics: `${kok}Roboto-Medium.ttf` } });
  return pdfMake.createPdf(belgeTanimi({ ...veri, resimler: { ajanGm, logo } })).getBlob();
}
