/* Ajan GM · Soru Yolculuğu (gizli test uygulaması /ajan-gm/uygulama/) testi: veri ve sayfa (5 seviye × en az 20 konu × 6 soru;
   noindex, sitemap'te yok, her seviyenin ilk sorusundan sonraki basamaklar herkese açık dosyalara sızmıyor), api/yolculuk.js (kod
   yok: kaynak ve IP freni; seviye zorunlu; seviyeye göre soru dili ve merdiven; uyum: zorlandı/rahat; takip sorusu; ipucu; yardım isteği, son
   basamak; karne denetimi: seviyeye göre beklenti ve değerlendirme, uydurma öneri atılır; kelimeler sorulardan gelir (çekimiyle
   de), kullanıcının önceden söylediği kelime atılır, "Anlamadım" denen sorudakiler önce ve aday kelimeleri istemde, en fazla 12),
   assets/js/yolculuk/motor.js (seviye önerisi, kelime grupları, vurgu ve ağız adımları dahil), assets/js/yolculuk/karne-pdf.js
   (PDF tanımı) ve Ajan GM'in ağız katmanları (dosyalar, yer, konuşmaya bağlanış).
   Ağa çıkmaz: Claude API çağrısı sahte fetch ile taklit edilir; anahtar test değeridir.
   Çalıştırma: node scripts/yolculuk-test.mjs (npm run check içinde de çalışır; önce python3 scripts/derle.py) */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASAMAK, EN_UZUN_CEVAP, TALIMAT, SEVIYE_KODLARI, parcalariBirlestir, dinlemeMetni, cumleKur, canliMetin, kisalmasin, baglamKokleri, secenekSec, kelimeSay, karneOzeti, farkliKelime, baglaclar, seviyeOnerisi, sonrakiKonuSec, sesliMetin,
  yedekYorum, paylasimMetni, saatYazi, kelimeGruplari, vurguParcalari, kelimeAgzi, metinAgzi, konumdakiKelime } from "../assets/js/yolculuk/motor.js";
import { belgeTanimi, pdfMetin, vurguRengi, beyazKontrast } from "../assets/js/yolculuk/karne-pdf.js";
import { dinlemeAdresi, sonucIsle, sonucListesi } from "../assets/js/yolculuk/deepgram.js";
import vm from "node:vm";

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
const TURLER = "tercih,deneyim,aliskanlik,neden,fikir,genel";
dogrula(kaynak.konular.length >= 20 && veri.konular.length === kaynak.konular.length, `konu sayısı: ${veri.konular.length}`);
dogrula(veri.seviyeler.map((s) => s.kod).join() === SEVIYE_KODLARI.join() && kaynak.seviyeler.map((s) => s.kod).join() === SEVIYE_KODLARI.join(),
  "seviyeler A1, A2, B1, B2, C1 sırasıyla (veri ve motor.js aynı)");
dogrula(veri.seviyeler.every((s) => s.soru && s.beklenti && 0 < s.kisa && s.kisa < s.rahat), "her seviyede soru dili, beklenti ve 0 < kisa < rahat");
dogrula(veri.seviyeler.every((s, i) => i === 0 || (s.kisa > veri.seviyeler[i - 1].kisa && s.rahat > veri.seviyeler[i - 1].rahat)), "kelime eşikleri seviyeyle artmalı");
dogrula(veri.konular.every((k) => SEVIYE_KODLARI.every((kod) => (k.seviyeler[kod] || []).map((b) => b.tur).join() === TURLER)),
  "her konuda her seviye 6 basamak: tercih, deneyim, aliskanlik, neden, fikir, genel");
const tumSorular = kaynak.konular.flatMap((k) => SEVIYE_KODLARI.flatMap((kod) => k.seviyeler[kod].map((b) => b.en)));
dogrula(tumSorular.length === kaynak.konular.length * 5 * BASAMAK && tumSorular.every((s) => s.endsWith("?")), `soru sayısı: ${tumSorular.length}`);
for (const k of kaynak.konular) {
  const benzersiz = new Set(SEVIYE_KODLARI.flatMap((kod) => k.seviyeler[kod].map((b) => b.en)));
  dogrula(benzersiz.size === 5 * BASAMAK, `${k.id}: aynı soru iki seviyede olmamalı`);
}
const sinir = { A1: 8, A2: 12 };
for (const k of kaynak.konular) for (const [kod, n] of Object.entries(sinir)) {
  for (const b of k.seviyeler[kod]) dogrula(b.en.split(/\s+/).length <= n, `${k.id} ${kod}: soru en fazla ${n} kelime: ${b.en}`);
}
dogrula(veri.kartlar.length >= 100 && veri.kartlar.some((x) => x.no === 151 && x.b.includes("I am agree")), "kilitli veride Alaylı kart başlıkları olmalı");
dogrula(veri.kartlar.every((x) => !("t" in x)), "kart açıklama metinleri (t) bu dosyaya girmemeli");

const sayfa = oku("ajan-gm/uygulama/index.html");
dogrula(sayfa.includes('<meta name="robots" content="noindex">'), "/ajan-gm/uygulama/ noindex değil");
dogrula(!oku("sitemap.xml").includes("/ajan-gm/uygulama/"), "/ajan-gm/uygulama/ sitemap'te olmamalı");
dogrula(!oku("index.html").includes("/ajan-gm/uygulama/") && !oku("ajan-gm/index.html").includes("/ajan-gm/uygulama/"), "gizli uygulamaya bağlantı verilmemeli");
dogrula(!sayfa.includes('class="serit"') && !sayfa.includes("<footer"), "uygulama sayfasında üst şerit ve alt bilgi olmamalı");
dogrula(sayfa.includes("data-yk-basla") && sayfa.includes("Ücretsiz başla") && !sayfa.includes("Erişim kodu") && !sayfa.includes("data-yk-kod-form"), "girişte kod yok, \"Ücretsiz başla\" var");
dogrula((sayfa.match(/data-yk-konu="/g) || []).length === kaynak.konular.length, "sayfadaki konu sayısı veriyle aynı değil");
dogrula(sayfa.includes('data-yk-ekran="seviye"') && SEVIYE_KODLARI.every((kod) => sayfa.includes(`data-yk-seviye="${kod}"`)), "seviye ekranında 5 seviye olmalı");
dogrula(sayfa.includes("data-yk-seviye-degistir") && sayfa.includes("data-yk-secili-seviye"), "konu ekranında seçili seviye ve Değiştir olmalı");
for (const s of kaynak.seviyeler) {
  dogrula(sayfa.includes(`data-yk-seviye="${s.kod}" data-ad="${s.ad}" data-kisa="${s.kisa}" data-rahat="${s.rahat}"`), `${s.kod}: seviye düğmesinde ad ve eşikler olmalı`);
}
const ac = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const kacis = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
for (const k of kaynak.konular) {
  const m = sayfa.match(new RegExp(`data-yk-konu="${k.id}"[^>]*data-ilk="([^"]*)"`));
  let ilk = null;
  try { ilk = m && JSON.parse(ac(m[1])); } catch { ilk = null; }
  dogrula(ilk && SEVIYE_KODLARI.every((kod) => {
    const b = k.seviyeler[kod][0];
    return ilk[kod] && ilk[kod].en === b.en && ilk[kod].basit === b.basit && ilk[kod].tr === b.tr && ilk[kod].ipucu === b.ipucu;
  }) && Object.keys(ilk).length === 5, `${k.id}: her seviyenin ilk sorusu (en, basit, tr, ipucu) data-ilk'te olmalı`);
}
/* Her seviyenin ilk sorusundan sonraki basamaklar yalnızca api/_yolculuk'ta: herkese açık HTML, JS ve JSON'larda olmamalı */
const kilitli = kaynak.konular.flatMap((k) => SEVIYE_KODLARI.flatMap((kod) => k.seviyeler[kod].slice(1).map((b) => b.en)));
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
const uygulamaCsp = baslik.find((x) => x.key === "Content-Security-Policy")?.value || "";
const genelCsp = vercel.headers.find((x) => x.source === "/((?!ajan-gm/).*)")?.headers.find((x) => x.key === "Content-Security-Policy")?.value || "";
dogrula(uygulamaCsp.includes("connect-src 'self' wss://api.deepgram.com;") && genelCsp.includes("connect-src 'self';") && !genelCsp.includes("deepgram"),
  "CSP: Deepgram bağlantısı yalnızca /ajan-gm/ altında açık (connect-src wss://api.deepgram.com)");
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
  cagrilar.push({ url: String(url), govde: init.body ? JSON.parse(init.body) : null, basliklar: init.headers || {} });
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

for (const ad of ["INGILIZCE_KOD_HASHLERI", "ANTHROPIC_API_KEY", "INGILIZCE_MODEL", "AJAN_GM_MODEL", "ERISIM_KOD_HASHLERI", "DEEPGRAM_API_KEY"]) env(ad, undefined);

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

const konus = (ek = {}) => ({ tur: "konus", konu: "seyahat", seviye: "B1", basamak: 0, yardim: 0, gecmis: [],
  soru: "Do you prefer solo travel or group trips?", metin: "I am prefer solo travel because I like freedom", ...ek });
r = await cagir("POST", konus());
dogrula(r.govde.durum === "yapay-zeka-yok" && cagrilar.length === 0, "anahtar yokken 'yapay-zeka-yok' dönmeli, ağa çıkmamalı");
env("ANTHROPIC_API_KEY", "sk-test");
r = await cagir("GET", undefined, {});
dogrula(r.govde && r.govde.acik === true, "GET: anahtar varken acik true olmalı (kod gerekmez)");

/* Ses tanıma: Deepgram geçici anahtarı. Anahtar yoksa ağa çıkılmaz; varsa yalnızca geçici anahtar döner, asıl anahtar yanıta
   ve günlüğe girmez; kaynak freni burada da geçerli */
dogrula(r.govde.ses === false, "GET: Deepgram anahtarı yokken ses false olmalı");
const sesOncesi = cagrilar.length;
r = await cagir("POST", { tur: "ses" });
dogrula(r.statusCode === 200 && r.govde.durum === "ses-yok" && cagrilar.length === sesOncesi, "Deepgram anahtarı yokken 'ses-yok' dönmeli, ağa çıkmamalı");
env("DEEPGRAM_API_KEY", "dg-test-asil-anahtar");
r = await cagir("GET", undefined, {});
dogrula(r.govde.ses === true && r.govde.acik === true && !JSON.stringify(r.govde).includes("dg-test-asil"), "GET: Deepgram anahtarı varken ses true olmalı (anahtarın kendisi dönmez)");
r = await cagir("POST", { tur: "ses" }, { "x-forwarded-for": "198.51.100.11" });
dogrula(r.statusCode === 403 && cagrilar.length === sesOncesi, "ses anahtarı: Origin'siz istek 403 olmalı, ağa çıkmamalı");
siradaki = () => new Response(JSON.stringify({ access_token: "dg-gecici-jwt", expires_in: 30 }), { status: 200, headers: { "content-type": "application/json" } });
r = await cagir("POST", { tur: "ses" });
const sesIstegi = cagrilar.at(-1);
dogrula(r.govde.durum === "tamam" && r.govde.anahtar === "dg-gecici-jwt" && r.govde.sure === 30 && !JSON.stringify(r.govde).includes("dg-test-asil"),
  `ses anahtarı: yalnızca geçici anahtar dönmeli: ${JSON.stringify(r.govde)}`);
dogrula(sesIstegi.url === "https://api.deepgram.com/v1/auth/grant" && sesIstegi.govde && sesIstegi.govde.ttl_seconds === 30
  && new Headers(sesIstegi.basliklar).get("authorization") === "Token dg-test-asil-anahtar",
  "ses anahtarı: Deepgram /v1/auth/grant'tan asıl anahtarla, 30 sn ömürlü istenmeli");
const sesUyarisi = uyarilar.length;
siradaki = () => new Response(JSON.stringify({ err_code: "FORBIDDEN" }), { status: 403 });
r = await cagir("POST", { tur: "ses" });
dogrula(r.govde.durum === "hata" && r.govde.neden === "Deepgram 403 FORBIDDEN" && uyarilar.length === sesUyarisi + 1 && uyarilar.at(-1).includes("Deepgram 403 FORBIDDEN"),
  `ses anahtarı: Deepgram reddederse 'hata' ve nedeni (durum ve hata kodu) yanıta ve günlüğe yazılmalı: ${JSON.stringify(r.govde)} ${uyarilar.at(-1)}`);
siradaki = () => { throw new TypeError("fetch failed"); };
const sesAgHatasi = await cagir("POST", { tur: "ses" });
siradaki = () => new Response("{}", { status: 200 });
r = await cagir("POST", { tur: "ses" });
dogrula(sesAgHatasi.govde.durum === "hata" && sesAgHatasi.govde.neden === "TypeError" && r.govde.durum === "hata" && r.govde.neden === "Deepgram yanıtında anahtar yok"
  && !uyarilar.join(" ").includes("dg-test-asil") && !JSON.stringify([sesAgHatasi.govde, r.govde]).includes("dg-test-asil"),
  "ses anahtarı: ağ hatasında ve geçici anahtarsız yanıtta 'hata'; asıl anahtar hiçbir günlükte yok");
env("DEEPGRAM_API_KEY", undefined);

const cevapYaniti = JSON.stringify({ yardim: false, tepki: "Freedom is a great reason.",
  soru: "What is the best solo trip you have ever taken?", basit: "What was your best trip alone?", tr: "Bugüne kadarki en iyi yalnız seyahatin hangisiydi?",
  ipucu: "My best trip was ..." });
siradaki = mesaj(`Tamam:\n${cevapYaniti}`);
r = await cagir("POST", konus());
dogrula(r.govde.durum === "tamam" && r.govde.yardim === false && r.govde.son === false && r.govde.soru.en.startsWith("What is the best"), `cevap yanıtı alınamadı: ${JSON.stringify(r.govde)}`);
dogrula(r.govde.soru.basit && r.govde.soru.tr && r.govde.tepki, "sıradaki soru basit ve Türkçe hâliyle gelmeli");
dogrula(r.govde.soru.ipucu === "My best trip was ...", "sıradaki soru cevap kalıbıyla (ipucu) gelmeli");
let istek = cagrilar.at(-1).govde;
dogrula(istek.model === "claude-haiku-5-5" && istek.output_config?.effort === "low" && istek.max_tokens === 2048, "konuşma: varsayılan model, düşük effort");
dogrula(/c\.durum === "hata"[^]*?bir kez daha deniyorum[^]*?c = await istek\(govdesi\)/.test(fs.readFileSync(new URL("../assets/js/yolculuk/yolculuk.js", import.meta.url), "utf8")),
  "geçici hatada cevap bir kez kendiliğinden yeniden gönderilmeli");
dogrula(istek.system.includes("asla düzeltme yapma") && istek.system.includes('{"yardim":true}'), "sistem metni düzeltme yasağı ve yardım isteğini içermeli");
dogrula(istek.system.includes("seviye: B1 (Intermediate)") && istek.system.includes(veri.seviyeler[2].soru), "sistem metni seçilen seviyeyi ve soru dilini içermeli");
dogrula(istek.messages[0].content.includes("Who was with you on the best trip you have ever taken?") && istek.messages[0].content.includes("I am prefer solo travel"),
  "kullanıcı içeriğinde sıradaki basamağın taban sorusu ve cevap olmalı");
dogrula(istek.messages[0].content.includes("taban sorunun zorluğunda"), "9 kelimelik B1 cevabında uyum normal olmalı");

/* ipucu isteğe bağlı: gelmezse soru yine kabul edilir */
siradaki = mesaj(JSON.stringify({ ...JSON.parse(cevapYaniti), ipucu: undefined }));
r = await cagir("POST", konus());
dogrula(r.govde.durum === "tamam" && r.govde.soru.ipucu === "", "ipucu gelmezse boş dönmeli, soru kabul edilmeli");

/* Seviyeye göre merdiven ve soru dili */
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ seviye: "A1", soru: "Do you travel with friends or family?", metin: "Friends." }));
istek = cagrilar.at(-1).govde;
dogrula(istek.system.includes("seviye: A1 (Beginner)") && istek.system.includes("en fazla 8 kelime"), "A1: sistem metni A1 soru dilini içermeli");
dogrula(istek.messages[0].content.includes("Did you go on a trip last year?") && !istek.messages[0].content.includes("the best trip you have ever taken?"),
  "A1: merdiven A1'in soruları olmalı");
