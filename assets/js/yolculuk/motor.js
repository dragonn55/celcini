/* Ajan GM · Soru Yolculuğu: tarayıcıya ve sunucuya bağlı olmayan saf işlevler (Node'da da çalışır: scripts/yolculuk-test.mjs).
   Ses tanıma parçalarını birleştirme, kelime sayısı, karne özeti, yedek Ajan GM yorumu, paylaşım metni ve sayaç yazısı.
   Metin temizliği, süre yazısı ve Ajan GM'in İngilizce sesini seçme ../ingilizce/motor.js'ten gelir (tek kaynak). */
import { metinTemiz, sureYazi } from "../ingilizce/motor.js";

export { metinTemiz, sureYazi, sesSec } from "../ingilizce/motor.js";

export const BASAMAK = 6;           /* her konunun soru sayısı (api/yolculuk.js ile aynı) */
export const EN_UZUN_CEVAP = 600;   /* tek cevabın en fazla karakteri (api/yolculuk.js ile aynı) */
export const TALIMAT = "Yarın için talimatım:";

const normal = (s) => String(s ?? "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();

/* Ses tanımanın kesin sonuçlarını tek metne çevirir. Bazı tarayıcılar (Android'de Chrome) her yeni sonuçta o ana kadarki
   cümlenin tamamını yeniden verir, bazıları yalnızca yeni parçayı; ikisinde de tekrar olmadan birleştirir. */
export function parcalariBirlestir(parcalar) {
  let m = "";
  for (const ham of parcalar || []) {
    const p = metinTemiz(ham, EN_UZUN_CEVAP * 2);
    if (!p) continue;
    const np = normal(p);
    const nm = normal(m);
    if (!nm || np.startsWith(nm)) m = p;   /* ilk parça ya da öncekini de içeren birikimli sonuç */
    else if (nm.endsWith(np)) continue;    /* aynı parça yeniden geldi */
    else m = `${m} ${p}`;
  }
  return metinTemiz(m, EN_UZUN_CEVAP);
}

export function kelimeSay(s) {
  return (String(s ?? "").match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) || []).length;
}

/* cevaplar: [{ soru, cevap }] (yalnızca Ajan GM'in cevap kabul ettikleri; "Anlamadım" istekleri sayılmaz) */
export function karneOzeti(cevaplar, sureMs) {
  const c = cevaplar || [];
  return {
    basamak: Math.min(BASAMAK, c.length),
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

export function paylasimMetni(o, karne, konuAd) {
  const satirlar = [`Ajan GM karnem · ${konuAd}`,
    `Basamak: ${o.basamak}/${BASAMAK} · Kelime: ${o.kelime} · Süre: ${sureYazi(o.sureSn)}`];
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
