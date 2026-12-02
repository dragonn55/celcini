/* Ajan GM · Soru Yolculuğu (gizli test uygulaması /ajan-gm/uygulama/) testi: veri ve sayfa (noindex, sitemap'te yok, ilk
   sorudan sonraki basamaklar herkese açık dosyalara sızmıyor), api/yolculuk.js (kod yok: kaynak ve IP freni, durumlar, yardım isteği, son basamak,
   karne denetimi: uydurma öneri atılır; kelimeler sorulardan gelir, kullanıcının söylediği kelime atılır, "Anlamadım" denen
   sorudakiler önce) ve assets/js/yolculuk/motor.js.
   Ağa çıkmaz: Claude API çağrısı sahte fetch ile taklit edilir; anahtar test değeridir.
   Çalıştırma: node scripts/yolculuk-test.mjs (npm run check içinde de çalışır; önce python3 scripts/derle.py) */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASAMAK, EN_UZUN_CEVAP, TALIMAT, parcalariBirlestir, kelimeSay, karneOzeti, yedekYorum, paylasimMetni, saatYazi } from "../assets/js/yolculuk/motor.js";

const require = createRequire(import.meta.url);
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const api = require("../api/yolculuk.js");

let hatalar = 0;
let denetim = 0;
const dogrula = (kosul, mesaj) => { denetim += 1; if (!kosul) { hatalar += 1; console.error(`✗ ${mesaj}`); } };
const oku = (yol) => fs.readFileSync(path.join(KOK, yol), "utf8");

/* ---------- veri ve sayfa ---------- */
const kaynak = JSON.parse(oku("data/yolculuk/konular.json"));
const veri = JSON.parse(oku("api/_yolculuk/veri.json"));
dogrula(kaynak.konular.length >= 10 && veri.konular.length === kaynak.konular.length, `konu sayısı: ${veri.konular.length}`);
dogrula(veri.konular.every((k) => k.basamaklar.length === BASAMAK), "her konu 6 basamak olmalı");
dogrula(veri.konular.every((k) => k.basamaklar.map((b) => b.seviye).join() === "1,2,2,3,4,5"), "seviyeler 1,2,2,3,4,5 sırasıyla");
dogrula(veri.kartlar.length >= 100 && veri.kartlar.some((x) => x.no === 151 && x.b.includes("I am agree")), "kilitli veride Alaylı kart başlıkları olmalı");
dogrula(veri.kartlar.every((x) => !("t" in x)), "kart açıklama metinleri (t) bu dosyaya girmemeli");