dogrula(istek.messages[0].content.includes("Kullanıcı bu soruda zorlandı"), "tek kelimelik A1 cevabı zorlandı sayılmalı (kisa 2)");
/* Uyum: Anlamadım dendiyse zorlandı; uzun cevap rahat */
siradaki = mesaj(cevapYaniti);
await cagir("POST", konus({ yardim: 1 }));
dogrula(cagrilar.at(-1).govde.messages[0].content.includes("Kullanıcı bu soruda zorlandı"), "Anlamadım denen soruda uyum zorlandı olmalı");
siradaki = mesaj(cevapYaniti);
await cagir("POST", konus({ metin: "I prefer traveling alone because I can wake up when I want, visit the places I like and meet new people on the road without waiting for anyone." }));
dogrula(cagrilar.at(-1).govde.messages[0].content.includes("Kullanıcı rahat") && cagrilar.at(-1).govde.messages[0].content.includes("seviyesinin üstüne çıkma"),
  "B1'de 22+ kelimelik cevap rahat sayılmalı, seviye aşılmamalı");
dogrula(api.uyum({ kisa: 5, rahat: 22 }, 0, 4) === "zorlandi" && api.uyum({ kisa: 5, rahat: 22 }, 0, 5) === "normal" && api.uyum({ kisa: 5, rahat: 22 }, 0, 22) === "rahat"
  && api.uyum({ kisa: 5, rahat: 22 }, 2, 40) === "zorlandi", "uyum eşikleri: kisa altı zorlandı, rahat ve üstü rahat, yardım her zaman zorlandı");
/* Takip: A2 ve üstünde kısa cevaba aynı soruda bir kez takip sorusu (oturumda en fazla 2); A1'de yok; istemci takip sayısını
   göndermezse (eski arayüz) sorulmaz; takip cevabına bir daha takip yok; son basamakta da sorulur, cevabından sonra yolculuk biter */
dogrula(veri.seviyeler[0].takip === 0 && veri.seviyeler.slice(1).every((s, i) => s.kisa < s.takip && s.takip < s.rahat && s.takip > veri.seviyeler[i].takip),
  "takip eşiği: A1'de 0, diğerlerinde kisa ile rahat arasında ve seviyeyle artan");
const B1veri = veri.seviyeler[2];
dogrula(api.takipGerekir(B1veri, 0, 7, 0) && !api.takipGerekir(B1veri, 0, 9, 0) && !api.takipGerekir(B1veri, 1, 3, 0) && !api.takipGerekir(B1veri, 0, 3, 2)
  && !api.takipGerekir(veri.seviyeler[0], 0, 1, 0), "takip: B1'de 9 kelimenin altı; Anlamadım denince, hak bitince ve A1'de yok");
const KISA = "I like solo travel a lot";
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ metin: KISA, takip: 0 }));
istek = cagrilar.at(-1).govde;
dogrula(r.govde.durum === "tamam" && r.govde.takip === true && r.govde.son === false && r.govde.soru && r.govde.soru.en
  && istek.system.includes("soru: takip sorusu") && istek.messages[0].content.includes("takip sorusu soracaksın") && !istek.messages[0].content.includes("Sıradaki basamak"),
  `kısa B1 cevabına takip sorusu: ${JSON.stringify(r.govde)}`);
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ metin: KISA, takip: 1, takipte: true }));
dogrula(r.govde.durum === "tamam" && !("takip" in r.govde) && !cagrilar.at(-1).govde.system.includes("soru: takip sorusu")
  && cagrilar.at(-1).govde.messages[0].content.includes("Sıradaki basamak"), "takip cevabına bir daha takip sorulmamalı, merdiven sürmeli");
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ metin: KISA }));
dogrula(!("takip" in r.govde) && !cagrilar.at(-1).govde.system.includes("soru: takip sorusu"), "istemci takip sayısını göndermezse takip sorulmamalı");
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ metin: KISA, takip: 2 }));
dogrula(!("takip" in r.govde), "oturumda 2 takip sorulduysa bir daha sorulmamalı");
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ seviye: "A1", soru: "Do you travel with friends or family?", metin: "Friends.", takip: 0 }));
dogrula(!("takip" in r.govde), "A1'de takip sorulmamalı");
siradaki = mesaj(cevapYaniti);
r = await cagir("POST", konus({ basamak: BASAMAK - 1, metin: KISA, takip: 1 }));
dogrula(r.govde.takip === true && r.govde.son === false && r.govde.soru, "son basamakta kısa cevaba da takip sorulmalı (yolculuk bitmez)");
siradaki = mesaj(JSON.stringify({ yardim: false, tepki: "Thank you, your report is ready." }));
r = await cagir("POST", konus({ basamak: BASAMAK - 1, metin: KISA, takip: 2, takipte: true }));
dogrula(r.govde.son === true && !("takip" in r.govde) && r.govde.soru === null, "son basamağın takip cevabından sonra yolculuk bitmeli");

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
r = await cagir("POST", konus({ seviye: undefined }));
dogrula(r.statusCode === 400, "seviyesiz istek 400 olmalı");
r = await cagir("POST", konus({ seviye: "C2" }));
dogrula(r.statusCode === 400, "bilinmeyen seviye 400 olmalı");
dogrula(cagrilar.length === n, "geçersiz isteklerde ağa çıkılmamalı");

siradaki = mesaj(cevapYaniti);
await cagir("POST", konus({ metin: "x".repeat(2000), gecmis: Array.from({ length: 9 }, (_, i) => ({ soru: `Q${i} ` + "q".repeat(500), cevap: `A${i} ` + "y".repeat(900) })) }));
const uzun = cagrilar.at(-1).govde.messages[0].content;
dogrula(uzun.includes("x".repeat(EN_UZUN_CEVAP)) && !uzun.includes("x".repeat(EN_UZUN_CEVAP + 1)), "cevap 600 karakterde kesilmeli");
dogrula(!uzun.includes("y".repeat(EN_UZUN_CEVAP)) && !uzun.includes("q".repeat(300)), "geçmiş satırları kesilmeli");
dogrula((uzun.match(/^Kullanıcı: /gm) || []).length === BASAMAK - 1 + 2, "yapay zekaya en fazla 7 geçmiş cevabı gitmeli (5 basamak + 2 takip)");

