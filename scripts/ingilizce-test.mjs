/* Ajan GM · İngilizce (gizli test bölümü) testi: veri ve sayfa (noindex, sitemap'te yok, kart metni herkese açık dosyalara
   sızmıyor), api/ingilizce.js (kod, durumlar, kart bulma, yanıt ayıklama, sınırlar) ve assets/js/ingilizce/motor.js.
   Ağa çıkmaz: Claude API çağrısı sahte fetch ile taklit edilir; anahtar ve kod test değerleridir.
   Çalıştırma: node scripts/ingilizce-test.mjs (npm run check içinde de çalışır; önce python3 scripts/derle.py) */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EN_FAZLA_TUR, TALIMAT, metinTemiz, karneOzeti, sureYazi, yedekYorum, paylasimMetni, sesSec } from "../assets/js/ingilizce/motor.js";

const require = createRequire(import.meta.url);
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ortak = require("../api/_ortak.js");
const api = require("../api/ingilizce.js");

let hatalar = 0;
let denetim = 0;
const dogrula = (kosul, mesaj) => { denetim += 1; if (!kosul) { hatalar += 1; console.error(`✗ ${mesaj}`); } };
const oku = (yol) => fs.readFileSync(path.join(KOK, yol), "utf8");

/* ---------- veri ve sayfa ---------- */
const veri = JSON.parse(oku("api/_ingilizce/veri.json"));
dogrula(veri.kartlar.length >= 100, `kilitli veride kart az: ${veri.kartlar.length}`);
dogrula(veri.senaryolar.length >= 3 && veri.senaryolar.every((s) => s.id && s.rol && s.hedef && s.acilis), "senaryolar eksik");
dogrula(veri.kurallar.length >= 1, "kural yok");
const kart153 = veri.kartlar.find((k) => k.no === 153);
dogrula(kart153 && kart153.b.includes("I have 25 years old"), "kart 153 bulunamadı");