const sayfa = oku("ajan-gm/uygulama/index.html");
dogrula(sayfa.includes('<meta name="robots" content="noindex">'), "/ajan-gm/uygulama/ noindex değil");
dogrula(!oku("sitemap.xml").includes("/ajan-gm/uygulama/"), "/ajan-gm/uygulama/ sitemap'te olmamalı");
dogrula(!oku("index.html").includes("/ajan-gm/uygulama/") && !oku("ajan-gm/index.html").includes("/ajan-gm/uygulama/"), "gizli uygulamaya bağlantı verilmemeli");
dogrula(!sayfa.includes('class="serit"') && !sayfa.includes("<footer"), "uygulama sayfasında üst şerit ve alt bilgi olmamalı");
dogrula(sayfa.includes("data-yk-basla") && sayfa.includes("Ücretsiz başla") && !sayfa.includes("Erişim kodu") && !sayfa.includes("data-yk-kod-form"), "girişte kod yok, \"Ücretsiz başla\" var");
dogrula((sayfa.match(/data-yk-konu="/g) || []).length === kaynak.konular.length, "sayfadaki konu sayısı veriyle aynı değil");
const kacis = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
for (const k of kaynak.konular) {
  const ilk = k.basamaklar[0];
  dogrula(sayfa.includes(`data-soru="${kacis(ilk.en)}"`) && sayfa.includes(`data-basit="${kacis(ilk.basit)}"`), `${k.id}: ilk soru ve basit hâli sayfada olmalı`);
}
/* İlk sorudan sonraki basamaklar yalnızca api/_yolculuk'ta: herkese açık HTML, JS ve JSON'larda olmamalı */
const kilitli = kaynak.konular.flatMap((k) => k.basamaklar.slice(1).map((b) => b.en));
const acikDosyalar = [];
(function tara(dizin) {
  for (const ad of fs.readdirSync(dizin, { withFileTypes: true })) {
    if ([".git", "node_modules", "data", "api", "scripts", "_onizleme", "docs", ".claude"].includes(ad.name)) continue;
    const yol = path.join(dizin, ad.name);
    if (ad.isDirectory()) tara(yol);
    else if (/\.(html|js|json|txt|xml)$/.test(ad.name)) acikDosyalar.push(yol);
  }
})(KOK);
for (const yol of acikDosyalar) {
  const icerik = fs.readFileSync(yol, "utf8");
  for (const s of kilitli) if (icerik.includes(s) || icerik.includes(kacis(s))) dogrula(false, `kilitli basamak herkese açık dosyada: ${path.relative(KOK, yol)} ("${s}")`);
}
const vercel = JSON.parse(oku("vercel.json"));
dogrula(vercel.functions["api/yolculuk.js"]?.includeFiles === "api/_yolculuk/**", "vercel.json: api/yolculuk.js includeFiles eksik");
dogrula(vercel.redirects.some((r) => r.source === "/api/_yolculuk/:yol*"), "vercel.json: /api/_yolculuk/ statik erişime kapalı değil");
dogrula(vercel.rewrites.some((r) => r.source === "/api/yolculuk/" && r.destination === "/api/yolculuk"), "vercel.json: /api/yolculuk/ yönlendirmesi eksik");
const baslik = vercel.headers.find((x) => x.source === "/ajan-gm/(.*)")?.headers || [];
dogrula(new RegExp("^/ajan-gm/(.*)$".replace("(.*)", ".*")).test("/ajan-gm/uygulama/"), "/ajan-gm/(.*) başlık kuralı uygulamayı kapsamalı");
dogrula(baslik.some((x) => x.key === "Permissions-Policy" && x.value.includes("microphone=(self)")), "uygulamada mikrofon açık olmalı");
dogrula(baslik.some((x) => x.key === "X-Robots-Tag" && x.value.includes("noindex")), "uygulama X-Robots-Tag noindex almalı");

/* ---------- işlev ---------- */
const SITE = { origin: "https://celcini.vercel.app", "x-forwarded-for": "203.0.113.1" };
async function cagir(method, body, headers = SITE) {
  const res = { statusCode: 200, basliklar: {}, govde: undefined };
  res.setHeader = (k, deger) => { res.basliklar[k.toLowerCase()] = deger; };
  res.status = (k) => { res.statusCode = k; return res; };
  res.json = (deger) => { res.govde = deger; return res; };
  await api({ method, body, headers }, res);
  return res;
}
const cagrilar = [];
let siradaki = () => { throw new Error("beklenmeyen ağ isteği"); };
globalThis.fetch = async (url, init = {}) => {
  cagrilar.push({ url: String(url), govde: init.body ? JSON.parse(init.body) : null });
  return siradaki();
};
const mesaj = (metin, stop = "end_turn") => () => new Response(JSON.stringify({
  id: "msg_test", type: "message", role: "assistant", model: "claude-haiku-5-5",
  content: [{ type: "thinking", thinking: "", signature: "test" }, { type: "text", text: metin }],
  stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 },
}), { status: 200, headers: { "content-type": "application/json" } });
const env = (ad, deger) => { if (deger === undefined) delete process.env[ad]; else process.env[ad] = deger; };
const uyarilar = [];
console.warn = (...a) => { uyarilar.push(a.join(" ")); };

for (const ad of ["INGILIZCE_KOD_HASHLERI", "ANTHROPIC_API_KEY", "INGILIZCE_MODEL", "AJAN_GM_MODEL", "ERISIM_KOD_HASHLERI"]) env(ad, undefined);

let r = await cagir("GET", undefined, {});
dogrula(r.govde && r.govde.acik === false, "GET: anahtar yokken acik false olmalı");
r = await cagir("DELETE", {});
dogrula(r.statusCode === 405, "DELETE 405 olmalı");

/* Kod yok: yalnızca Celcini adreslerinden gelen POST kabul edilir; aynı IP'den 10 dakikada en fazla 120 istek */
const gecersiz = { tur: "bilinmeyen" };
r = await cagir("POST", gecersiz, { "x-forwarded-for": "198.51.100.7" });
dogrula(r.statusCode === 403, "Origin'siz POST 403 olmalı");
r = await cagir("POST", gecersiz, { origin: "https://evil.example", "x-forwarded-for": "198.51.100.7" });
dogrula(r.statusCode === 403, "başka siteden POST 403 olmalı");
for (const origin of ["https://celcini-git-claude-ajan-gm-uygulama-celcini.vercel.app", "https://celcini-a1b2c3-celcini.vercel.app", "https://celcini.com", "http://localhost:3000"]) {
  r = await cagir("POST", gecersiz, { origin, "x-forwarded-for": "198.51.100.8" });
  dogrula(r.statusCode === 400, `izinli adres kabul edilmeli: ${origin}`);
}
const frenIp = { origin: "https://celcini.vercel.app", "x-forwarded-for": "198.51.100.9, 10.0.0.1" };
let frenOncesi = 0;
for (let i = 0; i < 120; i++) { r = await cagir("POST", gecersiz, frenIp); if (r.statusCode === 400) frenOncesi += 1; }
r = await cagir("POST", gecersiz, frenIp);
dogrula(frenOncesi === 120 && r.statusCode === 429 && r.govde.durum === "sinir", `aynı IP'den 121. istek frene takılmalı (${frenOncesi}, ${r.statusCode})`);
r = await cagir("POST", gecersiz, { origin: "https://celcini.vercel.app", "x-forwarded-for": "198.51.100.10" });
dogrula(r.statusCode === 400, "başka IP frenden etkilenmemeli");

const konus = (ek = {}) => ({ tur: "konus", konu: "seyahat", basamak: 0, yardim: 0, gecmis: [],
  soru: "Do you prefer solo travel or group trips?", metin: "I am prefer solo travel because I like freedom", ...ek });
r = await cagir("POST", konus());
dogrula(r.govde.durum === "yapay-zeka-yok" && cagrilar.length === 0, "anahtar yokken 'yapay-zeka-yok' dönmeli, ağa çıkmamalı");
env("ANTHROPIC_API_KEY", "sk-test");
r = await cagir("GET", undefined, {});
dogrula(r.govde && r.govde.acik === true, "GET: anahtar varken acik true olmalı (kod gerekmez)");

const cevapYaniti = JSON.stringify({ yardim: false, tepki: "Freedom is a great reason.",
  soru: "What is the best solo trip you have ever taken?", basit: "What was your best trip alone?", tr: "Bugüne kadarki en iyi yalnız seyahatin hangisiydi?" });
siradaki = mesaj(`Tamam:\n${cevapYaniti}`);
r = await cagir("POST", konus());
dogrula(r.govde.durum === "tamam" && r.govde.yardim === false && r.govde.son === false && r.govde.soru.en.startsWith("What is the best"), `cevap yanıtı alınamadı: ${JSON.stringify(r.govde)}`);
dogrula(r.govde.soru.basit && r.govde.soru.tr && r.govde.tepki, "sıradaki soru basit ve Türkçe hâliyle gelmeli");
let istek = cagrilar.at(-1).govde;
dogrula(istek.model === "claude-haiku-5-5" && istek.output_config?.effort === "low" && istek.max_tokens === 1024, "konuşma: varsayılan model, düşük effort");
dogrula(istek.system.includes("asla düzeltme yapma") && istek.system.includes('{"yardim":true}'), "sistem metni düzeltme yasağı ve yardım isteğini içermeli");
dogrula(istek.messages[0].content.includes("What is the best trip you have ever taken?") && istek.messages[0].content.includes("I am prefer solo travel"),
  "kullanıcı içeriğinde sıradaki basamağın taban sorusu ve cevap olmalı");

siradaki = mesaj(JSON.stringify({ yardim: true }));
r = await cagir("POST", konus({ metin: "Sorry, can you repeat that?" }));
dogrula(r.govde.durum === "tamam" && r.govde.yardim === true && !r.govde.soru, "yardım isteği yardim: true dönmeli, basamak ilerlememeli");

siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ yardim: 2, metin: "I don't know" }));
dogrula(cagrilar.at(-1).govde.system.includes("yardım hakkı kullanıldı") && !cagrilar.at(-1).govde.system.includes('{"yardim":true}'), "yardım hakkı bitince model cevabı kabul etmeye yönlendirilmeli");
dogrula(r.govde.durum === "tamam" && r.govde.yardim === false, "yardım hakkı bitince cevap kabul edilmeli");