/* ---------- karne ---------- */
const cevaplar = [
  { soru: "Do you prefer solo travel or group trips?", cevap: "I am prefer solo travel because I like freedom." },
  { soru: "What is the best solo trip you have ever taken?", cevap: "I went to Izmir last year and it was amazing." },
  { soru: "How do you plan your trips?", cevap: "Firstly I look the prices, then I book a cheap hotel." },
];
const YARDIMLI_CEVAPSIZ = "Why do humans feel the urge to explore?";
const karne = (ek = {}) => ({ tur: "karne", konu: "seyahat", seviye: "B1", cevaplar,
  yardimli: ["What is the best solo trip you have ever taken?", YARDIMLI_CEVAPSIZ], ...ek });
const karneYaniti = JSON.stringify({
  degerlendirme: {
    dilbilgisi: { durum: "gelisiyor", not: "Prefer ile am kullanmışsın; geçmiş zaman doğru." },
    cumle: { durum: "seviye", not: "Cümlelerini because ile bağladın." },
    kelime: { durum: "C1 düzeyi", not: "Geçersiz durum." },
  },
  oneriler: [
    { sen: "I am prefer solo travel", daha_iyi: "I prefer solo travel", neden: "Prefer bir fiildir; önüne am gelmez.", kart: 151,
      ornekler: ["I prefer tea to coffee.", "I prefer solo travel", "Ben yalnız gezmeyi severim.", "She prefers trains to planes.", "They prefer the sea."],
      alistirma: { soru: "Şunu İngilizce söyle: \"Denizi dağa tercih ederim.\"", cevap: "I prefer the sea to the mountains." } },
    { sen: "I look the prices", daha_iyi: "I look at the prices", neden: "Look'tan sonra at gelir.", kart: "999",
      ornekler: "bozuk", alistirma: { soru: "Şunu İngilizce söyle: \"Fiyatlara bakarım.\"", cevap: "Fiyatlara bakarım" } },
    { sen: "I never said this sentence", daha_iyi: "Something else", neden: "Uydurma.", kart: null },
    { sen: "it was amazing", daha_iyi: "it was amazing", neden: "Aynı.", kart: null },
  ],
  kelimeler: [{ en: "group trips", tr: "grup gezileri", ornek: "I don't like group trips." }, { en: "freedom", tr: "özgürlük" }, { en: "solo", tr: "tek başına" },
    { en: "taken", tr: "yapmak (seyahat)", ornek: "Have you taken a train?" }, { en: "itinerary", tr: "gezi planı" },
    { en: "urge", tr: "dürtü", ornek: "Ben bunu hissettim." }, { en: "Taken", tr: "x" }],
  sonraki: { kalip: "I have been to ... and ...", neden: "Deneyimlerini present perfect ile anlat.", konu: "kahve-cay" },
  yorum: `Cevapların akıcıydı ve nedenlerini söyledin. En önemli nokta "prefer" ile "am" kullanmamak. ${TALIMAT} yarın üç cümleyle "I prefer" kalıbını kullan.`,
});
siradaki = mesaj(karneYaniti);
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam", `karne alınamadı: ${JSON.stringify(r.govde)}`);
const o = r.govde;
dogrula(!("kelimeler" in o), "karne yanıtı kelime içermemeli (kelimeler ayrı istekle gelir)");
const karneIstegi = cagrilar.at(-1).govde;
siradaki = mesaj(karneYaniti);
r = await cagir("POST", karne({ tur: "kelimeler" }));
dogrula(r.govde.durum === "tamam" && Array.isArray(r.govde.kelimeler) && !("oneriler" in r.govde), `kelimeler alınamadı: ${JSON.stringify(r.govde)}`);
o.kelimeler = r.govde.kelimeler;
const kelimeIstegi = cagrilar.at(-1).govde;
dogrula(o.oneriler.length === 2 && o.oneriler[0].kart === 151 && o.oneriler[1].kart === null, `öneriler denetlenmeli (uydurma ve aynısı atılır, bilinmeyen kart null): ${JSON.stringify(o.oneriler)}`);
dogrula(o.oneriler[0].kartNot.includes("I am agree") && o.oneriler[1].kartNot === "", "önerideki Alaylı kartının notu sunucuda eklenmeli (numara tek başına bir şey anlatmaz)");
dogrula(o.kelimeler.map((w) => w.en).join() === "taken,urge,group trips",
  `kelimeler: sorularda geçmeyen, kullanıcının söylediği ve tekrarlanan atılmalı; Anlamadım denenler önce: ${JSON.stringify(o.kelimeler)}`);
dogrula(o.kelimeler[0].yardim === true && o.kelimeler[0].soru === "What is the best solo trip you have ever taken?" && o.kelimeler[2].yardim === false,
  "kelimenin geçtiği soru ve yardım bilgisi sunucuda eklenmeli");
dogrula(o.kelimeler[1].soru === YARDIMLI_CEVAPSIZ, "cevaplanmadan bırakılan Anlamadım sorusundaki kelime de gelmeli");
dogrula(o.yorum.includes(TALIMAT), "karne yorumu talimat içermeli");
dogrula(Object.keys(o.degerlendirme).join() === "dilbilgisi,cumle" && o.degerlendirme.dilbilgisi.durum === "gelisiyor" && o.degerlendirme.cumle.not.includes("because"),
  `değerlendirme: bilinmeyen durum atılmalı, geçerliler kalmalı: ${JSON.stringify(o.degerlendirme)}`);
/* Mini ders: örnekler en fazla 2, İngilizce, daha_iyi'nin tekrarı değil; alıştırmanın cevabı İngilizce değilse alıştırma atılır */
dogrula(o.oneriler[0].ornekler.join("|") === "I prefer tea to coffee.|She prefers trains to planes.",
  `örnekler: daha_iyi'nin tekrarı ve Türkçe cümle atılmalı, geçerli ilk ikisi kalmalı: ${JSON.stringify(o.oneriler[0].ornekler)}`);
dogrula(o.oneriler[0].alistirma && o.oneriler[0].alistirma.cevap === "I prefer the sea to the mountains." && o.oneriler[0].alistirma.soru.startsWith("Şunu İngilizce söyle"),
  "geçerli alıştırma (Türkçe görev, İngilizce cevap) kalmalı");
dogrula(Array.isArray(o.oneriler[1].ornekler) && o.oneriler[1].ornekler.length === 0 && o.oneriler[1].alistirma === null,
  "bozuk örnekler boş dizi, Türkçe cevaplı alıştırma null olmalı (öneri yine kalır)");
const ornekOf = (en) => (o.kelimeler.find((w) => w.en === en) || {}).ornek;
dogrula(ornekOf("taken") === "Have you taken a train?" && ornekOf("group trips") === "I don't like group trips." && ornekOf("urge") === "",
  `kelime örneği kelimeyi içermeli ve İngilizce olmalı: ${JSON.stringify(o.kelimeler)}`);
dogrula(o.sonraki && o.sonraki.konu === "kahve-cay" && o.sonraki.kalip === "I have been to ... and ..." && o.sonraki.neden.includes("present perfect"),
  `sonraki adım gelmeli: ${JSON.stringify(o.sonraki)}`);
istek = karneIstegi;
dogrula(istek.max_tokens === 8192 && istek.output_config?.effort === "medium", "karne: mini dersler ve düşünme için geniş yanıt, orta effort");
dogrula(istek.system.includes("ornekler:") && istek.system.includes("alistirma:") && istek.system.includes("sonraki:") && !istek.system.includes("- kelimeler:")
  && !istek.system.includes('"kelimeler"'), "karne istemi mini ders ve sonraki adım kurallarını içermeli, kelime istememeli");
/* Alıştırma: model yalnızca Türkçe cümleyi verir (tr); yönergeyi ve tırnakları sunucu kurar. Eski biçim ve kapanmayan tırnak
   da düzelir (Gemini'nin PDF'te gördüğü: 'Orada daha çok iş var.) */
dogrula(istek.system.includes('"alistirma":{"tr":"...","cevap":"..."}') && istek.system.includes("yönerge ve tırnak yazma"),
  "karne istemi alıştırmada yalnızca Türkçe cümleyi (tr) istemeli");
dogrula(o.oneriler[0].alistirma.soru === "Şunu İngilizce söyle: “Denizi dağa tercih ederim.”", `eski biçimdeki alıştırma sunucunun kalıbına çevrilmeli: ${o.oneriler[0].alistirma.soru}`);
siradaki = mesaj(JSON.stringify({ degerlendirme: {}, yorum: `Güzel. ${TALIMAT} yarın üç cümle kur.`, sonraki: null, oneriler: [
  { sen: "I am prefer solo travel", daha_iyi: "I prefer solo travel", neden: "Prefer fiildir.", kart: null, ornekler: [],
    alistirma: { tr: "Denizi dağa tercih ederim.", cevap: "I prefer the sea to the mountains." } },
  { sen: "I look the prices", daha_iyi: "I look at the prices", neden: "Look'tan sonra at gelir.", kart: null, ornekler: [],
    alistirma: { soru: "İngilizceye çevir: 'Fiyatlara bakarım.", cevap: "I look at the prices." } },
  { sen: "I never said this sentence", daha_iyi: "x", neden: "x", kart: null, ornekler: [], alistirma: { tr: "y", cevap: "z" } }] }));
r = await cagir("POST", karne());
const tirnakli = (r.govde.oneriler || []).map((x) => x.alistirma && x.alistirma.soru);
dogrula(tirnakli.join("|") === "Şunu İngilizce söyle: “Denizi dağa tercih ederim.”|Şunu İngilizce söyle: “Fiyatlara bakarım.”",
  `alıştırma: yeni biçimde kalıbı sunucu kurmalı, kapanmayan tırnak düzelmeli: ${JSON.stringify(tirnakli)}`);
/* İçteki tırnak: cümle tırnaklı bir kelimeyle bitse ya da model içteki tırnağı kapatmasa da tırnaklar dengeli kalır */
siradaki = mesaj(JSON.stringify({ degerlendirme: {}, yorum: `Güzel. ${TALIMAT} yarın üç cümle kur.`, sonraki: null, oneriler: [
  { sen: "I am prefer solo travel", daha_iyi: "I prefer solo travel", neden: "Prefer fiildir.", kart: null, ornekler: [],
    alistirma: { tr: "En sevdiğim kelime “huzur”", cevap: "My favourite word is peace." } },
  { sen: "I look the prices", daha_iyi: "I look at the prices", neden: "Look'tan sonra at gelir.", kart: null, ornekler: [],
    alistirma: { tr: "Kitabın adı \"Sefiller.", cevap: "The book is called Les Misérables." } }] }));