const sayfa = oku("ajan-gm/index.html");
dogrula(sayfa.includes('<meta name="robots" content="noindex">'), "/ajan-gm/ noindex değil");
dogrula(!oku("sitemap.xml").includes("/ajan-gm/"), "/ajan-gm/ sitemap'te olmamalı");
dogrula(!oku("index.html").includes("/ajan-gm/"), "ana sayfa gizli bölüme bağlanmamalı");
dogrula((sayfa.match(/data-ig-senaryo="/g) || []).length === veri.senaryolar.length, "sayfadaki senaryo sayısı veriyle aynı değil");
dogrula(!sayfa.includes(veri.senaryolar[0].rol), "senaryonun 'rol' alanı sayfaya sızmamalı (yalnızca yapay zekaya gider)");
/* Kart metinleri yalnızca api/_ingilizce'de: herkese açık HTML, JS ve JSON'larda olmamalı */
const ornekler = veri.kartlar.filter((_, i) => i % 15 === 0).map((k) => k.t.slice(0, 60));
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
  for (const o of ornekler) if (icerik.includes(o)) dogrula(false, `kart metni herkese açık dosyaya sızmış: ${path.relative(KOK, yol)}`);
}
const vercel = JSON.parse(oku("vercel.json"));
dogrula(vercel.functions["api/ingilizce.js"]?.includeFiles === "api/_ingilizce/**", "vercel.json: api/ingilizce.js includeFiles eksik");
dogrula(vercel.redirects.some((r) => r.source === "/api/_ingilizce/:yol*"), "vercel.json: /api/_ingilizce/ statik erişime kapalı değil");
const mikrofon = (kaynak) => (vercel.headers.find((x) => x.source === kaynak)?.headers || []).find((x) => x.key === "Permissions-Policy")?.value || "";
dogrula(mikrofon("/((?!ajan-gm/).*)").includes("microphone=()"), "sitenin geri kalanında mikrofon kapalı kalmalı");
dogrula(mikrofon("/ajan-gm/(.*)").includes("microphone=(self)"), "/ajan-gm/ altında mikrofon açık olmalı");

/* ---------- kart bulma ---------- */
const v = api.veriOku();
const nolar = (cumle) => api.kartBul(v, cumle).map((k) => k.no);
dogrula(nolar("I have 25 years old")[0] === 153, `yaş hatası kart 153'ü bulmalı: ${nolar("I have 25 years old")}`);
dogrula(nolar("I am agree with you").includes(151), "agree hatası kart 151'i bulmalı");
dogrula(nolar("I am responsible from sales").includes(174), "responsible from kart 174'ü bulmalı");
dogrula(nolar("ok") .length === 0 && nolar("hello there").length === 0, "ilgisiz cümle kart getirmemeli");
dogrula(nolar("I have 25 years old and I am agree").length <= 4, "en fazla 4 kart");

/* ---------- işlev ---------- */
async function cagir(method, body) {
  const res = { statusCode: 200, basliklar: {}, govde: undefined };
  res.setHeader = (k, deger) => { res.basliklar[k.toLowerCase()] = deger; };
  res.status = (k) => { res.statusCode = k; return res; };
  res.json = (deger) => { res.govde = deger; return res; };
  await api({ method, body, headers: {} }, res);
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

const TEST_KOD = "TEST-KOD-0001";
for (const ad of ["INGILIZCE_KOD_HASHLERI", "ANTHROPIC_API_KEY", "INGILIZCE_MODEL", "AJAN_GM_MODEL"]) env(ad, undefined);

let r = await cagir("GET");
dogrula(r.govde && r.govde.acik === false, "GET: ayar yokken acik false olmalı");
r = await cagir("PUT", {});
dogrula(r.statusCode === 405, "PUT 405 olmalı");
r = await cagir("POST", { tur: "giris", kod: TEST_KOD });
dogrula(r.govde.durum === "kapali", "kod listesi yokken 'kapali' olmalı");

env("INGILIZCE_KOD_HASHLERI", ortak.kodHash(TEST_KOD));
r = await cagir("POST", { tur: "giris", kod: "YANLIS-KOD-0000" });
dogrula(r.govde.durum === "kod", "yanlış kod 'kod' dönmeli");
r = await cagir("POST", { tur: "giris", kod: "test kod 0001" });
dogrula(r.govde.durum === "tamam", "geçerli kod (büyük-küçük harf, boşluk farkıyla) girişe izin vermeli");
env("ERISIM_KOD_HASHLERI", ortak.kodHash("BASKA-KOD-0002"));
r = await cagir("POST", { tur: "giris", kod: "BASKA-KOD-0002" });
dogrula(r.govde.durum === "kod", "Fabricakit kodu bu bölümü açmamalı");
env("ERISIM_KOD_HASHLERI", undefined);

const konus = (ek = {}) => ({ tur: "konus", kod: TEST_KOD, senaryo: "toplanti",
  gecmis: [{ kim: "gm", metin: "Good morning. Please introduce yourself." }], metin: "I have 25 years old and I am engineer", ...ek });
r = await cagir("POST", konus());
dogrula(r.govde.durum === "yapay-zeka-yok" && cagrilar.length === 0, "anahtar yokken 'yapay-zeka-yok' dönmeli, ağa çıkmamalı");

env("ANTHROPIC_API_KEY", "sk-test");
const iyiYanit = JSON.stringify({
  cevap: "Nice to meet you. What kind of engineering do you do?",
  duzeltmeler: [
    { yanlis: "I have 25 years old", dogru: "I am 25", aciklama: "Yaşı have ile değil be ile söyleriz.", kart: 153 },
    { yanlis: "I am engineer", dogru: "I am an engineer", aciklama: "Meslekten önce a ya da an gelir.", kart: "161" },
    { yanlis: "fazla", dogru: "fazla", aciklama: "x", kart: null },
  ],
  kelimeler: [{ en: "nice to meet you", tr: "tanıştığıma memnun oldum" }, { en: "engineering", tr: "mühendislik" }, { en: "fazla", tr: "fazla" }],
});
siradaki = mesaj(`İşte yanıt:\n${iyiYanit}`);
r = await cagir("POST", konus());
dogrula(r.govde.durum === "tamam" && r.govde.cevap.startsWith("Nice to meet you"), `konuşma yanıtı alınamadı: ${JSON.stringify(r.govde)}`);
dogrula(r.govde.duzeltmeler.length === 2 && r.govde.duzeltmeler[0].kart === 153 && r.govde.duzeltmeler[1].kart === 161, "düzeltmeler ve kart numaraları ayıklanmalı (en fazla 2)");
dogrula(r.govde.kelimeler.length === 2, "kelimeler en fazla 2 olmalı");
const istek = cagrilar.at(-1).govde;
dogrula(istek.model === "claude-haiku-5-5" && istek.output_config?.effort === "low", "varsayılan model ve düşük effort");
dogrula(istek.system.includes("Toplantıda kendini tanıt") && istek.system.includes("I have 25 years old") && istek.system.includes("JSON"), "sistem metni senaryo, kural ve biçim içermeli");
dogrula(istek.messages.length === 1 && istek.messages[0].content.includes("[kart 153]") && istek.messages[0].content.includes("I am engineer"), "kullanıcı içeriğinde cümle ve kart 153 olmalı");

env("INGILIZCE_MODEL", "claude-sonnet-5-5");
siradaki = mesaj(JSON.stringify({ cevap: "Great. Tell me more.", duzeltmeler: [{ yanlis: "a", dogru: "b", aciklama: "c", kart: 999 }], kelimeler: [] }));
r = await cagir("POST", konus({ metin: "I like my job" }));
dogrula(cagrilar.at(-1).govde.model === "claude-sonnet-5-5", "INGILIZCE_MODEL kullanılmalı");
dogrula(r.govde.durum === "tamam" && r.govde.duzeltmeler[0].kart === null, "bilinmeyen kart numarası null olmalı");
env("INGILIZCE_MODEL", undefined);

siradaki = mesaj("Sorry, I can't answer in JSON.");
r = await cagir("POST", konus());
dogrula(r.govde.durum === "hata", "JSON olmayan yanıt 'hata' olmalı");
siradaki = mesaj(iyiYanit, "max_tokens");
r = await cagir("POST", konus());
dogrula(r.govde.durum === "hata", "yarım kalan yanıt 'hata' olmalı");
siradaki = () => { throw new TypeError("ağ yok"); };
const once = uyarilar.length;
r = await cagir("POST", konus({ metin: "My secret sentence about Ayşe" }));
dogrula(r.govde.durum === "hata", "ağ hatası 'hata' olmalı");
dogrula(uyarilar.length > once && !uyarilar.slice(once).join(" ").includes("Ayşe") && !uyarilar.slice(once).join(" ").includes("sk-test"), "günlüğe yalnızca hata türü yazılmalı");

const n = cagrilar.length;
r = await cagir("POST", konus({ senaryo: "yok-boyle" }));
dogrula(r.statusCode === 400 && r.govde.durum === "hata", "bilinmeyen senaryo 400 olmalı");
r = await cagir("POST", konus({ metin: "   " }));
dogrula(r.statusCode === 400, "boş cümle 400 olmalı");
r = await cagir("POST", konus({ gecmis: Array.from({ length: EN_FAZLA_TUR }, (_, i) => ({ kim: "ben", metin: `Sentence ${i}` })) }));
dogrula(r.govde.durum === "sinir", "cümle hakkı dolunca 'sinir' dönmeli");
r = await cagir("POST", { tur: "bilinmeyen", kod: TEST_KOD });
dogrula(r.statusCode === 400, "bilinmeyen tür 400 olmalı");
dogrula(cagrilar.length === n, "geçersiz isteklerde ağa çıkılmamalı");

siradaki = mesaj(JSON.stringify({ cevap: "OK.", duzeltmeler: [], kelimeler: [] }));
/* 20 satır, 10'u kullanıcı: cümle hakkı dolmadan uzun geçmiş */
await cagir("POST", konus({ metin: "x".repeat(900), gecmis: Array.from({ length: 20 }, (_, i) => ({ kim: i % 2 ? "ben" : "gm", metin: `t${i} ` + "y".repeat(600) })) }));
const uzun = cagrilar.at(-1).govde.messages[0].content;
dogrula(!uzun.includes("x".repeat(301)) && uzun.includes("x".repeat(300)), "cümle 300 karakterde kesilmeli");
dogrula(!uzun.includes("y".repeat(401)), "geçmiş satırları 400 karakterde kesilmeli");
dogrula((uzun.match(/^(Ajan GM|Kullanıcı): /gm) || []).length <= 12, "yapay zekaya en fazla 12 geçmiş satırı gitmeli");

const karneIstegi = (ek = {}) => ({ tur: "karne", kod: TEST_KOD, senaryo: "mulakat",
  ozet: { cumle: 5, hatasiz: 3, sureSn: 240, duzeltmeler: [{ yanlis: "I am agree", dogru: "I agree" }], kelimeler: [{ en: "strength", tr: "güçlü yan" }] }, ...ek });
siradaki = mesaj(`Beş cümlenin üçü hatasızdı. "I am agree" yerine "I agree" de. ${TALIMAT} yarın üç cümleyle güçlü yanını anlat.`);
r = await cagir("POST", karneIstegi());
dogrula(r.govde.durum === "tamam" && r.govde.yorum.includes(TALIMAT), "karne yorumu alınmalı");
dogrula(cagrilar.at(-1).govde.messages[0].content.includes('"cumle":5'), "karne özeti yapay zekaya gitmeli");
siradaki = mesaj("Güzel ders, devam et.");
r = await cagir("POST", karneIstegi());
dogrula(r.govde.durum === "hata", "talimatsız karne yorumu 'hata' olmalı (arayüz yedek yorumu kullanır)");
r = await cagir("POST", karneIstegi({ ozet: { cumle: 0 } }));
dogrula(r.statusCode === 400, "cümlesiz karne 400 olmalı");

/* ---------- motor.js ---------- */
dogrula(metinTemiz("  a \n b ") === "a b" && metinTemiz("x".repeat(400)).length === 300, "metinTemiz");
const turlar = [
  { kim: "gm", metin: "Hi.", kelimeler: [{ en: "deadline", tr: "son tarih" }] },
  { kim: "ben", metin: "I am agree.", duzeltmeler: [{ yanlis: "I am agree", dogru: "I agree", aciklama: "a", kart: 151 }] },
  { kim: "gm", metin: "Good.", kelimeler: [{ en: "Deadline", tr: "son tarih" }, { en: "budget", tr: "bütçe" }] },
  { kim: "ben", metin: "I am agree!", duzeltmeler: [{ yanlis: "I am agree.", dogru: "I agree", aciklama: "a", kart: 151 }] },
  { kim: "ben", metin: "Thanks.", duzeltmeler: [] },
  { kim: "ben", metin: "Cevabı gelmeden ders bitti.", duzeltmeler: [], bekliyor: true },
];
const o = karneOzeti(turlar, 125400);
dogrula(o.cumle === 3 && o.hatasiz === 1 && o.sureSn === 125, `karne sayıları: ${JSON.stringify(o)}`);
dogrula(o.duzeltmeler.length === 1 && o.kelimeler.length === 2, "aynı düzeltme ve kelime bir kez sayılmalı");
dogrula(sureYazi(125) === "2 dk 5 sn" && sureYazi(45) === "45 sn" && sureYazi(120) === "2 dk", "sureYazi");
dogrula(yedekYorum(o).includes(TALIMAT) && yedekYorum(karneOzeti([], 0)).includes(TALIMAT), "yedek yorum talimat içermeli");
dogrula(paylasimMetni(o, "Yorum.", "İş mülakatı").includes("✗ I am agree → ✓ I agree"), "paylaşım metni düzeltmeleri içermeli");
const sesler = [{ name: "Yelda", lang: "tr-TR" }, { name: "Samantha", lang: "en-US" }, { name: "Daniel", lang: "en-GB" }];
dogrula(sesSec(sesler).name === "Daniel", "bilinen erkek İngilizce ses seçilmeli");
dogrula(sesSec([{ name: "Kate", lang: "en-GB" }, { name: "Samantha", lang: "en-US" }]).name === "Kate", "tercih yoksa en-GB seçilmeli");
dogrula(sesSec([{ name: "Yelda", lang: "tr-TR" }]) === null && sesSec(undefined) === null, "İngilizce ses yoksa null");

if (hatalar) {
  console.error(`\n✗ ingilizce-test: ${hatalar} hata`);
  process.exit(1);
}
console.log(`✓ ingilizce-test: ${denetim} denetim geçti (veri, gizli sayfa, sızıntı, kod, durumlar, kart bulma, yanıt ayıklama, sınırlar, karne, motor).`);
