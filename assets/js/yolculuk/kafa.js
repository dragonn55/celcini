/* Ajan GM · konuşan kafa (ES modülü). Görüşme karesinde taban resim (ağız kapalı) ve 6 ağız parçası: hafif açık, A, İ/E, O, U,
   F/V (/assets/img/ajan-gm-kafa/, JPEG). Kare tek bir tuvalde (canvas, 1024×1024) çizilir: önce taban, sonra o anki ağız parçası
   tabanın x 256, y 448 noktasına (512×416) asıl çözünürlükte. Ekrana ölçeklenen tek resim olduğu için katman, maske ya da
   kenar kayması yok; alan JPEG bloklarına hizalı ve kenarları tabanla aynı olduğundan dikiş de görünmez.
   Ağız, söylenen İngilizce metinden çıkarılan ağız şekilleriyle oynar: speechSynthesis'in sözcük sınırı olayı gelirse (Safari ve
   çoğu yerel ses) her kelimede o kelimeye eşitlenir, gelmezse tahmini süreyle ilerler; konuşma bitince ya da kesilince kapanır.
   Çizilen şekil karenin data-sekil alanında durur (0 kapalı … 6 F/V). Satır içi style yazılmaz (CSP). */
import { h } from "/fabricakit/js/arayuz/dom.js";

const KAPALI = 0, HAFIF = 1, A = 2, I = 3, O = 4, U = 5, F = 6;

/* Harf grupları: [yazım, [[şekil, ms], ...]] (konuşma hızı 1'de) */
const KALIPLAR = [
  ["tion", [[HAFIF, 130]]], ["ough", [[O, 120]]], ["igh", [[A, 90], [I, 60]]],
  ["ee", [[I, 130]]], ["ea", [[I, 130]]], ["ie", [[I, 120]]], ["ey", [[I, 120]]],
  ["oo", [[U, 110]]], ["ou", [[O, 80], [HAFIF, 60]]], ["ow", [[O, 80], [HAFIF, 60]]], ["oa", [[O, 130]]],
  ["oi", [[O, 80], [I, 60]]], ["oy", [[O, 80], [I, 60]]], ["ai", [[A, 70], [I, 60]]], ["ay", [[A, 70], [I, 60]]],
  ["au", [[O, 120]]], ["aw", [[O, 120]]], ["ue", [[U, 100]]], ["ew", [[U, 100]]],
  ["th", [[HAFIF, 80]]], ["sh", [[HAFIF, 100]]], ["ch", [[HAFIF, 100]]], ["ph", [[F, 90]]],
  ["wh", [[O, 70]]], ["qu", [[HAFIF, 50], [O, 70]]], ["ck", [[HAFIF, 60]]], ["ng", [[HAFIF, 70]]],
];
/* Kısaltmalar harf harf okunur (AI, GM, U) */
const HARF_ADI = {
  a: [[I, 120]], b: [[KAPALI, 60], [I, 100]], c: [[HAFIF, 60], [I, 100]], d: [[HAFIF, 60], [I, 100]], e: [[I, 120]],
  f: [[I, 70], [F, 80]], g: [[HAFIF, 60], [I, 100]], h: [[I, 70], [HAFIF, 90]], i: [[A, 90], [I, 70]], j: [[HAFIF, 60], [I, 100]],
  k: [[HAFIF, 60], [I, 100]], l: [[I, 70], [HAFIF, 80]], m: [[I, 80], [KAPALI, 80]], n: [[I, 80], [HAFIF, 70]], o: [[O, 130]],
  p: [[KAPALI, 60], [I, 100]], q: [[HAFIF, 60], [U, 110]], r: [[A, 100], [HAFIF, 60]], s: [[I, 70], [HAFIF, 90]],
  t: [[HAFIF, 60], [I, 100]], u: [[I, 50], [U, 110]], v: [[F, 60], [I, 100]], w: [[HAFIF, 80], [U, 80], [KAPALI, 50], [U, 90]],
  x: [[I, 70], [HAFIF, 90]], y: [[U, 50], [A, 70], [I, 60]], z: [[HAFIF, 60], [I, 100]],
};
const SESLI = /[aeiouy]/;
/* Sözcük sınırı hiç gelmezse ve tahmin bittiyse ses bitene kadar dönen ağız şekilleri */
const GEVELE = [HAFIF, A, HAFIF, O, HAFIF, A, HAFIF, O];