r = await cagir("POST", karne());
const ictekiTirnak = (r.govde.oneriler || []).map((x) => x.alistirma && x.alistirma.soru);
dogrula(ictekiTirnak.join("|") === "Şunu İngilizce söyle: “En sevdiğim kelime “huzur””|Şunu İngilizce söyle: “Kitabın adı \"Sefiller.\"”",
  `alıştırma: cümlenin içindeki tırnak dengeli kalmalı: ${JSON.stringify(ictekiTirnak)}`);
siradaki = mesaj(karneYaniti);
await cagir("POST", karne({ cevaplar: Array.from({ length: 10 }, (_, i) => ({ soru: `Question number ${i}?`, cevap: `Answer number ${i} here.` })) }));
const sekiz = cagrilar.at(-1).govde.messages[0].content;
dogrula(sekiz.includes("Answer number 7 here.") && !sekiz.includes("Answer number 8 here."), "karneye en fazla 8 cevap gitmeli (6 basamak + 2 takip)");
dogrula(kelimeIstegi.max_tokens === 3072 && kelimeIstegi.output_config?.effort === "low" && kelimeIstegi.system.includes("- kelimeler:")
  && kelimeIstegi.system.includes("ornek:") && kelimeIstegi.system.includes('{"kelimeler":[') && kelimeIstegi.system.includes("seviyesi: B1 (Intermediate)".replace("seviyesi", "Seviyesi")),
  "kelime istemi: düşük effort, kelime kuralları, örnek cümle, seviye ve yalnızca kelime JSON'u");
const apiJs = oku("api/yolculuk.js");
dogrula(apiJs.includes("zamanAsimi: 55000") && apiJs.includes("zamanAsimi: 40000") && JSON.parse(oku("vercel.json")).functions["api/yolculuk.js"].maxDuration === 60,
  "zaman aşımları (karne 55 sn, kelimeler 40 sn) işlevin 60 sn sınırının altında");
dogrula(istek.system.includes("kahve-cay: Coffee or tea?") && !istek.system.includes("seyahat: Solo or group travel?"),
  "karne isteminde konu listesi olmalı, şimdiki konu (seyahat) olmamalı");
dogrula(istek.system.includes("seviye: B1 (Intermediate)") && istek.system.includes(veri.seviyeler[2].beklenti) && istek.system.includes("daha üst bir seviyenin ölçüsüyle yargılama"),
  "karne istemi seviyeyi, seviyenin beklentisini ve seviyeye göre değerlendirme kuralını içermeli");
dogrula(istek.messages[0].content.includes("Seviye: B1 (Orta)"), "karne içeriğinde seviye olmalı");
dogrula(istek.system.includes("151: ✗ I am agree → ✓ I agree") && istek.messages[0].content.includes("Firstly I look the prices"), "karne istemi Alaylı kartlarını ve cevapları içermeli");
dogrula(istek.messages[0].content.includes("taken? [kullanıcı Anlamadım dedi]") && istek.messages[0].content.includes(`cevaplamadan bıraktığı soru:\nAjan GM: ${YARDIMLI_CEVAPSIZ}`),
  "karne isteminde Anlamadım denen sorular işaretlenmeli");
dogrula(!istek.messages[0].content.includes("aday kelimeler"), "karne içeriğinde aday kelimeler olmamalı (kelime isteğinde)");
dogrula(kelimeIstegi.messages[0].content.includes(`- What is the best solo trip you have ever taken? → best, solo, trip, ever, taken`)
  && kelimeIstegi.messages[0].content.includes(`- ${YARDIMLI_CEVAPSIZ} → humans, feel, urge, explore`)
  && kelimeIstegi.messages[0].content.includes("taken? [kullanıcı Anlamadım dedi]") && kelimeIstegi.messages[0].content.includes("Firstly I look the prices"),
  `kelime isteminde konuşma ve Anlamadım denen soruların aday kelimeleri olmalı: ${kelimeIstegi.messages[0].content.slice(-260)}`);
dogrula(kelimeIstegi.system.includes("en fazla 12") && kelimeIstegi.system.includes("aday kelimelerin hepsini yaz") && kelimeIstegi.system.includes("en az 6"),
  "kelime istemi: en fazla 12 kelime, Anlamadım sorularının aday kelimelerinin hepsi, yeterince varsa en az 6");

/* Kelimeler: "Anlamadım" denen sorunun kelimesi, kullanıcı yardımı gördükten sonra o sorunun cevabında kullandıysa kalır, daha
   önceki bir cevapta kullandıysa atılır; diğer sorularda kullandığı kelime atılır. Çekimle eşleşir (trip/trips,
   commuting/commute), örnek cümlede de; sorudaki yazılış bicim olarak döner. En fazla 12, Anlamadım denenler önce. */
const cevaplar2 = [
  { soru: "Do you prefer solo travel or group trips?", cevap: "I prefer solo travel." },
  { soru: "How do you commute to the airport?", cevap: "I usually take the metro to the airport." },
  { soru: "What do you usually pack for a long journey?", cevap: "I pack light for a long journey." },
];
siradaki = mesaj(JSON.stringify({ oneriler: [], yorum: "", kelimeler: [
  { en: "trip", tr: "gezi", ornek: "We went to Rome last year." },
  { en: "journey", tr: "yolculuk", ornek: "The journey took ten hours." },
  { en: "pack", tr: "bavul hazırlamak", ornek: "She packs her bag the night before." },
  { en: "usually", tr: "genellikle" },
  { en: "solo", tr: "tek başına" },
  { en: "commuting", tr: "işe gidip gelmek", ornek: "He commutes by ferry." },
  { en: "airport", tr: "havalimanı" },
  { en: "trips", tr: "geziler" },
] }));
r = await cagir("POST", karne({ tur: "kelimeler", cevaplar: cevaplar2, yardimli: ["What do you usually pack for a long journey?"] }));
const k2 = r.govde.kelimeler || [];
const k2Of = (en) => k2.find((w) => w.en === en) || {};
dogrula(k2.map((w) => w.en).join() === "journey,pack,trip,commuting",
  `kelimeler: Anlamadım sorusunda yardımdan sonra kullanılan kalır, önceden kullanılan (usually) ve diğer sorularda kullanılan (solo, airport) atılır, aynı biçim (trips) bir kez: ${JSON.stringify(k2)}`);
dogrula(k2Of("journey").yardim === true && k2Of("pack").yardim === true && k2Of("trip").yardim === false, "Anlamadım denen sorunun kelimeleri yardim: true ve önce");
dogrula(k2Of("trip").bicim === "trips" && k2Of("commuting").bicim === "commute" && k2Of("journey").bicim === "journey",
  `bicim sorudaki yazılış olmalı (çekimle eşleşme iki yönlü): ${JSON.stringify(k2)}`);
dogrula(k2Of("pack").ornek === "She packs her bag the night before." && k2Of("commuting").ornek === "He commutes by ferry." && k2Of("trip").ornek === "",
  `örnek cümle kelimenin çekimini içerebilir (packs, commuting/commutes); kelimeyi içermeyen örnek atılır: ${JSON.stringify(k2)}`);
siradaki = mesaj(JSON.stringify({ oneriler: [], yorum: "", kelimeler:
  "humans feel urge explore remote islands ancient ruins frozen deserts dense jungles distant planets wild".split(" ").map((en) => ({ en, tr: "x" })) }));
r = await cagir("POST", karne({ tur: "kelimeler", yardimli: ["Why do humans feel the urge to explore remote islands, ancient ruins, frozen deserts, dense jungles, distant planets and wild seas?"] }));
dogrula(r.govde.kelimeler.length === 12 && r.govde.kelimeler.every((w) => w.yardim), `en fazla 12 kelime: ${r.govde.kelimeler.length}`);
dogrula(api.ifadeBul("look forward to", "are you looking forward to it".split(" ")) === "looking forward to" && api.ifadeBul("go", ["went"]) === null
  && api.ifadeBul("study", ["studies"]) === "studies" && api.ifadeBul("stop", ["stopped"]) === "stopped" && api.ifadeBul("amazing firstly", ["amazing"]) === null
  && api.ifadeBul("commuting", ["he", "commutes"]) === "commutes" && api.ifadeBul("class", ["classes"]) === "classes" && api.ifadeBul("bus", ["buses"]) === "buses"
  && api.ifadeBul("reed", ["red"]) === null && api.ifadeBul("its", ["it's"]) === null,
  "ifadeBul: düzenli çekim ve art arda kelimeler; düzensiz çekim eşleşmez");
/* İki cevabın sınırından geçen parça eşleşmez ("...amazing." + "Firstly..." → "amazing firstly") */
siradaki = mesaj(JSON.stringify({ oneriler: [{ sen: "it was amazing firstly i look", daha_iyi: "It was amazing. First, I look", neden: "x", kart: null }],
  kelimeler: [{ en: "amazing firstly", tr: "x" }], yorum: `${TALIMAT} tekrar et.` }));
const sinirYaniti = siradaki;
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam" && r.govde.oneriler.length === 0, "iki cevabın sınırından geçen öneri atılmalı");
siradaki = sinirYaniti;
r = await cagir("POST", karne({ tur: "kelimeler" }));
dogrula(r.govde.durum === "tamam" && r.govde.kelimeler.length === 0, "iki cevabın sınırından geçen kelime atılmalı");
/* Kurala uymayan kelime yanıtı (kesilmiş, JSON yok) hata döner ve yalnızca bitiş nedeni günlüğe yazılır */
const uyariSayisi = uyarilar.length;
siradaki = mesaj('{"kelimeler":[{"en":"taken"', "max_tokens");
r = await cagir("POST", karne({ tur: "kelimeler" }));
dogrula(r.govde.durum === "hata" && uyarilar.length === uyariSayisi + 1 && uyarilar.at(-1).includes("stop_reason: max_tokens") && !uyarilar.at(-1).includes("taken"),
  `kesilmiş kelime yanıtı hata dönmeli, günlüğe yalnızca bitiş nedeni yazılmalı: ${uyarilar.at(-1)}`);
siradaki = mesaj(JSON.stringify({ oneriler: [], kelimeler: [], yorum: "Güzel ders." }));
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam" && r.govde.yorum === "" && Object.keys(r.govde.degerlendirme).length === 0 && r.govde.sonraki === null,
  "talimatsız yorum boş dönmeli (arayüz yedek yorumu yazar); değerlendirme yoksa boş nesne; sonraki yoksa null");
siradaki = mesaj(JSON.stringify({ oneriler: [], kelimeler: [], yorum: "", sonraki: { kalip: "Ben ... severim", neden: "x", konu: "seyahat" } }));
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam" && r.govde.sonraki === null, `Türkçe kalıp ve şimdiki konu (seyahat) atılmalı: ${JSON.stringify(r.govde.sonraki)}`);
siradaki = mesaj(JSON.stringify({ oneriler: [], kelimeler: [], yorum: "", sonraki: { kalip: "", konu: "olmayan-konu" } }));
r = await cagir("POST", karne());
dogrula(r.govde.durum === "tamam" && r.govde.sonraki === null, "listede olmayan konu atılmalı");
siradaki = mesaj("not json");
r = await cagir("POST", karne());
dogrula(r.govde.durum === "hata", "JSON olmayan karne 'hata' olmalı");
const n2 = cagrilar.length;
r = await cagir("POST", karne({ cevaplar: [] }));
dogrula(r.statusCode === 400, "cevapsız karne 400 olmalı");
r = await cagir("POST", karne({ seviye: "b1" }));
dogrula(r.statusCode === 400 && cagrilar.length === n2, "karnede bilinmeyen seviye 400 olmalı, ağa çıkılmamalı");