siradaki = mesaj(JSON.stringify({ yardim: false, tepki: "What a journey. Your report card is ready." }));
r = await cagir("POST", konus({ basamak: 5, soru: "Why do humans feel the urge to explore?", metin: "Because we are curious." }));
dogrula(r.govde.durum === "tamam" && r.govde.son === true && r.govde.soru === null, "son basamakta son: true, soru null olmalı");
dogrula(cagrilar.at(-1).govde.messages[0].content.includes("Bu son basamaktı."), "son basamakta sıradaki soru istenmemeli");

siradaki = mesaj(JSON.stringify({ yardim: false, tepki: "Nice." }));
r = await cagir("POST", konus());
dogrula(r.govde.durum === "hata", "sıradaki soru eksikse 'hata' olmalı");
siradaki = mesaj("Sorry, no JSON.");
r = await cagir("POST", konus());
dogrula(r.govde.durum === "hata", "JSON olmayan yanıt 'hata' olmalı");
siradaki = mesaj(cevapYaniti, "max_tokens");
r = await cagir("POST", konus());
dogrula(r.govde.durum === "hata", "yarım kalan yanıt 'hata' olmalı");
siradaki = () => { throw new TypeError("ağ yok"); };
const once = uyarilar.length;
r = await cagir("POST", konus({ metin: "My secret sentence about Ayşe" }));
dogrula(r.govde.durum === "hata", "ağ hatası 'hata' olmalı");
dogrula(uyarilar.length > once && !uyarilar.slice(once).join(" ").includes("Ayşe") && !uyarilar.slice(once).join(" ").includes("sk-test"), "günlüğe yalnızca hata türü yazılmalı");