function kelimeSekilleri(ham) {
  if (/^[A-Z]{2,5}$/.test(ham) || (/^[A-Z]$/.test(ham) && ham !== "I" && ham !== "A")) {
    return [...ham.toLowerCase()].flatMap((c) => HARF_ADI[c] || [[HAFIF, 80]]);
  }
  if (/^\d+$/.test(ham)) return [...ham].flatMap(() => [[HAFIF, 60], [A, 90], [HAFIF, 60]]);
  if (/^i(['’]|$)/i.test(ham)) {
    const kalan = ham.slice(1).replace(/^['’]/, "");
    return [[A, 100], [I, 70], ...(kalan ? kelimeSekilleri(kalan) : [])];
  }
  const w = ham.toLowerCase().replace(/['’]/g, "");
  const out = [];
  for (let i = 0; i < w.length;) {
    const k = KALIPLAR.find(([yazim]) => w.startsWith(yazim, i));
    if (k) { out.push(...k[1]); i += k[0].length; continue; }
    const c = w[i], n = w[i + 1] || "", n2 = w[i + 2] || "";
    if (c === n && !SESLI.test(c)) { i += 1; continue; }
    switch (c) {
      case "a": out.push(w.length === 1 ? [HAFIF, 80] : [A, 110]); break;
      /* Geniş gülüş (I) ve öne büzülmüş dudak (U) görselleri abartılı: yalnızca uzun i (ee, ea, he, me) ve uzun u (oo, ue)
         seslerinde açılır; kısa e (get, yes) açık, kısa i (it, this) hafif açık ağızla gösterilir */
      case "e":
        if (i === w.length - 1 && w.length > 2 && !SESLI.test(w[i - 1])) break;
        out.push(i === w.length - 1 && w.length <= 3 ? [I, 95] : [A, 80]);
        break;
      case "i": out.push(n && !SESLI.test(n) && n2 === "e" && i + 2 === w.length - 1 ? [A, 90] : [HAFIF, 85]); break;
      case "o": out.push([O, 110]); break;
      case "u": out.push(n && !SESLI.test(n) && !SESLI.test(n2) ? [A, 90] : [U, 100]); break;
      case "y": {
        const tek = i > 0 && w.length <= 3 && !/[aeiou]/.test(w.slice(0, i));
        if (i === 0) out.push([HAFIF, 60]); else if (tek) out.push([A, 90], [I, 60]); else out.push([HAFIF, 90]);
        break;
      }
      case "w": out.push([O, 70]); break;
      case "m": case "b": case "p": out.push([KAPALI, 80]); break;
      case "f": case "v": out.push([F, 85]); break;
      case "h": out.push([HAFIF, 40]); break;
      default: out.push([HAFIF, 65]);
    }
    i += 1;
  }
  return out;
}

/* Metinden zaman çizelgesi: kareler [{ t, d, v }] ve kelime başlangıçları (ms, hız 1'de) */
export function agizPlani(metin, hiz = 1) {
  const kareler = [];
  let t = 0;
  const ekle = (v, d) => {
    const son = kareler[kareler.length - 1];
    if (son && son.v === v) son.d += d; else kareler.push({ v, d });
    t += d;
  };
  const kelimeler = [];
  const desen = /[\p{L}\p{N}'’]+/gu;
  let m;
  while ((m = desen.exec(metin))) {
    const t0 = t;
    for (const [v, d] of kelimeSekilleri(m[0])) ekle(v, d);
    if (t === t0) ekle(HAFIF, 80);
    kelimeler.push({ s: m.index, e: m.index + m[0].length, t0 });
    const sonra = metin.slice(m.index + m[0].length, m.index + m[0].length + 3);
    if (/^\s*[.!?…]/.test(sonra)) ekle(KAPALI, 330);
    else if (/^\s*[,;:—–]/.test(sonra)) ekle(KAPALI, 190);
  }
  /* Çok kısa şekiller (titreme) bir öncekine katılır, sonra aynı komşular birleşir */
  for (let i = 1; i < kareler.length; i++) if (kareler[i].d < 45 && kareler[i].v !== KAPALI) { kareler[i - 1].d += kareler[i].d; kareler.splice(i, 1); i--; }
  for (let i = 1; i < kareler.length; i++) if (kareler[i].v === kareler[i - 1].v) { kareler[i - 1].d += kareler[i].d; kareler.splice(i, 1); i--; }
  let acc = 0;
  for (const k of kareler) { k.t = acc; acc += k.d; }
  return { kareler, kelimeler, toplam: acc, hiz: hiz > 0 ? hiz : 1, bas: 0, son: 0, hizOrani: 1, ki: 0, sinirVar: false, onceki: null, canli: false };
}

/* Kare: { el, plan(metin, hiz), basla(p), sinir(p, ev), bitir(p), sus() }. yollar: { taban, agizlar: [6 yol] } */
export function konusanKafa(yollar) {
  const tuval = h("canvas", { sinif: "yk-kafa-tuval", width: "1024", height: "1024", "aria-hidden": "true" });
  const ctx = tuval.getContext ? tuval.getContext("2d") : null;
  /* Tuval yoksa ağzı kapalı taban durağan gösterilir */
  const el = h("div", { sinif: "yk-portre yk-kare-portre yk-kafa", "data-sekil": "0" },
    ctx ? tuval : h("img", { src: yollar.taban, alt: "", width: "1024", height: "1024", decoding: "async" }));
  const resim = (src) => { const r = new Image(); r.decoding = "async"; r.src = src; return r; };
  const taban = resim(yollar.taban);
  const parcalar = yollar.agizlar.map(resim);
  const hazir = (r) => r.complete && r.naturalWidth > 0;

  let istenen = KAPALI; /* gösterilmesi gereken şekil */
  let cizilen = -1;     /* tuvalde duran şekil; resimler yüklenince yeniden çizilir */
  let aktif = null;
  let dongu = 0;

  function goster(v) {
    istenen = v;
    if (!ctx || v === cizilen || !hazir(taban)) return;
    const p = v > KAPALI ? parcalar[v - 1] : null;
    if (p && !hazir(p)) return; /* parça gelmeden tabanı bozma; gelince çizilir */
    ctx.drawImage(taban, 0, 0, 1024, 1024);
    if (p) ctx.drawImage(p, 256, 448, 512, 416);
    cizilen = v;
    el.dataset.sekil = String(v);
  }
  for (const r of [taban, ...parcalar]) r.addEventListener("load", () => { cizilen = -1; goster(istenen); });
  function sekilAt(p, t) {
    const k = p.kareler;
    if (!k.length) return KAPALI;
    let i = p.ki;
    if (i >= k.length || k[i].t > t) i = 0;
    while (i < k.length - 1 && k[i + 1].t <= t) i++;
    p.ki = i;
    return k[i].v;
  }
  function kare(simdi) {
    const p = aktif;
    if (!p) { dongu = 0; goster(KAPALI); return; }
    const dt = Math.min(100, simdi - p.son);
    p.son = simdi;
    p.bas += dt * p.hiz * p.hizOrani;
    /* Bitiş olayı hiç gelmezse (bazı tarayıcılar) döngü boşa dönmesin */
    if (p.bas > p.toplam * 2.5 + 3000) { p.canli = false; aktif = null; dongu = 0; goster(KAPALI); return; }
    let v = KAPALI;
    if (p.bas < p.toplam) v = sekilAt(p, p.bas);
    else if (!p.sinirVar && p.canli && p.bas < p.toplam * 2.5 + 1500) v = GEVELE[Math.floor((p.bas - p.toplam) / 95) % GEVELE.length];
    goster(v);
    dongu = requestAnimationFrame(kare);
  }

  return {
    el,
    plan: agizPlani,
    basla(p) {
      if (!p) return;
      aktif = p;
      p.bas = 0; p.son = performance.now(); p.ki = 0; p.canli = true;
      if (!dongu) dongu = requestAnimationFrame(kare);
    },
    /* Sözcük sınırı: o kelimenin başına atla; gerçek hızı tahmine oranla ve sonraki kelimelerde kullan */
    sinir(p, ev) {
      if (!p || p !== aktif || (ev && ev.name && ev.name !== "word")) return;
      const ci = (ev && ev.charIndex) | 0;
      const k = p.kelimeler.findIndex((w) => w.e > ci);
      if (k < 0) return;
      const simdi = performance.now();
      if (p.onceki && k > p.onceki.k) {
        const tahmin = (p.kelimeler[k].t0 - p.kelimeler[p.onceki.k].t0) / p.hiz;
        const gercek = simdi - p.onceki.t;
        if (gercek > 50 && tahmin > 0) p.hizOrani = Math.min(2.4, Math.max(0.4, p.hizOrani * 0.4 + (tahmin / gercek) * 0.6));
      }
      p.onceki = { k, t: simdi };
      p.sinirVar = true;
      p.bas = p.kelimeler[k].t0;
      p.son = simdi;
      p.ki = 0;
    },
    bitir(p) {
      if (p && p !== aktif) return; /* yeni cümle başlamışsa eskinin bitişi ağzı kapatmaz */
      if (aktif) aktif.canli = false;
      aktif = null;
      goster(KAPALI);
    },
    sus() {
      if (aktif) aktif.canli = false;
      aktif = null;
      goster(KAPALI);
    },
  };
}