/* ---------- motor.js ---------- */
dogrula(parcalariBirlestir(["I like", "I like tea", "I like tea a lot"]) === "I like tea a lot", "birikimli ses sonuçları tekrar etmemeli (Android)");
dogrula(parcalariBirlestir(["I like tea.", "It makes me calm."]) === "I like tea. It makes me calm.", "ardışık ses sonuçları birleşmeli");
dogrula(parcalariBirlestir(["I like tea", "I like tea"]) === "I like tea" && parcalariBirlestir([]) === "", "aynı parça bir kez yazılmalı");
dogrula(parcalariBirlestir(["x".repeat(700)]).length === EN_UZUN_CEVAP, "birleşik cevap 600 karakterde kesilmeli");
/* Dinleme bitince ekranda görünen ama kesinleşmeden kalan son parça da cevaba girer (telefonda tarayıcı durdurulunca son
   cümleyi kesinleştirmeyebiliyor: metin yazılıp siliniyordu) */
dogrula(dinlemeMetni("", ["I like tea"], "because it is warm") === "I like tea because it is warm." && dinlemeMetni("", ["I like tea"], "") === "I like tea."
  && dinlemeMetni("", ["I like tea"], "I like tea because") === "I like tea because." && dinlemeMetni("I think", ["coffee is strong"], "and bitter") === "I think coffee is strong and bitter."
  && dinlemeMetni("", [], "only interim") === "Only interim." && dinlemeMetni("", ["I like tea", "I like tea"], "I like tea") === "I like tea." && dinlemeMetni("", [], "") === "",
  "dinleme metni: kesinleşmemiş son parça eklenir; birikimli ya da yinelenen parça bir kez yazılır; büyük harf ve sonda nokta");
/* Noktalama: ses tanıma nokta koymaz. Duraksamadaki parça sınırında nokta; ama yarım kalan parçadan (I like ... comedy movies)
   ya da devam sözünden (because, and, in…) önce yok. Soru kalıbına soru işareti; tek başına i büyük. */
const ck = (...p) => cumleKur(p);
dogrula(ck("I like tea", "it is healthy") === "I like tea. It is healthy." && ck("I like", "comedy movies") === "I like comedy movies."
  && ck("I went to the", "cinema yesterday") === "I went to the cinema yesterday." && ck("I like tea", "Because it is warm") === "I like tea because it is warm."
  && ck("yes I do", "I love it") === "Yes I do. I love it." && ck("I visited Italy", "it was amazing") === "I visited Italy. It was amazing."
  && ck("when i was young i played football") === "When I was young I played football." && ck("I like tea.") === "I like tea."
  && ck("can you repeat that") === "Can you repeat that?" && ck("what do you mean") === "What do you mean?" && ck("I like tea.", "and sweet") === "I like tea and sweet."
  && ck("I usually wake up at seven", "then I have breakfast") === "I usually wake up at seven. Then I have breakfast." && ck("I like it", "very much") === "I like it very much."
  && cumleKur(["comedy movies"], false) === "Comedy movies" && cumleKur([]) === "",
  "noktalama: parça sınırında nokta (yarım parça ve devam sözünde yok), soru işareti, büyük harf");
dogrula(canliMetin("", ["I like tea", "it is healthy"], "and cheap") === "I like tea. It is healthy and cheap" && canliMetin("", [], "") === "",
  "dinlerken metin noktalı, sonu açık (kullanıcı konuşuyor)");
/* Tanıyıcı son kelimeleri geri alırsa ekranda görünen uzun hâl kalır ("comedy movies" → "comedy"); kelime düzeltildiyse yenisi */
dogrula(kisalmasin("Comedy movies", "Comedy") === "Comedy movies" && kisalmasin("Comedy movies", "Comedy moves") === "Comedy moves"
  && kisalmasin("Comedy", "Comedy movies") === "Comedy movies" && kisalmasin("", "Tea") === "Tea"
  && dinlemeMetni("", ["comedy"], "", "Comedy movies") === "Comedy movies." && dinlemeMetni("", ["comedy moves"], "", "Comedy movies") === "Comedy moves."
  && dinlemeMetni("I like tea because it is warm.", [], "and sweet") === "I like tea because it is warm and sweet.",
  "kısalmasın: geri alınan son kelimeler kalır, düzeltme kabul edilir; önceki taslağa devam noktasız birleşir");
/* Ses tanımanın seçenekleri: soruya, ipucuna, konuya ve önceki cevaplara en uyan seçilir ("mode" değil sorudaki "mood";
   "encouraging" değil "increase" sorusunda "increasing"); kökler fiil ve çoğul ekleriyle eşleşir; bağlam yoksa ilki */
const kokler = (s) => [...baglamKokleri([s])].join(",");
dogrula(kokler("increasing increased increase increases") === "increas" && kokler("prices price priced") === "pric" && kokler("mood moods") === "mood"
  && kokler("mode modes") === "mod" && kokler("coffee coffees") === "coffe" && kokler("classes class") === "class" && kokler("the your what with") === ""
  && kokler("tea teas") === "tea" && kokler("gym gyms") === "gym" && kokler("don't I'm you're it's that's she's let's you are the not") === "",
  "bağlam kökleri: fiil ve çoğul ekleri tek köke iner, mood ile mode ayrı kalır, üç harfli konu kelimesi sayılır, işlev kelimeleri ve kısaltmalar sayılmaz");
dogrula(secenekSec(["my mode is better in summer", "my mood is better in summer"], baglamKokleri(["How does the weather affect your mood?"])) === "my mood is better in summer"
  && secenekSec(["prices are encouraging every year", "prices are increasing every year"], baglamKokleri(["Is the cost of living going to increase?"])) === "prices are increasing every year"
  && secenekSec(["I like tea", "I like T"], baglamKokleri(["Are you a coffee person or a tea person?"])) === "I like tea"
  && secenekSec(["a b c", "d e f"], baglamKokleri(["mood"])) === "a b c" && secenekSec(["only"], new Set()) === "only" && secenekSec([], new Set(["x"])) === ""
  && secenekSec([null, "", "ok"], new Set()) === "ok"
  && secenekSec(["I like T", "I like tea"], baglamKokleri(["Are you a coffee person or a tea person?"])) === "I like tea"
  && secenekSec(["I go to the Jim", "I go to the gym"], baglamKokleri(["Do you go to the gym?"])) === "I go to the gym"
  && secenekSec(["I like it", "I like you"], baglamKokleri(["Do you like it?"])) === "I like it",
  "seçenek seçimi: bağlam kelimesini içeren seçenek; eşitlikte ve bağlamsızken tanıyıcının ilk seçeneği");
dogrula(kelimeSay("I don't like it, really!") === 5 && kelimeSay("") === 0, "kelimeSay");
const oz = karneOzeti(cevaplar, 125400);
dogrula(oz.basamak === 3 && oz.kelime === kelimeSay(cevaplar.map((c) => c.cevap).join(" ")) && oz.sureSn === 125, `karne özeti: ${JSON.stringify(oz)}`);
dogrula(yedekYorum(oz).includes(TALIMAT) && yedekYorum(karneOzeti([], 0)).includes(TALIMAT) && yedekYorum({ basamak: 6, kelime: 90, sureSn: 300 }).includes("6 sorunun hepsini"), "yedek yorum talimat içermeli");
const ozTakip = karneOzeti([{ soru: "a", cevap: "one two" }, { soru: "b", cevap: "three four five", takip: true }, { soru: "c", cevap: "six" }], 1000);
dogrula(ozTakip.basamak === 2 && ozTakip.kelime === 6, "takip cevabı basamak sayılmaz, kelimeleri o basamağın konuşmasına eklenir");
const paylasim = paylasimMetni(oz, { degerlendirme: { cumle: { durum: "seviye", not: "x" }, kelime: { durum: "bilinmeyen", not: "y" } },
  oneriler: [{ sen: "I am prefer", daha_iyi: "I prefer" }], kelimeler: [{ en: "freedom", tr: "özgürlük" }], yorum: "Y." }, "Solo or group travel?", "B1");
dogrula(paylasim.includes("I am prefer → I prefer") && paylasim.startsWith("Ajan GM karnem · B1 · Solo or group travel?") && paylasim.includes("Cümle kurma: Seviyende")
  && !paylasim.includes("Kelime çeşitliliği"), "paylaşım metni seviyeyi, değerlendirmeyi ve önerileri içermeli");
/* Seviyeye göre ölçüler ve seviye önerisi */
dogrula(farkliKelime([{ cevap: "I like tea. I LIKE coffee!" }, { cevap: "Tea is nice" }]) === 6 && farkliKelime([]) === 0, "farklı kelime sayısı (büyük-küçük harf ayrılmaz)");
dogrula(baglaclar([{ cevap: "I like it because it's calm, and however..." }, { cevap: "So, but" }]).join() === "and,but,because,so,however", "bağlaçlar listedeki sırayla");
const B1 = { kod: "B1", kisa: 5, rahat: 22 };
dogrula(seviyeOnerisi({ basamak: 6, kelime: 6 * 22 }, B1, 0)?.kod === "B2", "6 soru, yardımsız, ortalama ≥ rahat: bir üst seviye");
dogrula(seviyeOnerisi({ basamak: 6, kelime: 6 * 22 }, B1, 1) === null && seviyeOnerisi({ basamak: 5, kelime: 200 }, B1, 0) === null, "yardım ya da eksik soru varsa üst önerilmez");
dogrula(seviyeOnerisi({ basamak: 6, kelime: 60 }, B1, 3)?.kod === "A2" && seviyeOnerisi({ basamak: 3, kelime: 12 }, B1, 0)?.kod === "A2", "üç Anlamadım ya da kisa altı ortalama: bir alt seviye");
dogrula(seviyeOnerisi({ basamak: 6, kelime: 400 }, { kod: "C1", kisa: 9, rahat: 40 }, 0) === null && seviyeOnerisi({ basamak: 6, kelime: 3 }, { kod: "A1", kisa: 2, rahat: 8 }, 5) === null,
  "C1'in üstü, A1'in altı yok");
dogrula(sonrakiKonuSec(["a", "b", "c"], "a", "c") === "c" && sonrakiKonuSec(["a", "b", "c"], "a", "a") === "b" && sonrakiKonuSec(["a", "b", "c"], "a", "x") === "b"
  && sonrakiKonuSec(["a", "b", "c"], "c", null) === "a" && sonrakiKonuSec(["a"], "a", null) === null && sonrakiKonuSec([], "a", "b") === null,
  "sonraki konu: geçerli öneri, yoksa listede sıradaki (sondaysa baştaki); başka konu yoksa null");
