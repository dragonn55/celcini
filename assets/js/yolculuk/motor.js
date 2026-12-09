/* Ajan GM · Soru Yolculuğu: tarayıcıya ve sunucuya bağlı olmayan saf işlevler (Node'da da çalışır: scripts/yolculuk-test.mjs).
   Ses tanıma parçalarını birleştirme, kelime sayısı, karne özeti ve seviyeye göre ölçüler (farklı kelime, bağlaçlar, seviye
   önerisi), yedek Ajan GM yorumu, paylaşım metni ve sayaç yazısı.
   Metin temizliği, süre yazısı ve Ajan GM'in İngilizce sesini seçme ../ingilizce/motor.js'ten gelir (tek kaynak). */
import { metinTemiz, sureYazi } from "../ingilizce/motor.js";

export { metinTemiz, sureYazi, sesSec } from "../ingilizce/motor.js";

export const BASAMAK = 6;           /* her konunun soru sayısı (api/yolculuk.js ile aynı) */
export const EN_UZUN_CEVAP = 600;   /* tek cevabın en fazla karakteri (api/yolculuk.js ile aynı) */
export const TALIMAT = "Yarın için talimatım:";
export const SEVIYE_KODLARI = ["A1", "A2", "B1", "B2", "C1"]; /* kolaydan zora (data/yolculuk/konular.json ile aynı) */
/* Karnedeki seviyeye göre değerlendirme: başlıklar ve durumlar (api/yolculuk.js ile aynı anahtarlar) */
export const DEGERLENDIRME_AD = { dilbilgisi: "Dil bilgisi", cumle: "Cümle kurma", kelime: "Kelime çeşitliliği" };
export const DURUM_AD = { ust: "Seviyenin üstünde", seviye: "Seviyende", gelisiyor: "Gelişiyor" };
const KELIME = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
/* Cümleleri bağlamanın sayılabilir izi; listedeki sırayla gösterilir */
const BAGLACLAR = ["and", "but", "because", "so", "or", "when", "if", "then", "also", "while", "although", "though", "however",
  "since", "unless", "actually", "instead", "therefore", "whereas"];