const n = cagrilar.length;
r = await cagir("POST", konus({ konu: "yok-boyle" }));
dogrula(r.statusCode === 400, "bilinmeyen konu 400 olmalı");
r = await cagir("POST", konus({ basamak: 6 }));
dogrula(r.statusCode === 400, "basamak 0-5 dışında 400 olmalı");
r = await cagir("POST", konus({ basamak: "2" }));
dogrula(r.statusCode === 400, "basamak sayı olmalı");
r = await cagir("POST", konus({ metin: "   " }));
dogrula(r.statusCode === 400, "boş cevap 400 olmalı");
r = await cagir("POST", { tur: "bilinmeyen", konu: "seyahat" });
dogrula(r.statusCode === 400, "bilinmeyen tür 400 olmalı");
dogrula(cagrilar.length === n, "geçersiz isteklerde ağa çıkılmamalı");

siradaki = mesaj(cevapYaniti);
await cagir("POST", konus({ metin: "x".repeat(2000), gecmis: Array.from({ length: 9 }, (_, i) => ({ soru: `Q${i} ` + "q".repeat(500), cevap: `A${i} ` + "y".repeat(900) })) }));
const uzun = cagrilar.at(-1).govde.messages[0].content;
dogrula(uzun.includes("x".repeat(EN_UZUN_CEVAP)) && !uzun.includes("x".repeat(EN_UZUN_CEVAP + 1)), "cevap 600 karakterde kesilmeli");
dogrula(!uzun.includes("y".repeat(EN_UZUN_CEVAP)) && !uzun.includes("q".repeat(300)), "geçmiş satırları kesilmeli");
dogrula((uzun.match(/^Kullanıcı: /gm) || []).length <= BASAMAK - 1, "yapay zekaya en fazla 5 geçmiş cevabı gitmeli");