dogrula(sesliMetin("I have been ... for ...") === "I have been, for" && sesliMetin("... rather than …") === "rather than", "kalıptaki boşluklar sesli okumada duraksama olmalı");
dogrula(seviyeOnerisi({ basamak: 0, kelime: 0 }, B1, 0) === null && seviyeOnerisi(oz, { kod: "X" }, 0) === null, "cevapsız ya da bilinmeyen seviyede öneri yok");
dogrula(saatYazi(74) === "01:14" && saatYazi(0) === "00:00" && saatYazi(3599.9) === "59:59", "saatYazi");
/* Kelimeler soruya göre gruplanır (Anlamadım denenler önce); sorudaki biçimler vurgulanır */
const gr = kelimeGruplari([{ en: "a", tr: "x", soru: "Q2", yardim: false }, { en: "b", tr: "y", soru: "Q1", yardim: true, bicim: "bb" },
  { en: "c", tr: "", soru: "Q1" }, { en: "d", tr: "z", soru: "Q2" }, null, { en: "e", tr: "t", soru: "Q1", yardim: "evet" }]);
dogrula(gr.map((g) => `${g.soru}:${g.kelimeler.map((w) => w.en).join("+")}`).join() === "Q1:b+e,Q2:a+d" && gr[0].yardim === true && gr[1].yardim === false
  && gr[0].kelimeler[0].bicim === "bb" && gr[1].kelimeler[0].bicim === "a" && kelimeGruplari("bozuk").length === 0,
  `kelime grupları: ${JSON.stringify(gr)}`);
const vp = vurguParcalari("What are you looking forward to? Look, it’s here!", ["looking forward to", "look", "it's"]);
dogrula(vp.filter((p) => p.vurgu).map((p) => p.metin).join("|") === "looking forward to|Look|it’s" && vp.map((p) => p.metin).join("") === "What are you looking forward to? Look, it’s here!",
  `vurgu parçaları: ${JSON.stringify(vp)}`);
dogrula(vurguParcalari("Why do we explore?", ["plore"]).length === 1 && vurguParcalari("", ["x"]).length === 0, "vurgu yalnızca kelime sınırında");

/* ---------- karne-pdf.js (PDF tanımı; pdfmake tarayıcıda) ---------- */
dogrula(pdfMetin("  Harika 👍 iş → devam  ") === "Harika iş -> devam" && pdfMetin("İğneşçöü ĞŞ “a” …") === "İğneşçöü ĞŞ “a” …" && pdfMetin(" a ", false) === " a ",
  "PDF metni: yazı tipinde olmayan karakterler atılır, Türkçe harfler kalır");
const pdfVeri = { konu: { ad: "Coffee or tea?", tr: "Kahve mi, çay mı?" }, seviye: { kod: "B1", ad: "Orta" }, tarih: "5 Aralık 2026",
  adres: "https://celcini.vercel.app/ajan-gm/uygulama/",
  kutular: [["Basamak", "6/6"], ["Konuştuğun kelime", "72"], ["Süre", "05:12"], ["Farklı kelime", "52"], ["Cevap başına", "12 kelime"], ["Bağlaçlar", "and, because"]],
  analiz: true, degerlendirme: [{ ad: "Dil bilgisi", durum: "gelisiyor", durumAd: "Gelişiyor", not: "Drank olmalıydı." }], seviyeOnerisi: "Bir üst seviyeyi dene.",
  oneriler: [{ sen: "I am prefer tea", daha_iyi: "I prefer tea", neden: "Prefer bir fiildir.", ornekler: ["She prefers trains."],
    alistirma: { soru: "Şunu İngilizce söyle: “Kahveyi severim.”", cevap: "I like coffee." }, kartNot: "✗ I am prefer → ✓ I prefer" }],
  kelimeGruplari: kelimeGruplari([{ en: "caffeine", tr: "kafein", ornek: "Tea has caffeine.", soru: "Do you need caffeine?", yardim: true, bicim: "caffeine" },
    { en: "routine", tr: "rutin", ornek: "", soru: "What is your routine?", yardim: false }]),
  yorum: "Güzel ders 🎉", sonraki: { kalip: "I've been ... for ...", neden: "Deneyimlerini anlat.", konuAd: "Solo or group travel?" },
  konusma: [{ soru: "Do you need caffeine?", cevap: "Yes I need it every morning.", yardim: true }, { soru: "What is your routine?", cevap: "I wake up early.", yardim: false }] };
const bt = belgeTanimi(pdfVeri);
const btMetin = JSON.stringify(bt);
dogrula(bt.pageSize === "A4" && bt.language === "tr-TR" && bt.defaultStyle.font === "Roboto" && bt.info.title === "Ajan GM karnesi · B1 · Coffee or tea?",
  "PDF: A4, Türkçe, Roboto, başlık bilgisi");
dogrula(["Coffee or tea?", "Kahve mi, çay mı?", "6/6", "Drank olmalıydı.", "Bir üst seviyeyi dene.", "I prefer tea", "She prefers trains.", "I like coffee.", "ALAYLI NOTU", "I am prefer -> I prefer",
  "caffeine", "kafein", "Tea has caffeine.", "routine", "rutin", "ANLAMADIM DEDİĞİN SORU", "I've been ... for ...", "Solo or group travel?", "celcini.vercel.app/ajan-gm/uygulama/"]
  .every((x) => btMetin.includes(x)) && !btMetin.includes("🎉") && (btMetin.match(/ANLAMADIM DEDİĞİN SORU/g) || []).length === 1,
  "PDF tanımı karnenin bütün bölümlerini içermeli; emoji atılmalı");
/* Çalışma kitapçığı: alıştırma numaralı ve yazma çizgili, cevabı kartta değil en sondaki anahtarda (Türkçe cümlesiyle);
   anahtar bir alıştırmayla aynı sayfaya düşerse yeni sayfaya geçer */
const icerikSirasi = (d) => JSON.stringify(d.content);
const kartMetni = JSON.stringify(bt.content.find((b) => JSON.stringify(b).includes("ALIŞTIRMA 1")));
dogrula(kartMetni.includes("Cevabın:") && !kartMetni.includes("I like coffee.") && !btMetin.includes('"Cevap: "')
  && icerikSirasi(bt).indexOf("Cevap anahtarı") > icerikSirasi(bt).indexOf("ALIŞTIRMA 1")
  && /"text":"Kahveyi severim\."/.test(btMetin) && /"text":"I like coffee\.","bold":true/.test(btMetin),
  "PDF: alıştırma numaralı, yazma çizgili; cevabı Türkçe cümlesiyle en sondaki cevap anahtarında");
const kanca = (id, onceki) => bt.pageBreakBefore({ id }, { getPreviousNodesOnPage: () => onceki });
dogrula(kanca("cevap-anahtari", [{ id: "alistirma-1" }]) === true && kanca("cevap-anahtari", [{ id: "baska" }, {}]) === false
  && kanca("alistirma-1", [{ id: "alistirma-1" }]) === false && btMetin.includes('"id":"alistirma-1"') && btMetin.includes('"id":"cevap-anahtari"'),
  "PDF: cevap anahtarı alıştırmayla aynı sayfadaysa yeni sayfaya geçer");
dogrula(btMetin.includes('"qr":"https://celcini.vercel.app/ajan-gm/uygulama/"') && btMetin.includes('"text":"celcini.vercel.app/ajan-gm/uygulama"')
  && btMetin.includes('"link":"https://celcini.vercel.app/ajan-gm/uygulama/"') && btMetin.includes("YENİ KONUYA GEÇ"),
  "PDF: uygulamanın adresi QR kod ve bağlantı olarak");
dogrula(btMetin.includes("Konuşmanın tamamı") && btMetin.includes("SORU 1 · ANLAMADIM DEDİN") && btMetin.includes('"text":"SORU 2"')
  && btMetin.includes("Yes I need it every morning.") && btMetin.includes("I wake up early."),
  "PDF: konuşmanın tamamı (Anlamadım denen soru işaretli)");
const btTakip = JSON.stringify(belgeTanimi({ ...pdfVeri, konusma: [{ soru: "Q1?", cevap: "A1." }, { soru: "Why?", cevap: "Because.", takip: true, yardim: true },
  { soru: "Q2?", cevap: "A2." }] }));
dogrula(btTakip.includes('"text":"SORU 1"') && btTakip.includes("SORU 1 · TAKİP · ANLAMADIM DEDİN") && btTakip.includes('"text":"SORU 2"') && !btTakip.includes("SORU 3"),
  "PDF dökümünde takip sorusu önceki sorunun numarasıyla");
const btAlistirmasiz = JSON.stringify(belgeTanimi({ ...pdfVeri, oneriler: [{ ...pdfVeri.oneriler[0], alistirma: null }], konusma: [], adres: "" }));
dogrula(!btAlistirmasiz.includes("Cevap anahtarı") && !btAlistirmasiz.includes("ALIŞTIRMA") && !btAlistirmasiz.includes("Konuşmanın tamamı")
  && !btAlistirmasiz.includes('"qr"') && btAlistirmasiz.includes("aynı kalıpla iki örnek.\""),
  "PDF: alıştırma, konuşma ve adres yoksa anahtar, döküm ve QR da yok");
const ykJsPdf = oku("assets/js/yolculuk/yolculuk.js");
dogrula(/document\.querySelector\('link\[rel="canonical"\]'\)/.test(ykJsPdf) && ykJsPdf.includes("adres: (kanonik && kanonik.href) ||")
  && ykJsPdf.includes("konusma: o.gecmis.map((g) => ({ soru: g.soru, cevap: g.cevap, yardim: o.yardimli.includes(g.soru), takip: !!g.takip }))"),
  "PDF adresi sayfanın asıl adresinden (önizleme adresi girmez), konuşma dökümü oturumdan");
dogrula(JSON.stringify(bt.footer(2, 3)).includes("Sayfa 2/3"), "PDF alt bilgisinde sayfa numarası");
const btBos = JSON.stringify(belgeTanimi({ ...pdfVeri, analiz: false, degerlendirme: [], seviyeOnerisi: "", oneriler: [], kelimeGruplari: [], yorum: "Yedek yorum." }));
dogrula((btBos.match(/Analiz alınamadı/g) || []).length === 2 && btBos.includes("Kelimeler alınamadı.") && btBos.includes("Yedek yorum.") && btBos.includes("6/6"),
  "analiz ve kelimeler gelmezse PDF sayılar ve yedek yorumla çıkar");
const btKelimesiz = JSON.stringify(belgeTanimi({ ...pdfVeri, kelimeAnaliz: false, kelimeGruplari: [] }));
dogrula(btKelimesiz.includes("Kelimeler alınamadı.") && !btKelimesiz.includes("Analiz alınamadı") && btKelimesiz.includes("I prefer tea"),
  "yalnızca kelimeler gelmezse PDF'te yalnızca kelime bölümü eksik kalır");
/* Resimler: Ajan GM portresi başlıkta ve yorumun yanında (bir kez gömülür), Celcini logosu sağ üstte; resim yoksa yeri yok */
dogrula(Object.keys(bt.images || {}).length === 0 && !btMetin.includes('"image":'), "resim verilmezse PDF'te resim düğümü olmamalı");
const btResim = belgeTanimi({ ...pdfVeri, resimler: { ajanGm: "data:image/jpeg;base64,QUFB", logo: "data:image/png;base64,QkJC" } });
const btResimMetin = JSON.stringify(btResim);
dogrula(btResim.images.ajanGm === "data:image/jpeg;base64,QUFB" && btResim.images.logo === "data:image/png;base64,QkJC"
  && (btResimMetin.match(/"image":"ajanGm"/g) || []).length === 2 && (btResimMetin.match(/"image":"logo"/g) || []).length === 1,
  "PDF'te Ajan GM portresi başlıkta ve yorumda, logo başlıkta olmalı");