const normal = (s) => String(s ?? "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();

/* Ses tanımanın sonuçlarını parça listesine çevirir. Bazı tarayıcılar (Android'de Chrome) her yeni sonuçta o ana kadarki
   cümlenin tamamını yeniden verir, bazıları yalnızca yeni parçayı; ikisinde de tekrar olmadan birleştirir. Liste,
   tanıyıcının duraksamalarda böldüğü parçalardır (noktalama bu sınırlara bakar). */
function parcaListesi(parcalar) {
  let liste = [];
  for (const ham of parcalar || []) {
    const p = metinTemiz(ham, EN_UZUN_CEVAP * 2);
    if (!p) continue;
    const np = normal(p);
    const nm = normal(liste.join(" "));
    if (!nm || np.startsWith(nm)) liste = [p]; /* ilk parça ya da öncekini de içeren birikimli sonuç */
    else if (nm.endsWith(np)) continue;        /* aynı parça yeniden geldi */
    else liste.push(p);
  }
  return liste;
}
export function parcalariBirlestir(parcalar) {
  return metinTemiz(parcaListesi(parcalar).join(" "), EN_UZUN_CEVAP);
}

/* Noktalama: ses tanıma nokta koymaz. Tanıyıcının duraksamada böldüğü iki parça arasına nokta konur ve yeni cümle büyük
   harfle başlar; ama önceki parça yarım kalmış görünüyorsa (the, to, like… ile bitiyorsa: "I like ... comedy movies") ya da
   sonraki bir devam sözüyle başlıyorsa (and, because, in…) nokta konmaz. Bitmiş cevabın sonuna nokta, soru kalıbıyla
   başlayan son cümleye soru işareti gelir. Tek başına "i" büyük yazılır. */
const DEVAM_BASI = new Set(("and but or so because cause when while if that which who whose where than also too very to of with for in on " +
  "at like as until till after before although though since unless about from by into").split(" "));
const YARIM_SONU = new Set(("a an the my your his our their its to of in on at for with from by about into and but or because if when than " +
  "very quite i we they he she like love want need prefer enjoy think").split(" "));
const SORU_BASI = new Set("can could would will do does did is are was were what why how where who which should have has".split(" "));
const SORU_IKINCI = new Set("you i we they it he she is are do does did was were can should there this that your my".split(" "));
const BITIS_ISARETI = /[.!?…]["'”’)]*$/;
const ilkKelime = (s) => (normal(s).match(/^[a-z']+/) || [""])[0];
const sonKelime = (s) => (normal(s).match(/[a-z']+$/) || [""])[0];
const buyukBasla = (s) => s.replace(/^([^\p{L}]*)(\p{L})/u, (_, a, b) => a + b.toUpperCase());
const kucukBasla = (s) => s.replace(/^([^\p{L}]*)(\p{L})/u, (_, a, b) => a + b.toLowerCase());
function sonIsaret(m) {
  if (!m || BITIS_ISARETI.test(m)) return m;
  const son = m.slice(Math.max(m.lastIndexOf(". "), m.lastIndexOf("? "), m.lastIndexOf("! ")) + 1);
  const [k1, k2] = normal(son).split(" ");
  return m + (SORU_BASI.has(k1) && SORU_IKINCI.has(k2) ? "?" : ".");
}
export function cumleKur(parcalar, bitti = true) {
  let m = "";
  for (const ham of parcalar || []) {
    const p = metinTemiz(ham, EN_UZUN_CEVAP * 2);
    if (!p) continue;
    if (!m) { m = buyukBasla(p); continue; }
    if (DEVAM_BASI.has(ilkKelime(p))) m = `${m.replace(/\.$/, "")} ${kucukBasla(p)}`;
    else if (YARIM_SONU.has(sonKelime(m))) m = `${m.replace(/\.$/, "")} ${p}`;
    else m = `${sonIsaret(m)} ${buyukBasla(p)}`;
  }
  m = m.replace(/(^|[\s"(])i(?=$|[\s'’.,!?])/g, "$1I");
  return bitti ? sonIsaret(m) : m;
}

/* Ses tanımanın seçenekleri arasından bağlama uyanı: tarayıcı her kesin sonuç için birkaç seçenek verebilir (maxAlternatives;
   iPhone'da ve Chrome'da). Sorunun, basit hâlinin, ipucunun, konunun ve kullanıcının önceki cevaplarının anlamlı kelimelerini
   (kökleriyle: increase/increasing, mood/moods) en çok içeren seçenek alınır: soru "mood" diyorsa "mode" değil "mood".
   Eşitlikte tanıyıcının ilk seçeneği kalır; bağlam kelimesi yoksa hiçbir şey değişmez. Üç harfli konu kelimeleri de sayılır
   (tea/T, sea/see, gym/Jim); işlev kelimeleri (the, you, that) ve kısaltmalar (don't, I'm, it's) sayılmaz. */
const BAGLAM_DISI = new Set(("the and you are for not but can was has had his her she him its our who why how all any one did get got let " +
  "say see too now out way may off yes use these those other every many " +
  "your what that this with have does from they there their them then when where which would could should " +
  "about think like really very much some more most been were will just also only into than").split(" "));
const KISALTMA = /['’](?:t|m|re|ve|ll|d)$/i;
function kelimeKoku(w) {
  let k = w.toLowerCase().replace(/['’]s$/, "");
  if (k.length > 5 && k.endsWith("ing")) return k.slice(0, -3).replace(/e$/, "");      /* increasing → increas */
  if (k.length > 4 && k.endsWith("ed")) return k.slice(0, -2).replace(/e$/, "");        /* increased → increas */
  if (k.length > 3 && k.endsWith("s") && !k.endsWith("ss")) k = k.slice(0, -1);         /* moods → mood, prices → price */
  return k.length > 3 ? k.replace(/e$/, "") : k;                                         /* price → pric, increase → increas, mode → mod */
}
const anlamliKokler = (metin) => (String(metin ?? "").match(KELIME) || [])
  .filter((w) => !KISALTMA.test(w) && !BAGLAM_DISI.has(w.toLowerCase().replace(/['’]s$/, ""))).map(kelimeKoku).filter((k) => k.length >= 3);
export function baglamKokleri(metinler) {
  return new Set((metinler || []).flatMap(anlamliKokler));
}
export function secenekSec(secenekler, baglam) {
  const liste = (secenekler || []).filter((x) => typeof x === "string" && x.trim());
  if (!liste.length) return "";
  if (!baglam || !baglam.size) return liste[0];
  let en = liste[0];
  let enPuan = -1;
  for (const s of liste) {
    const puan = anlamliKokler(s).filter((k) => baglam.has(k)).length;
    if (puan > enPuan) { en = s; enPuan = puan; }
  }
  return en;
}

/* Dinlerken ekranda görünen metin: önceki taslak, kesinleşen parçalar ve kesinleşmemiş son parça (ara), noktalı ama sonu
   açık (kullanıcı hâlâ konuşuyor). Birikimli ya da yinelenen parça bir kez yazılır. */
export function canliMetin(onceki, kesin, ara) {
  const parcalar = parcaListesi([...(kesin || []), ...(ara ? [ara] : [])]);
  return metinTemiz(cumleKur([onceki, ...parcalar], false), EN_UZUN_CEVAP);
}

/* Tanıyıcı son kelimeleri geri alırsa (önce "comedy movies", sonra yalnızca "comedy") ekranda görünmüş uzun hâli kalır:
   yeni metin eskinin başıysa eski döner, değilse (kelime düzeltildiyse ya da metin uzadıysa) yeni. */
export function kisalmasin(eski, yeni) {
  const ne = normal(eski), ny = normal(yeni);
  return ne.length > ny.length && ne.startsWith(ny) ? eski : yeni;
}

/* Dinleme bitince cevabın metni: ekranda görünen son hâl (gorunen; kısalmış olsa da uzun hâli) ya da önceki taslak,
   kesinleşen parçalar ve kesinleşmemiş son parça; sonuna nokta. Bazı tarayıcılar (özellikle telefonda) durdurulunca son
   cümleyi kesinleştirmez ya da kısaltır; o parça atılırsa ekranda yazılıp silinir. Kullanıcı ne gördüyse o gider. */
export function dinlemeMetni(onceki, kesin, ara, gorunen = "") {
  return metinTemiz(sonIsaret(kisalmasin(gorunen, canliMetin(onceki, kesin, ara))), EN_UZUN_CEVAP);
}

export function kelimeSay(s) {
  return (String(s ?? "").match(KELIME) || []).length;
}

const kelimeKumesi = (cevaplar) => {
  const k = new Set();
  for (const c of cevaplar || []) for (const w of String(c.cevap ?? "").toLowerCase().replace(/’/g, "'").match(KELIME) || []) k.add(w);
  return k;
};
/* Cevaplardaki farklı İngilizce kelime sayısı (büyük-küçük harf ayrılmaz) */
export function farkliKelime(cevaplar) {
  return kelimeKumesi(cevaplar).size;
}
/* Cevaplarda geçen bağlaçlar */
export function baglaclar(cevaplar) {
  const k = kelimeKumesi(cevaplar);
  return BAGLACLAR.filter((b) => k.has(b));
}

/* Karnedeki "Sonraki ders": yapay zekanın önerdiği konu listede varsa ve şimdiki konu değilse o; yoksa listede şimdiki konudan
   sonraki konu (sondaysa baştaki). Başka konu yoksa null. */
export function sonrakiKonuSec(idler, mevcut, onerilen) {
  const l = Array.isArray(idler) ? idler.filter(Boolean) : [];
  if (onerilen && onerilen !== mevcut && l.includes(onerilen)) return onerilen;
  const digerleri = l.filter((x) => x !== mevcut);
  if (!digerleri.length) return null;
  const i = l.indexOf(mevcut);
  return i < 0 ? digerleri[0] : l[(i + 1) % l.length];
}

/* Karnedeki kelimeler geçtikleri soruya göre gruplanır; sunucunun sırası korunur ("Anlamadım" denen sorulardakiler önce).
   Grup: { soru, yardim, kelimeler: [{ en, tr, ornek, bicim }] }. en ya da tr'si olmayan kayıt atlanır. */
export function kelimeGruplari(kelimeler) {
  const gruplar = [];
  const dizin = new Map();
  for (const w of Array.isArray(kelimeler) ? kelimeler : []) {
    if (!w || typeof w.en !== "string" || !w.en || typeof w.tr !== "string" || !w.tr) continue;
    const soru = typeof w.soru === "string" ? w.soru : "";
    let g = dizin.get(soru);
    if (!g) { g = { soru, yardim: w.yardim === true, kelimeler: [] }; dizin.set(soru, g); gruplar.push(g); }
    g.kelimeler.push({ en: w.en, tr: w.tr, ornek: typeof w.ornek === "string" ? w.ornek : "", bicim: typeof w.bicim === "string" && w.bicim ? w.bicim : w.en });
  }
  return gruplar.sort((a, b) => Number(b.yardim) - Number(a.yardim));
}

/* Sorudaki kelimeleri vurgulamak için parçalar: [{ metin, vurgu }]. bicimler: sorudaki yazılışlar (tek ya da birkaç kelime).
   Kelime sınırında, büyük-küçük harf ayrılmadan eşleşir; art arda vurgulanan kelimeler aradaki boşlukla tek parça olur. */
export function vurguParcalari(soru, bicimler) {
  const m = String(soru ?? "");
  const jeton = [...m.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)]
    .map((x) => ({ bas: x.index, son: x.index + x[0].length, w: x[0].toLowerCase().replace(/’/g, "'") }));
  const isaret = jeton.map(() => false);
  for (const b of bicimler || []) {
    const p = normal(b).split(" ").filter(Boolean);
    if (!p.length) continue;
    for (let i = 0; i + p.length <= jeton.length; i++) {
      if (p.every((w, j) => jeton[i + j].w === w)) for (let j = 0; j < p.length; j++) isaret[i + j] = true;
    }
  }
  const parcalar = [];
  let son = 0;
  for (let i = 0; i < jeton.length; i++) {
    if (!isaret[i]) continue;
    let k = i;
    while (k + 1 < jeton.length && isaret[k + 1] && /^\s+$/.test(m.slice(jeton[k].son, jeton[k + 1].bas))) k++;
    if (jeton[i].bas > son) parcalar.push({ metin: m.slice(son, jeton[i].bas), vurgu: false });
    parcalar.push({ metin: m.slice(jeton[i].bas, jeton[k].son), vurgu: true });
    son = jeton[k].son;
    i = k;
  }
  if (son < m.length) parcalar.push({ metin: m.slice(son), vurgu: false });
  return parcalar;
}

/* Ajan GM'in ağzı (yolculuk.js): konuşulan kelimenin ağız adımları [[biçim, süre ms], …]; biçim "kapali", "yarim" ya da
   "acik". Her hecede (ünlü grubu; sondaki sessiz e sayılmaz, en fazla 4) ağız açılıp kapanır: a ya da o geçen hecede tam,
   diğerlerinde yarım açılır. hece: bir hecenin süresi (ms). */
export function kelimeAgzi(kelime, hece) {
  const k = String(kelime ?? "").toLowerCase();
  if (!k) return [];
  const heceler = k.match(/[aeiouy]+/g) || ["e"];
  if (heceler.length > 1 && /[^aeiouyl]e$/.test(k)) heceler.pop();
  return heceler.slice(0, 4).flatMap((u) => (/[ao]/.test(u)
    ? [["acik", hece * 0.5], ["yarim", hece * 0.25], ["kapali", hece * 0.25]]
    : [["yarim", hece * 0.6], ["kapali", hece * 0.4]]));
}

/* Bütün metnin ağız adımları: kelimeler sırayla; virgülde kısa, cümle sonunda uzun duraksama (ağız kapalı). Kelime sınırı
   bildirmeyen seslerde konuşmanın başından yürür. */
export function metinAgzi(metin, hece) {
  return (String(metin ?? "").match(/[a-z0-9]+(?:['’][a-z0-9]+)*|[.!?]+|[,;:]/gi) || []).flatMap((p) => (
    /^[.!?]/.test(p) ? [["kapali", hece * 1.6]] : /^[,;:]$/.test(p) ? [["kapali", hece * 0.8]] : kelimeAgzi(p, hece)));
}

/* Kelime sınırı olayının (SpeechSynthesisEvent.charIndex) gösterdiği kelime; boşluk ya da noktalamaysa boş */
export function konumdakiKelime(metin, i) {
  const x = String(metin ?? "").slice(Math.max(0, Number(i) || 0)).match(/^[a-z0-9]+(?:['’][a-z0-9]+)*/i);
  return x ? x[0] : "";
}

/* Dinle düğmesi için: kalıptaki "..." boşlukları sesli okumada kısa bir duraksama olur */
export function sesliMetin(m) {
  return String(m ?? "").replace(/\s*(\.\.\.|…)\s*/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "").replace(/\s+/g, " ");
}

/* Karnenin seviye önerisi; seviye: { kod, kisa, rahat }, yardimSayisi: "Anlamadım" denen soru sayısı.
   Üst seviye: altı soru da cevaplandı, hiç "Anlamadım" denmedi ve cevap başına ortalama kelime "rahat" eşiği ya da üstü.
   Alt seviye: en az üç soruda "Anlamadım" dendi ya da en az üç cevapta ortalama "kisa" eşiğinin altında kalındı.
   Öneri yoksa (ya da üstü/altı yoksa) null. */
export function seviyeOnerisi(ozet, seviye, yardimSayisi) {
  const i = SEVIYE_KODLARI.indexOf(seviye && seviye.kod);
  if (i < 0 || !ozet || !ozet.basamak) return null;
  const ortalama = ozet.kelime / ozet.basamak;
  if (ozet.basamak >= BASAMAK && !yardimSayisi && ortalama >= seviye.rahat && i < SEVIYE_KODLARI.length - 1) {
    return { yon: "ust", kod: SEVIYE_KODLARI[i + 1] };
  }
  if (i > 0 && (yardimSayisi >= 3 || (ozet.basamak >= 3 && ortalama < seviye.kisa))) return { yon: "alt", kod: SEVIYE_KODLARI[i - 1] };
  return null;
}

/* cevaplar: [{ soru, cevap, takip? }] (yalnızca Ajan GM'in cevap kabul ettikleri; "Anlamadım" istekleri sayılmaz). Takip
   sorusunun cevabı basamak sayılmaz, kelimeleri o basamağın konuşmasına eklenir (cevap başına = kelime / basamak). */
export function karneOzeti(cevaplar, sureMs) {
  const c = cevaplar || [];
  return {
    basamak: Math.min(BASAMAK, c.filter((x) => !x.takip).length),
    kelime: c.reduce((t, x) => t + kelimeSay(x.cevap), 0),
    sureSn: Math.max(0, Math.round((sureMs || 0) / 1000)),
  };
}

/* Yapay zeka yorumu gelmezse: yalnızca özetteki sayılarla kısa bir Ajan GM yorumu */
export function yedekYorum(o) {
  if (!o.basamak) return `Bu yolculukta henüz cevap vermedin. ${TALIMAT} ilk soruya tek cümleyle bile olsa İngilizce cevap ver.`;
  const ilk = o.basamak >= BASAMAK
    ? `Merdivenin ${BASAMAK} basamağını da çıktın ve ${o.kelime} İngilizce kelime konuştun.`
    : `${BASAMAK} basamağın ${o.basamak} tanesini çıktın ve ${o.kelime} İngilizce kelime konuştun.`;
  const talimat = o.basamak >= BASAMAK
    ? "yeni bir konu seç ve her cevabına \"because\" ile bir neden ekle."
    : "aynı konuya dön ve bir basamak daha yukarı çık.";
  return `${ilk} ${TALIMAT} ${talimat}`;
}

export function paylasimMetni(o, karne, konuAd, seviyeKod = "") {
  const satirlar = [`Ajan GM karnem · ${seviyeKod ? `${seviyeKod} · ` : ""}${konuAd}`,
    `Basamak: ${o.basamak}/${BASAMAK} · Kelime: ${o.kelime} · Süre: ${sureYazi(o.sureSn)}`];
  const d = (karne && karne.degerlendirme) || {};
  const deg = Object.keys(DEGERLENDIRME_AD).filter((ad) => d[ad] && DURUM_AD[d[ad].durum]).map((ad) => `${DEGERLENDIRME_AD[ad]}: ${DURUM_AD[d[ad].durum]}`);
  if (deg.length) satirlar.push(deg.join(" · "));
  for (const x of ((karne && karne.oneriler) || []).slice(0, 3)) satirlar.push(`${x.sen} → ${x.daha_iyi}`);
  if (karne && karne.kelimeler && karne.kelimeler.length) {
    satirlar.push(`Kelimeler: ${karne.kelimeler.map((k) => `${k.en} (${k.tr})`).join(", ")}`);
  }
  if (karne && karne.yorum) satirlar.push(`Ajan GM: ${karne.yorum}`);
  return satirlar.join("\n");
}

/* Canlı sayaç: 74 → "01:14" */
export function saatYazi(sn) {
  const s = Math.max(0, Math.floor(sn || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