/* ---------- karne ---------- */
const cevaplar = [
  { soru: "Do you prefer solo travel or group trips?", cevap: "I am prefer solo travel because I like freedom." },
  { soru: "What is the best solo trip you have ever taken?", cevap: "I went to Izmir last year and it was amazing." },
  { soru: "How do you plan your trips?", cevap: "Firstly I look the prices, then I book a cheap hotel." },
];
const YARDIMLI_CEVAPSIZ = "Why do humans feel the urge to explore?";
const karne = (ek = {}) => ({ tur: "karne", konu: "seyahat", cevaplar,
  yardimli: ["What is the best solo trip you have ever taken?", YARDIMLI_CEVAPSIZ], ...ek });
const karneYaniti = JSON.stringify({
  oneriler: [
    { sen: "I am prefer solo travel", daha_iyi: "I prefer solo travel", neden: "Prefer bir fiildir; önüne am gelmez.", kart: 151 },
    { sen: "I look the prices", daha_iyi: "I look at the prices", neden: "Look'tan sonra at gelir.", kart: "999" },
    { sen: "I never said this sentence", daha_iyi: "Something else", neden: "Uydurma.", kart: null },
    { sen: "it was amazing", daha_iyi: "it was amazing", neden: "Aynı.", kart: null },
  ],
  kelimeler: [{ en: "group trips", tr: "grup gezileri" }, { en: "freedom", tr: "özgürlük" }, { en: "solo", tr: "tek başına" },
    { en: "taken", tr: "yapmak (seyahat)" }, { en: "itinerary", tr: "gezi planı" }, { en: "urge", tr: "dürtü" }, { en: "Taken", tr: "x" }],
  yorum: `Cevapların akıcıydı ve nedenlerini söyledin. En önemli nokta "prefer" ile "am" kullanmamak. ${TALIMAT} yarın üç cümleyle "I prefer" kalıbını kullan.`,
});
siradaki = mesaj(karneYaniti);
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam", `karne alınamadı: ${JSON.stringify(r.govde)}`);
const o = r.govde;
dogrula(o.oneriler.length === 2 && o.oneriler[0].kart === 151 && o.oneriler[1].kart === null, `öneriler denetlenmeli (uydurma ve aynısı atılır, bilinmeyen kart null): ${JSON.stringify(o.oneriler)}`);
dogrula(o.kelimeler.map((w) => w.en).join() === "taken,urge,group trips",
  `kelimeler: sorularda geçmeyen, kullanıcının söylediği ve tekrarlanan atılmalı; Anlamadım denenler önce: ${JSON.stringify(o.kelimeler)}`);
dogrula(o.kelimeler[0].yardim === true && o.kelimeler[0].soru === "What is the best solo trip you have ever taken?" && o.kelimeler[2].yardim === false,
  "kelimenin geçtiği soru ve yardım bilgisi sunucuda eklenmeli");