const btYarim = belgeTanimi({ ...pdfVeri, resimler: { ajanGm: "data:image/jpeg;base64,QUFB", logo: "" } });
dogrula(Object.keys(btYarim.images).join() === "ajanGm" && !JSON.stringify(btYarim).includes('"image":"logo"'), "yüklenemeyen resim PDF'e girmemeli");
const pdfKarneJs = oku("assets/js/yolculuk/karne-pdf.js");
dogrula(pdfKarneJs.includes('yol.startsWith("/assets/img/")') && /image\\\/\(jpeg\|png\)/.test(pdfKarneJs), "PDF resimleri yalnızca sitenin /assets/img/ altından, JPEG ya da PNG");
dogrula(["assets/img/pdf/ajan-gm-karne.jpg", "assets/img/pdf/celcini-logo-koyu.png"].every((f) => fs.existsSync(path.join(KOK, f)) && fs.statSync(path.join(KOK, f)).size < 40000)
  && /data-pdf-portre="\/assets\/img\/pdf\/ajan-gm-karne\.jpg\?v=[0-9a-f]{8}"/.test(sayfa) && /data-pdf-logo="\/assets\/img\/pdf\/celcini-logo-koyu\.png\?v=[0-9a-f]{8}"/.test(sayfa),
  "PDF resimleri depoda (40 KB altı) ve sayfada sürüm koduyla");
const pdfKlasor = "assets/js/vendor/pdfmake/";
dogrula(["pdfmake.min.js", "LICENSE", "OFL.txt", "Roboto-Regular.ttf", "Roboto-Medium.ttf", "Roboto-Italic.ttf"].every((f) => fs.existsSync(path.join(KOK, pdfKlasor, f))),
  "pdfmake, lisansları ve Roboto alt kümeleri depoda olmalı");
dogrula(["Regular", "Medium", "Italic"].every((f) => fs.statSync(path.join(KOK, pdfKlasor, `Roboto-${f}.ttf`)).size < 60000), "yazı tipleri alt küme olmalı (her biri 60 KB altı)");
const pdfmakeJs = oku(`${pdfKlasor}pdfmake.min.js`);
dogrula(pdfmakeJs.startsWith("/*! pdfmake v0.3.16") && !pdfmakeJs.includes("sourceMappingURL"), "pdfmake 0.3.16, kaynak haritası bağlantısı yok");
const ykJs = oku("assets/js/yolculuk/yolculuk.js");
/* "Nasıl başlarım?" yalnızca kalıbı gösterir: Anlamadım sayılmaz (yardim ve yardimli değişmez) */
const ipucuFn = ykJs.slice(ykJs.indexOf("function ipucuGoster()"), ykJs.indexOf("\n  }", ykJs.indexOf("function ipucuGoster()")));
dogrula(ipucuFn.includes("el.ipucu.hidden = false") && !ipucuFn.includes("yardimli") && !ipucuFn.includes("o.yardim ="),
  "Nasıl başlarım? kalıbı açmalı, Anlamadım sayılmamalı");
