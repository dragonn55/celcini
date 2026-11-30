/* Ajan GM · İngilizce: tarayıcıya ve sunucuya bağlı olmayan saf işlevler (Node'da da çalışır: scripts/ingilizce-test.mjs).
   Metin temizliği, karne özeti, süre yazısı, yedek Ajan GM yorumu, paylaşım metni ve Ajan GM'in İngilizce sesini seçme. */

export const EN_FAZLA_TUR = 12;    /* bir dersteki kullanıcı cümlesi (api/ingilizce.js ile aynı) */
export const EN_UZUN_METIN = 300;  /* tek cümlenin en fazla karakteri (api/ingilizce.js ile aynı) */
export const TALIMAT = "Yarın için talimatım:";

export function metinTemiz(s, n = EN_UZUN_METIN) {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
}

const anahtar = (s) => metinTemiz(s).toLowerCase().replace(/[.,!?;:'"’]/g, "");

/* turlar: [{ kim: "gm" | "ben", metin, duzeltmeler?: [{ yanlis, dogru, aciklama, kart }], kelimeler?: [{ en, tr }], bekliyor? }]
   Aynı düzeltme ve aynı kelime karnede bir kez görünür. Cevabı gelmeden ders biten cümle (bekliyor) sayılmaz. */
export function karneOzeti(turlar, sureMs) {
  const benim = (turlar || []).filter((t) => t.kim === "ben" && !t.bekliyor);
  const duzeltmeler = [];
  const gorulen = new Set();
  for (const t of benim) {
    for (const d of t.duzeltmeler || []) {
      const k = `${anahtar(d.yanlis)}→${anahtar(d.dogru)}`;
      if (gorulen.has(k)) continue;
      gorulen.add(k);
      duzeltmeler.push({ yanlis: d.yanlis, dogru: d.dogru, aciklama: d.aciklama || "", kart: d.kart ?? null });
    }
  }
  const kelimeler = [];
  const kelimeGorulen = new Set();
  for (const t of turlar || []) {
    for (const w of t.kelimeler || []) {
      const k = anahtar(w.en);
      if (!k || kelimeGorulen.has(k)) continue;
      kelimeGorulen.add(k);
      kelimeler.push({ en: w.en, tr: w.tr });
    }
  }
  const hatasiz = benim.filter((t) => !(t.duzeltmeler || []).length).length;
  return { cumle: benim.length, hatasiz, sureSn: Math.max(0, Math.round((sureMs || 0) / 1000)), duzeltmeler, kelimeler };
}

export function sureYazi(sn) {
  const d = Math.floor(sn / 60);
  const s = sn % 60;
  return d ? `${d} dk${s ? ` ${s} sn` : ""}` : `${s} sn`;
}

/* Yapay zeka yorumu gelmezse: yalnızca özetteki sayılarla kısa bir Ajan GM yorumu */
export function yedekYorum(o) {
  if (!o.cumle) return `Bu derste hiç konuşmadın. ${TALIMAT} bir sonraki derste kendini İngilizce tanıtarak başla.`;
  const ilk = o.duzeltmeler.length
    ? `${o.cumle} cümle kurdun, ${o.duzeltmeler.length} hatanı düzelttik.`
    : `${o.cumle} cümle kurdun ve düzeltilecek hata çıkmadı.`;
  const talimat = o.duzeltmeler.length
    ? `"${o.duzeltmeler[0].dogru}" kalıbını üç kez yüksek sesle söyle.`
    : "bir sonraki derste daha uzun cümleler kur.";
  return `${ilk} ${TALIMAT} ${talimat}`;
}

export function paylasimMetni(o, yorum, senaryoAd) {
  const satirlar = [`Ajan GM karnem · ${senaryoAd}`,
    `Süre: ${sureYazi(o.sureSn)} · Cümle: ${o.cumle} · Düzeltme: ${o.duzeltmeler.length}`];
  for (const d of o.duzeltmeler.slice(0, 5)) satirlar.push(`✗ ${d.yanlis} → ✓ ${d.dogru}`);
  if (o.kelimeler.length) satirlar.push(`Yeni kelimeler: ${o.kelimeler.map((k) => `${k.en} (${k.tr})`).join(", ")}`);
  if (yorum) satirlar.push(`Ajan GM: ${yorum}`);
  return satirlar.join("\n");
}

/* Ajan GM'in sesi: önce bilinen erkek İngilizce sesler, yoksa İngiliz, sonra Amerikan, sonra herhangi bir İngilizce ses */
const TERCIH = ["Daniel", "Arthur", "Google UK English Male", "Microsoft Ryan", "Microsoft Guy", "Aaron", "Microsoft David", "Alex", "Fred"];
export function sesSec(sesler) {
  const ingilizce = (sesler || []).filter((s) => /^en[-_]/i.test(s.lang || ""));
  for (const ad of TERCIH) {
    const s = ingilizce.find((x) => (x.name || "").startsWith(ad));
    if (s) return s;
  }
  return ingilizce.find((s) => /^en[-_]GB/i.test(s.lang)) || ingilizce.find((s) => /^en[-_]US/i.test(s.lang)) || ingilizce[0] || null;
}