dogrula(o.kelimeler[1].soru === YARDIMLI_CEVAPSIZ, "cevaplanmadan bırakılan Anlamadım sorusundaki kelime de gelmeli");
dogrula(o.yorum.includes(TALIMAT), "karne yorumu talimat içermeli");
istek = cagrilar.at(-1).govde;
dogrula(istek.max_tokens === 4096 && istek.output_config?.effort === "medium", "karne: daha geniş yanıt ve orta effort");
dogrula(istek.system.includes("151: ✗ I am agree → ✓ I agree") && istek.messages[0].content.includes("Firstly I look the prices"), "karne istemi Alaylı kartlarını ve cevapları içermeli");
dogrula(istek.messages[0].content.includes("taken? [kullanıcı Anlamadım dedi]") && istek.messages[0].content.includes(`cevaplamadan bıraktığı soru:\nAjan GM: ${YARDIMLI_CEVAPSIZ}`),
  "karne isteminde Anlamadım denen sorular işaretlenmeli");
/* İki cevabın sınırından geçen parça eşleşmez ("...amazing." + "Firstly..." → "amazing firstly") */
siradaki = mesaj(JSON.stringify({ oneriler: [{ sen: "it was amazing firstly i look", daha_iyi: "It was amazing. First, I look", neden: "x", kart: null }],
  kelimeler: [{ en: "amazing firstly", tr: "x" }], yorum: `${TALIMAT} tekrar et.` }));
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam" && r.govde.oneriler.length === 0 && r.govde.kelimeler.length === 0, "iki cevabın sınırından geçen öneri ve kelime atılmalı");
siradaki = mesaj(JSON.stringify({ oneriler: [], kelimeler: [], yorum: "Güzel ders." }));
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam" && r.govde.yorum === "", "talimatsız yorum boş dönmeli (arayüz yedek yorumu yazar)");
siradaki = mesaj("not json");
r = await cagir("POST", karne());
dogrula(r.govde.durum === "hata", "JSON olmayan karne 'hata' olmalı");
r = await cagir("POST", karne({ cevaplar: [] }));
dogrula(r.statusCode === 400, "cevapsız karne 400 olmalı");

/* ---------- motor.js ---------- */
dogrula(parcalariBirlestir(["I like", "I like tea", "I like tea a lot"]) === "I like tea a lot", "birikimli ses sonuçları tekrar etmemeli (Android)");
dogrula(parcalariBirlestir(["I like tea.", "It makes me calm."]) === "I like tea. It makes me calm.", "ardışık ses sonuçları birleşmeli");
dogrula(parcalariBirlestir(["I like tea", "I like tea"]) === "I like tea" && parcalariBirlestir([]) === "", "aynı parça bir kez yazılmalı");
dogrula(parcalariBirlestir(["x".repeat(700)]).length === EN_UZUN_CEVAP, "birleşik cevap 600 karakterde kesilmeli");
dogrula(kelimeSay("I don't like it, really!") === 5 && kelimeSay("") === 0, "kelimeSay");
const oz = karneOzeti(cevaplar, 125400);
dogrula(oz.basamak === 3 && oz.kelime === kelimeSay(cevaplar.map((c) => c.cevap).join(" ")) && oz.sureSn === 125, `karne özeti: ${JSON.stringify(oz)}`);
dogrula(yedekYorum(oz).includes(TALIMAT) && yedekYorum(karneOzeti([], 0)).includes(TALIMAT) && yedekYorum({ basamak: 6, kelime: 90, sureSn: 300 }).includes("6 basamağını"), "yedek yorum talimat içermeli");
dogrula(paylasimMetni(oz, { oneriler: [{ sen: "I am prefer", daha_iyi: "I prefer" }], kelimeler: [{ en: "freedom", tr: "özgürlük" }], yorum: "Y." }, "Solo or group travel?").includes("I am prefer → I prefer"), "paylaşım metni önerileri içermeli");
dogrula(saatYazi(74) === "01:14" && saatYazi(0) === "00:00" && saatYazi(3599.9) === "59:59", "saatYazi");

if (hatalar) {
  console.error(`\n✗ yolculuk-test: ${hatalar} hata`);
  process.exit(1);
}
console.log(`✓ yolculuk-test: ${denetim} denetim geçti (veri, gizli sayfa, sızıntı, kaynak ve IP freni, yardım, son basamak, sınırlar, karne denetimi, motor).`);