const ykCss = oku("assets/css/yolculuk.css");
dogrula(/\.yk-ust-cubuk \{\s*position: sticky; top: 0;/.test(ykCss) && ykCss.includes(".yk-ipuclu .yk-kare")
  && /prefers-reduced-motion[\s\S]*\.yk-konusuyor \.yk-kare-portre, \.yk-kare-sevindi \.yk-kare-portre, \.yk-dusunce i \{ animation: none !important; \}/.test(ykCss),
  "üst çubuk yapışık, ipucu açıkken sıkışık avatar, avatar animasyonları hareket azaltmada kapalı");
/* Konunun rengi PDF'in vurgusu: beyaz kâğıtta en az 5:1 (sarı ve turkuaz koyulaşır); renk yoksa deniz yeşili */
const sari = vurguRengi("#FFD15C"), turkuaz = vurguRengi("#2EE6C8");
dogrula(beyazKontrast(sari) >= 5 && beyazKontrast(turkuaz) >= 5 && vurguRengi("") === "#0B6E63" && vurguRengi("bozuk") === "#0B6E63"
  && JSON.stringify(belgeTanimi({ ...pdfVeri, renk: "#FFD15C" })).includes(sari) && !JSON.stringify(belgeTanimi({ ...pdfVeri, renk: "#FFD15C" })).includes("#0B6E63"),
  `PDF vurgusu konunun rengi, beyazda en az 5:1 (sarı ${sari} ${beyazKontrast(sari).toFixed(2)}:1)`);
dogrula(ykJs.includes('renk: sahne ? getComputedStyle(sahne).getPropertyValue("--yk-r").trim() : ""') && ykJs.includes("temaKur(k.renk);")
  && ykJs.includes("basla({ id: k.id, ad: k.ad, tr: k.tr, renk: k.renk, ikon: k.ikon,"),
  "konunun rengi görüşmeye, karneye, sonraki derse ve PDF'e geçer");
dogrula(!ykJs.includes("window.print") && !ykJs.includes("afterprint") && !/@media print/.test(ykCss) && ykJs.includes('import("./karne-pdf.js")')
  && ykJs.includes('download: p.ad') && ykJs.includes('"PDF olarak indir"') && !/paylas|Paylaş|PDF'i aç|pdfViewerEnabled/.test(ykJs)
  && oku("assets/js/yolculuk/karne-pdf.js").includes('"/assets/js/vendor/pdfmake/"'),
  "PDF yazdırma penceresiyle değil, karne-pdf.js ile doğrudan iner; paylaş düğmesi yok");
/* Sitede eski Ajan GM portresi kalmadı: bütün sayfalar yeni yüzü kullanır */
const eskiYuz = /\/assets\/img\/ajan-gm(-avatar)?\.(png|webp)/;
dogrula(["index.html", "mulakat/index.html", "ajan-gm/index.html", "assets/js/mulakat/mulakat.js", "fabricakit/js/ayarlar.js", "scripts/derle.py"]
  .filter((f) => fs.existsSync(path.join(KOK, f))).every((f) => !eskiYuz.test(oku(f))) && !fs.existsSync(path.join(KOK, "assets/img/ajan-gm-avatar.png")),
  "eski Ajan GM portresi hiçbir sayfada ve depoda yok");

/* ---------- ağız ---------- */
/* Kelimenin hecesine göre açılıp kapanma adımları, metindeki duraksamalar, kelime sınırındaki kelime */
const yakin = (a, b) => Math.abs(a - b) < 1e-6;
const toplamMs = (adimlar) => adimlar.reduce((t, [, ms]) => t + ms, 0);
const hello = kelimeAgzi("hello", 200);
dogrula(hello.map(([b]) => b).join() === "yarim,kapali,acik,yarim,kapali" && yakin(toplamMs(hello), 400), "hello: iki hece (önce yarım, sonra tam açılır), 400 ms");
dogrula(yakin(toplamMs(kelimeAgzi("make", 200)), 200) && yakin(toplamMs(kelimeAgzi("internationalization", 100)), 400)
  && kelimeAgzi("hmm", 100).map(([b]) => b).join() === "yarim,kapali" && kelimeAgzi("", 100).length === 0 && kelimeAgzi(null, 100).length === 0,
  "ağız: sondaki sessiz e sayılmaz, en fazla 4 hece, ünlüsüz kelime tek kısa hece, boş kelime adımsız");
const metinAdim = metinAgzi("Hi, how are you?", 200);
dogrula(yakin(toplamMs(metinAdim), 4 * 200 + 160 + 320) && metinAdim[metinAdim.length - 1][0] === "kapali"
  && metinAdim.some(([b, ms]) => b === "kapali" && yakin(ms, 160)) && metinAgzi("", 200).length === 0,
  "metnin ağzı: kelimeler sırayla, virgülde kısa, soru sonunda uzun duraksama");
dogrula(konumdakiKelime("What is your name?", 8) === "your" && konumdakiKelime("What is your name?", 7) === ""
  && konumdakiKelime("I don’t know.", 2) === "don’t" && konumdakiKelime("Hi", 99) === "" && konumdakiKelime(null, 0) === "",
  "kelime sınırındaki kelime (kesme işaretiyle); boşlukta ve metin dışında boş");
/* Görüşmedeki ağız: yeni yüzün konuşan kafası (kafa.js, data-kafa); eski yüze göre çizilmiş ağız katmanları yok. Kafa
   konuşmaya bağlı: kelime sınırı, bitince ve ses kesilince kapanma, sevinçte susma; eski konuşmanın geç gelen olayı yenisini kesmez */
dogrula(sayfa.includes("data-kafa=") && !sayfa.includes("data-agiz-") && !fs.existsSync(path.join(KOK, "assets/img/ajan-gm-agiz")) && !/\.yk-agiz\b/.test(ykCss)
  && ykJs.includes('import { konusanKafa } from "./kafa.js";') && ykJs.includes('kafa ? kafa.el : portre("yk-kare-portre")')
  && ykJs.includes("u.onboundary = (ev) => { if (soz === u && kafa) kafa.sinir(plan, ev); };")
  && ykJs.includes("u.onend = () => { if (soz !== u) return; soz = null; konusuyor(false); if (kafa) kafa.bitir(plan); };")
  && /function sesiKes\(\) \{\s*window\.clearTimeout\(sesZamani\);[\s\S]*?if \(el\.kafa\) el\.kafa\.sus\(\);/.test(ykJs)
  && ykJs.includes("const bekle = sevincAni + SEVINC_BEKLE - Date.now();") && !/agiz(Dur|Basla|Kelime|Oyna)\(/.test(ykJs),
  "ağız konuşan kafayla: kelime sınırı, bitince kapanma, sevinçte susma ve bekleme, eski olay koruması; eski ağız katmanları yok");
dogrula(ykJs.includes("takip: o.takip, takipte: o.takipte };") && /if \(c\.takip === true && !c\.son && yeni\) \{\s*o\.takip \+= 1;\s*o\.takipte = true;\s*soruGoster\(yeni, c\.tepki\);\s*return;/.test(ykJs)
  && ykJs.includes('o.takipte && !o.son ? " · takip" : ""') && ykJs.includes("o.takipte ? { soru: o.soru.en, cevap: metin, takip: true }")
  && /o\.takipte = false;\s*o\.basamak \+= 1;\s*sevindi\(\);/.test(ykJs),
  "arayüz: takip sayısını gönderir; takipte basamak ilerlemez, sevinç yok, ilerlemede 'takip' yazar; takip cevabı işaretli kaydedilir");
/* Karne sekmeleri: Özet | Düzeltmeler | Kelimeler; erişilebilir sekme düzeni, sayı rozeti yer kaplamaz, yazdırmada hepsi görünür */
dogrula(ykJs.includes('role: "tablist", "aria-label": "Karne bölümleri", on: { keydown: sekmeTusu }') && ykJs.includes('role: "tab", id: `yk-sekme-${ad}`, "aria-controls": `yk-panel-${ad}`')
  && ykJs.includes('role: "tabpanel", id: `yk-panel-${ad}`, "aria-labelledby": `yk-sekme-${ad}`') && ykJs.includes('{ ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }')
  && ykJs.includes('[["ozet", "Özet"], ["duzeltmeler", "Düzeltmeler"], ["kelimeler", "Kelimeler"]]') && ykJs.includes('s.setAttribute("aria-label", `${s.dataset.yazi}, ${n} ${birim}`)'),
  "karne sekmeleri: tablist/tab/tabpanel, oklar-Home-End, sayılar düğmenin adında");
dogrula(ykJs.includes('h("p", { sinif: "yk-bos" }, "Değerlendirme, analiz gelince burada görünür."), tekrarDugme())'),
  "analiz düşerse Özet sekmesinde de Tekrar dene olmalı (öneriler başka sekmede)");
dogrula(ykJs.includes("const metin = dinlemeMetni(onceki, kesin, ara, gorunen);") && /r\.onresult = \(ev\) => \{\s*if \(dinleyici !== r\) return;/.test(ykJs)
  && ykJs.includes("ara = yeniAra.trim();") && ykJs.includes("o.canli = kisalmasin(o.canli, canliMetin(onceki, kesin, ara));")
  && /const gorunen = o \? o\.canli : "";\s*if \(o\) o\.canli = "";/.test(ykJs),
  "mikrofon: son kesinleşmemiş parça ve geri alınan son kelimeler cevaba girer; geç gelen sonuç taslağı değiştirmez");
dogrula(ykJs.includes("const BITIS_PAYI = 700;") && /if \(o\.bitirIstendi\) \{ window\.clearTimeout\(bitisZamani\); try \{ r\.stop\(\); \}/.test(ykJs)
  && /bitisZamani = window\.setTimeout\(\(\) => \{ if \(dinleyici === r\) \{ try \{ r\.stop\(\); \}/.test(ykJs)
  && (ykJs.match(/window\.clearTimeout\(bitisZamani\);/g) || []).length === 3,
  "mikrofon: Bitirdim'den sonra 700 ms daha dinler (son kelime yazıya geçsin), ikinci dokunuş hemen bitirir; zamanlayıcı bitişte ve kesişte temizlenir");
dogrula(ykJs.includes("r.maxAlternatives = 5;") && ykJs.includes("const baglam = baglamKokleri([o.soru.en, o.soru.basit, o.soru.ipucu, o.konu.ad, ...o.gecmis.map((g) => g.cevap)]);")
  && ykJs.includes("if (s.isFinal) parcalar.push(secenekSec(Array.from({ length: s.length }, (_, j) => s[j] && s[j].transcript), baglam));"),
  "mikrofon: kesin sonuçta 5 seçenek istenir, soruya ve önceki cevaplara en uyan alınır");
/* Deepgram (deepgram.js, ses-isci.js): önce Deepgram, ulaşılamazsa tarayıcının tanıyıcısı; adres, sonuçların duraksamaya göre
   birleşmesi ve sesin 16 kHz PCM'e inişi */
dogrula(ykJs.includes('import { DeepgramTanima, deepgramDestekli, deepgramEksik } from "./deepgram.js";') && ykJs.includes("r = dgKapali ? new Tanima() : new DeepgramTanima(sesAnahtari);")
  && ykJs.includes('const sesAnahtari = () => istek({ tur: "ses" }, 8000);') && ykJs.includes('if (hataKodu === "dg-yok" || (Tanima && !r.yaziGeldi)) dgKapali = true;')
  && ykJs.includes("if (Tanima && !r.yaziGeldi && !o.bitirIstendi && dokunusSurer()) { mikrofon(); return; }")
  && ykJs.includes("disabled: !mikVar(), on: { click: mikrofon }") && ykJs.includes("(x === el.mik && !mikVar())") && ykJs.includes("if (!mikVar()) sesliCevapYok();")
  && ykJs.includes('const TANI = new URLSearchParams(window.location.search).has("tani");') && ykJs.includes("const tani = TANI ? h(\"p\", { sinif: \"yk-durum-satir\" }) : null;")
  && ykJs.includes("dgSon = r.neden || hataKodu;") && ykJs.includes("else r.onbilgi = (m) => taniYaz(`Deepgram · ${m}`);"),
  "mikrofon: önce Deepgram; anahtar yoksa ya da yazı gelmeden bağlanılamazsa tarayıcının tanıyıcısı (dokunuş sürüyorsa kendiliğinden); yazıdan sonra kopunca Deepgram yeniden denenir; düğme ikisinden biri varsa açık");
const dgJs = oku("assets/js/yolculuk/deepgram.js");
const isciJs = oku("assets/js/yolculuk/ses-isci.js");
dogrula(dgJs.includes('new window.WebSocket(dinlemeAdresi(hz), ["bearer", c.anahtar])') && dgJs.includes('JSON.stringify({ type: "CloseStream" })')
  && dgJs.includes("const EN_UZUN_SN = 120;") && dgJs.includes('document.addEventListener("visibilitychange", this._gizlenince);')
  && dgJs.includes('new window.AudioWorkletNode(this._bag, "ses-isci"') && dgJs.includes('new URL("./ses-isci.js", import.meta.url)')
  && isciJs.includes('registerProcessor("ses-isci", SesIsci);'),
  "deepgram.js: geçici anahtar alt protokolde (adreste değil), Bitirdim'de CloseStream, en fazla 2 dk, arka planda durur; işçinin adı ve yolu tutarlı");
const dgAdres = new URL(dinlemeAdresi(16000));
const dgP = dgAdres.searchParams;
dogrula(dgAdres.origin === "wss://api.deepgram.com" && dgAdres.pathname === "/v1/listen" && dgP.get("model") === "nova-3" && dgP.get("language") === "en"
  && dgP.get("encoding") === "linear16" && dgP.get("sample_rate") === "16000" && dgP.get("channels") === "1" && dgP.get("interim_results") === "true"
  && dgP.get("mip_opt_out") === "true" && ["keyterm", "keywords", "redact", "diarize", "detect_entities", "token", "access_token"].every((x) => !dgP.has(x)),
  `Deepgram adresi: nova-3, İngilizce, 16 kHz PCM, canlı ara sonuç, mip_opt_out; ek ücretli özellik ve anahtar yok: ${dgAdres}`);
const dgSonuc = (transcript, is_final = false, speech_final = false) => ({ type: "Results", is_final, speech_final, channel: { alternatives: [{ transcript }] } });
let dgd = { kesin: [], parca: "", ara: "" };
const dgAdim = (v) => { dgd = sonucIsle(dgd, v); return sonucListesi(dgd).map((s) => `${s.isFinal ? "K" : "A"}:${s[0].transcript}`).join(" | "); };
dogrula(dgAdim(dgSonuc("I like")) === "A:I like" && dgAdim(dgSonuc("I like watching", true)) === "A:I like watching"
  && dgAdim(dgSonuc("Comedy")) === "A:I like watching comedy" && dgAdim(dgSonuc("Comedy movies.", true, true)) === "K:I like watching comedy movies."
  && dgAdim({ type: "Metadata" }) === "K:I like watching comedy movies." && dgAdim(dgSonuc("")) === "K:I like watching comedy movies."
  && dgAdim(dgSonuc("Because they are funny.", true)) === "K:I like watching comedy movies. | A:Because they are funny."
  && dgAdim({ type: "UtteranceEnd" }) === "K:I like watching comedy movies. | K:Because they are funny." && dgAdim(dgSonuc("And")) === "K:I like watching comedy movies. | K:Because they are funny. | A:And",
  "Deepgram sonuçları: kesinleşen parçalar duraksamaya (speech_final, UtteranceEnd) kadar birleşir; süren cümle kesinleşmemiş; boş ve başka mesaj değiştirmez");
const dgSecilen = sonucListesi(dgd).filter((s) => s.isFinal).map((s) => secenekSec(Array.from({ length: s.length }, (_, j) => s[j] && s[j].transcript), new Set()));
dogrula(dinlemeMetni("", dgSecilen, "") === "I like watching comedy movies because they are funny." && sonucIsle(dgd, null) === dgd && sonucIsle(dgd, dgSonuc("And")) === dgd,
  "Deepgram sonuçları motor.js'te noktalanır (devam sözü noktayı kaldırır); değişmeyen mesaj aynı durumu döndürür");
let dgI = { kesin: [], parca: "", ara: "" };
for (const v of [dgSonuc("I think", true), dgSonuc("I watch", true), dgSonuc("TV shows.", true), dgSonuc("Then I sleep.", true, true)]) dgI = sonucIsle(dgI, v);
dogrula(dgI.kesin.join() === "I think I watch TV shows. Then I sleep.", `Deepgram parçaları: tek başına I ve TV küçülmez, cümle bitince yeni parça büyük kalır: ${dgI.kesin.join()}`);
/* Ses işçisi: 48 kHz ve 44,1 kHz mikrofon 16 kHz'e iner, 100 ms'lik (1600 örnek) parçalar gelir, 440 Hz ses gücünü korur */
const isciDene = (hz) => {
  let Sinif = null;
  const mesajlar = [];
  vm.runInNewContext(isciJs, { sampleRate: hz, registerProcessor: (ad, s) => { Sinif = s; },
    AudioWorkletProcessor: class { constructor() { this.port = { postMessage: (b) => mesajlar.push(new Int16Array(b)) }; } } });
  const isci = new Sinif({ processorOptions: { hedef: 16000 } });
  for (let n = 0; n < hz; n += 128) isci.process([[Float32Array.from({ length: 128 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * (n + i)) / hz))]]);
  const tepe = Math.max(...mesajlar.flatMap((m) => [...m].map(Math.abs)));
  return { parca: mesajlar.length, boy: new Set(mesajlar.map((m) => m.length)), tepe };
};
for (const hz of [48000, 44100]) {
  const s = isciDene(hz);
  dogrula(s.parca === 10 && s.boy.size === 1 && s.boy.has(1600) && s.tepe > 15500 && s.tepe < 16500, `ses işçisi ${hz} Hz: 1 sn → 10 × 1600 örnek, tepe ≈ 16384: ${s.parca}, ${[...s.boy]}, ${s.tepe}`);
}
dogrula(/\.yk-sekmeler \{\s*position: sticky; top: 0;/.test(ykCss) && /\.yk-sekme-sayi \{\s*position: absolute;/.test(ykCss) && ykCss.includes(".yk-karne-panel[hidden] { display: none; }")
  && !/@media print/.test(ykCss),
  "karne sekmeleri: çubuk yapışık, sayı rozeti yer kaplamaz; yazdırma stili yok (PDF ayrı dosya)");

if (hatalar) {
  console.error(`\n✗ yolculuk-test: ${hatalar} hata`);
  process.exit(1);
}
console.log(`✓ yolculuk-test: ${denetim} denetim geçti (5 seviyeli veri, gizli sayfa, sızıntı, kaynak ve IP freni, seviye ve uyum, ipucu, yardım, son basamak, sınırlar, seviyeli karne, kelimeler, motor, PDF tanımı, konu rengi, ağız, takip sorusu, Deepgram ses tanıma).`);
