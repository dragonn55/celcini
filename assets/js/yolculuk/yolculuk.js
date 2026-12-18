/* Ajan GM · Soru Yolculuğu (ES modülü). Gizli test uygulaması /ajan-gm/uygulama/: seviye seç → konu seç → görüşme → karne.
   Sayfa kabuğunu scripts/derle.py üretir: giriş ve "Ücretsiz başla" ([data-yk-ekran="giris"], [data-yk-basla]), seviye listesi
   ([data-yk-ekran="seviye"]; düğmelerde data-yk-seviye, data-ad, data-kisa, data-rahat), konu listesi ([data-yk-ekran="konular"];
   düğmelerde data-yk-konu, data-ad, data-tr ve data-ilk: her seviyenin ilk sorusu { en, basit, tr, ipucu }, JSON; seçili seviye
   [data-yk-secili-seviye], değiştirme [data-yk-seviye-degistir]) ve uygulama kökü ([data-yk-uygulama]: data-api,
   data-portre-webp, data-portre-png; konuşan kafa data-kafa; PDF resimleri
   data-pdf-portre, data-pdf-logo). Bu modül görüşmeyi ve karneyi kurar:
   - Seviye yalnızca bu sekmenin belleğinde durur; her istekte sunucuya gider (sorular, uyum ve karne seviyeye göre).
   - Ajan GM her soruyu sesli sorar (speechSynthesis). Konuşma sırasında düzeltme yok; analiz karnede gelir.
   - Görüşme karesinde konuşan kafa (kafa.js; yollar kökün data-kafa alanında): Ajan GM konuşurken ağzı söylediğine göre oynar.
     data-kafa yoksa durağan portre gösterilir. İyi cevaptan sonra bir an sevinir.
   - Mikrofon: dokun, konuş, bitirince yeniden dokun. Ses tanıma Deepgram'la (./deepgram.js; konuşurken yazı akar); Deepgram'a
     ulaşılamazsa tarayıcının kendi tanıyıcısıyla. Dinleme kendiliğinden biterse cevap gönderilmez, taslak kalır; sen devam
     edersin ya da Gönder'e basarsın. Düşünmek için durunca sözün kesilmez.
   - "Anlamadım": ilk dokunuş soruyu daha basit İngilizceyle yavaşça yeniden sorar, ikincisi Türkçesini ve cevaba başlama
     kalıbını ("Şöyle başlayabilirsin") gösterir. Sesle "Can you repeat that?" demek de aynı yardımı açar (api/yolculuk.js
     yardım isteğini tanır).
   - Kapat: dinlemeyi ve sesi keser; en az bir cevap varsa karneye geçer.
   - Karne seviyeye göredir: gerçek ölçüler (farklı kelime, cevap başına kelime, bağlaçlar), yapay zekanın seviyeye göre
     değerlendirmesi ve gerekirse bir üst ya da alt seviye önerisi. Kelimeler geçtikleri soruya göre gruplu, soruda vurgulu.
   - "PDF olarak indir": PDF tarayıcıda üretilir (./karne-pdf.js, pdfmake); yazdırma penceresi açılmaz. Önceden hazırlanır,
     dokununca dosya doğrudan iner.
   API: POST {api} { tur: "konus" | "karne", seviye, ... } (api/yolculuk.js; kod yok, sunucu frenler).
   Konuşma yalnızca bu sekmenin belleğinde durur; sunucu da saklamaz. Satır içi style yazılmaz (CSP). */
import { h, temizle } from "/fabricakit/js/arayuz/dom.js";
import { BASAMAK, EN_UZUN_CEVAP, DEGERLENDIRME_AD, DURUM_AD, metinTemiz, sureYazi, sesSec, canliMetin, kisalmasin, dinlemeMetni, baglamKokleri, secenekSec, karneOzeti, farkliKelime, baglaclar,
  seviyeOnerisi, sonrakiKonuSec, sesliMetin, yedekYorum, saatYazi, kelimeGruplari, vurguParcalari } from "./motor.js";
import { konusanKafa } from "./kafa.js";
import { DeepgramTanima, deepgramDestekli, deepgramEksik } from "./deepgram.js";

const SVG = "http://www.w3.org/2000/svg";
/* Lucide çizgi ikonları (ISC lisansı); kapat: Feather phone-off (MIT) */
const IKON = {
  mik: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  gonder: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  ses: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  sessiz: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  yardim: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  kapat: '<path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" x2="2" y1="2" y2="22"/>',
  klavye: '<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
  geri: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  tekrar: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  ok: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  ampul: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  indir: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
};
function ikon(ad, sinif = "ikon") {
  const s = document.createElementNS(SVG, "svg");
  s.setAttribute("class", sinif);
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  s.innerHTML = IKON[ad];
  return s;
}

const MESAJ = {
  sinir: "Kısa sürede çok fazla istek geldi. Birkaç dakika sonra tekrar dene.",
  "yapay-zeka-yok": "Ajan GM şu an konuşamıyor: test ayarı henüz tamamlanmadı.",
  hata: "Bağlantı kurulamadı. Cevabın duruyor; Gönder'e dokunup tekrar dene.",
};
const MIK_HATA = {
  "not-allowed": "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver ya da yazarak cevap ver.",
  "service-not-allowed": "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver ya da yazarak cevap ver.",
  "audio-capture": "Mikrofon bulunamadı. Yazarak cevap verebilirsin.",
  network: "Ses tanıma için internet bağlantısı gerekiyor. Yazarak da cevap verebilirsin.",
  "language-not-supported": "Bu tarayıcı İngilizce ses tanımayı desteklemiyor. Yazarak cevap ver.",
};

const durumYazP = (p, m) => { if (!p) return; p.textContent = m || ""; p.hidden = !m; };
const dalga = (sinif) => h("span", { sinif: `yk-dalga ${sinif}`, "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"), h("i"));

const kok = document.querySelector("[data-yk-uygulama]");
if (kok) kur(kok);

function kur(kok) {
  const api = kok.dataset.api || "/api/yolculuk/";
  const portreYolu = { webp: kok.dataset.portreWebp, png: kok.dataset.portrePng };
  let kafaYollari = null; /* konuşan kafa: { taban, agizlar: [6 yol] } */
  try { kafaYollari = JSON.parse(kok.dataset.kafa || "null"); } catch { kafaYollari = null; }
  if (!kafaYollari || typeof kafaYollari.taban !== "string" || !Array.isArray(kafaYollari.agizlar) || kafaYollari.agizlar.length !== 6) kafaYollari = null;
  const girisEkrani = document.querySelector('[data-yk-ekran="giris"]');
  const seviyeEkrani = document.querySelector('[data-yk-ekran="seviye"]');
  const konuEkrani = document.querySelector('[data-yk-ekran="konular"]');
  const baslaDugme = document.querySelector("[data-yk-basla]");
  const seviyeYazi = document.querySelector("[data-yk-secili-seviye]");
  const seviyeDugmeleri = [...document.querySelectorAll("[data-yk-seviye]")];
  const SEVIYELER = seviyeDugmeleri.map((d) => ({ kod: d.dataset.ykSeviye, ad: d.dataset.ad || "", kisa: Number(d.dataset.kisa) || 0, rahat: Number(d.dataset.rahat) || 0 }));
  const Tanima = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  /* Ses tanıma önce Deepgram'la; sunucuda anahtarı yoksa ya da bağlanılamazsa bu sayfada tarayıcının tanıyıcısına (Tanima)
     geçilir. Tarayıcının tanıyıcısı yoksa Deepgram yalnızca anahtar yokken bırakılır (bağlantı hatasında yeniden denenir). */
  let dgKapali = !deepgramDestekli();
  const mikVar = () => !dgKapali || !!Tanima;
  const dokunusSurer = () => !!(navigator.userActivation && navigator.userActivation.isActive);
  /* Adreste ?tani varsa (cihazda deneme) durum satırının altında hangi ses tanımanın çalıştığı ve Deepgram'ın adımları ya da
     hata nedeni yazar; yoksa hiçbir şey görünmez */
  const TANI = new URLSearchParams(window.location.search).has("tani");
  let dgSon = ""; /* Deepgram'ın son hata nedeni (yalnızca ?tani satırı için) */
  const sentez = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window ? window.speechSynthesis : null;

  let sesAcik = true;
  let secilenSes = null;
  let seviye = null;    /* seçilen seviye: { kod, ad, kisa, rahat } (yalnızca bellekte) */
  let o = null;         /* oturum: { konu, seviye, baslangic, basamak, soru, yardim, gecmis (takip cevabında takip: true), yardimli, takip (sorulan takip sayısı), takipte (şimdiki soru takip sorusu), taslak, canli, bekliyor, son, bitti, saat, ozet, karne, kelimeler, analizde (karneIstekte || kelimeIstekte),
                           tarih, surum (karne içeriği her değiştiğinde artar), pdf: { surum, url, ad, veri }, pdfSoz } */
  let dinleyici = null; /* çalışan tanıyıcı (DeepgramTanima ya da tarayıcının SpeechRecognition'ı) */
  let el = {};          /* ekrandaki elemanlar */

  /* ---------- ses ---------- */
  if (sentez) {
    const sesleriYukle = () => { try { secilenSes = sesSec(sentez.getVoices()); } catch { secilenSes = null; } };
    sesleriYukle();
    if (typeof sentez.addEventListener === "function") sentez.addEventListener("voiceschanged", sesleriYukle);
  }
  /* Avatarın durumları (yolculuk.css): konuşurken yk-konusuyor, dinlerken yk-kare-dinliyor, beklerken .yk-bekle (görüşme
     kökünde), iyi cevaptan sonra kısa süre yk-kare-sevindi */
  function konusuyor(evet) {
    if (el.kare) el.kare.classList.toggle("yk-konusuyor", evet);
  }
  let sevincZamani = 0;
  let sevincAni = 0;
  function sevindi() {
    if (!el.kare) return;
    sesiKes(); /* süren konuşma (beklerken "tekrar dinle") gülmenin üstüne binmesin: yeni soru birazdan okunur */
    window.clearTimeout(sevincZamani);
    el.kare.classList.remove("yk-kare-sevindi");
    void el.kare.offsetWidth; /* animasyon baştan başlasın */
    el.kare.classList.add("yk-kare-sevindi");
    sevincAni = Date.now();
    if (el.kafa) el.kafa.sus(); /* sevinirken ağız kapalı; konuşma başlayınca yeniden oynar */
    sevincZamani = window.setTimeout(() => {
      if (!el.kare) return;
      el.kare.classList.remove("yk-kare-sevindi");
    }, 1300);
  }
  const hareketAz = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);


  /* Üst çubuk sayfa kayınca zemin ve gölge alır (yapışık durur, altındaki içerik okunur kalır) */
  window.addEventListener("scroll", () => { if (el.ustCubuk) el.ustCubuk.classList.toggle("yk-yapisik", window.scrollY > 4); }, { passive: true });
  /* zorla: karnedeki dinle düğmesi gibi açık bir istek; görüşmede ses kapatılmış olsa da okur. İyi cevaptan hemen sonra
     Ajan GM önce güler (sevindi), konuşmaya SEVINC_BEKLE ms sonra başlar. */
  const SEVINC_BEKLE = 500;
  let sesZamani = 0;
  let soz = null; /* çalan konuşma: eskisinin geç gelen olayları yenisini kesmesin */
  function seslendir(metin, hiz = 0.95, zorla = false) {
    if (!sentez || (!sesAcik && !zorla) || !metin) return;
    window.clearTimeout(sesZamani);
    const bekle = sevincAni + SEVINC_BEKLE - Date.now();
    if (bekle > 0) { sesZamani = window.setTimeout(() => seslendir(metin, hiz, zorla), bekle); return; }
    try {
      sentez.cancel();
      const u = new SpeechSynthesisUtterance(metin);
      soz = u;
      u.lang = secilenSes ? secilenSes.lang : "en-US";
      if (secilenSes) u.voice = secilenSes;
      u.rate = hiz;
      const kafa = el.kafa || null;
      const plan = kafa ? kafa.plan(metin, hiz) : null;
      u.onstart = () => { if (soz !== u) return; konusuyor(true); if (kafa) kafa.basla(plan); };
      u.onboundary = (ev) => { if (soz === u && kafa) kafa.sinir(plan, ev); };
      u.onend = () => { if (soz !== u) return; soz = null; konusuyor(false); if (kafa) kafa.bitir(plan); };
      u.onerror = u.onend;
      sentez.speak(u);
    } catch { soz = null; konusuyor(false); }
  }
  function sesiKes() {
    window.clearTimeout(sesZamani);
    soz = null;
    try { if (sentez) sentez.cancel(); } catch { /* yok */ }
    konusuyor(false);
    if (el.kafa) el.kafa.sus();
  }
  function sesDegistir() {
    sesAcik = !sesAcik;
    if (!sesAcik) sesiKes();
    el.sesDugme.setAttribute("aria-pressed", String(sesAcik));
    temizle(el.sesDugme).append(ikon(sesAcik ? "ses" : "sessiz"));
  }

  /* Ağ askıda kalırsa 65 sn'de vazgeçilir (sunucu en geç 60 sn'de yanıtlar): yükleniyor yazısı yerine "Tekrar dene" çıkar */
  async function istek(veri, sure = 65000) {
    try {
      const signal = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(sure) : undefined;
      const y = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(veri), signal });
      if (y.status === 429) return { durum: "sinir" };
      if (!y.ok) return { durum: "hata" };
      return await y.json();
    } catch {
      return { durum: "hata" };
    }
  }
  /* Deepgram geçici anahtarı (deepgram.js her dinlemede ister); gecikirse tarayıcının tanıyıcısına geçilir */
  const sesAnahtari = () => istek({ tur: "ses" }, 8000);

  function portre(sinif) {
    return h("picture", { sinif: `yk-portre ${sinif}` },
      h("source", { type: "image/webp", srcset: portreYolu.webp }),
      h("img", { src: portreYolu.png, alt: "", width: "512", height: "512", decoding: "async" }));
  }
  const durumYaz = (m) => { if (el.durum) el.durum.textContent = m || ""; };

  /* ---------- giriş, seviye ve konular ---------- */
  if (baslaDugme) baslaDugme.addEventListener("click", seviyeleriGoster);
  const degistirDugme = document.querySelector("[data-yk-seviye-degistir]");
  if (degistirDugme) degistirDugme.addEventListener("click", seviyeleriGoster);

  seviyeDugmeleri.forEach((d, i) => d.addEventListener("click", () => { seviye = SEVIYELER[i]; konulariGoster(); }));

  /* Konular sayfadaki sırasıyla: { id, ad, tr, ilk: { A1: { en, basit, tr, ipucu }, … } }; karnedeki "Sonraki ders" de buradan başlar */
  const KONULAR = new Map();
  for (const d of document.querySelectorAll("[data-yk-konu]")) {
    let ilk = {};
    try { ilk = JSON.parse(d.dataset.ilk || "{}") || {}; } catch { ilk = {}; }
    /* Konunun rengi (yk-renk-<ad>) ve ikonu: görüşme ve karne konunun rengini alır, şeritte ikonu görünür */
    const renk = ([...d.classList].find((c) => c.startsWith("yk-renk-")) || "").slice(8);
    const konu = { id: d.dataset.ykKonu, ad: d.dataset.ad || "", tr: d.dataset.tr || "", renk, ikon: d.querySelector(".yk-konu-ikon svg"), ilk };
    KONULAR.set(konu.id, konu);
    d.addEventListener("click", () => konuBaslat(konu.id));
  }
  function konuBaslat(id) {
    const k = KONULAR.get(id);
    if (!k) return;
    if (!seviye) { seviyeleriGoster(); return; }
    const s = k.ilk[seviye.kod] || {};
    basla({ id: k.id, ad: k.ad, tr: k.tr, renk: k.renk, ikon: k.ikon, soru: { en: s.en || "", basit: s.basit || "", tr: s.tr || "", ipucu: s.ipucu || "" } });
  }

  /* Konunun rengi görüşme ve karnede bütün sahneye yayılır: kök bölüme (.yk) yk-temali ve yk-renk-<ad> sınıfı (yolculuk.css) */
  const sahne = kok.closest(".yk");
  function temaKur(renk) {
    if (!sahne) return;
    for (const c of [...sahne.classList]) if (c === "yk-temali" || c.startsWith("yk-renk-")) sahne.classList.remove(c);
    if (renk) sahne.classList.add("yk-temali", `yk-renk-${renk}`);
  }
  function konuIkonu(sinif) {
    const svg = o && o.konu.ikon ? o.konu.ikon.cloneNode(true) : null;
    return svg ? h("span", { sinif, "aria-hidden": "true" }, svg) : null;
  }

  /* Tek ekran görünür: giriş, seviye, konular ya da uygulama (görüşme/karne) */
  function ekranAc(ekran) {
    oturumuDurdur();
    pdfBirak();
    o = null;
    el = {};
    temaKur("");
    temizle(kok);
    kok.hidden = true;
    for (const x of [girisEkrani, seviyeEkrani, konuEkrani]) if (x) x.hidden = x !== ekran;
    window.scrollTo({ top: 0, behavior: "auto" });
    const baslik = ekran && ekran.querySelector("h2");
    if (baslik) baslik.focus({ preventScroll: true });
  }

  function seviyeleriGoster() {
    for (const d of seviyeDugmeleri) d.setAttribute("aria-pressed", String(!!seviye && d.dataset.ykSeviye === seviye.kod));
    ekranAc(seviyeEkrani);
  }

  function konulariGoster() {
    if (!seviye) { seviyeleriGoster(); return; }
    if (seviyeYazi) seviyeYazi.textContent = `${seviye.kod} · ${seviye.ad}`;
    ekranAc(konuEkrani);
  }

  /* ---------- görüşme ---------- */
  function basla(k) {
    if (!k.id || !k.soru.en || !seviye) return;
    pdfBirak();
    o = { konu: k, seviye, baslangic: Date.now(), basamak: 0, soru: k.soru, yardim: 0, gecmis: [], yardimli: [], takip: 0, takipte: false, taslak: "", canli: "",
          bekliyor: false, son: false, bitti: false, saat: 0, ozet: null, karne: null, analizde: false };
    konuEkrani.hidden = true;
    temaKur(k.renk);
    kok.hidden = false;
    gorusmeKur();
    window.scrollTo({ top: 0, behavior: "auto" });
    soruGoster(k.soru, ""); /* dokunuşun içinde seslendirilir: iOS sesi ancak böyle açar */
    o.saat = window.setInterval(saatiYaz, 1000);
    (el.mik.disabled ? el.girdi : el.mik).focus({ preventScroll: true });
  }

  function gorusmeKur() {
    temizle(kok);
    const saat = h("time", { sinif: "yk-saat" }, "00:00");
    const adim = h("span", {});
    const noktalar = h("ol", { sinif: "yk-ilerleme", "aria-hidden": "true" }, Array.from({ length: BASAMAK }, () => h("li")));
    const sesDugme = h("button", { sinif: "yk-ikon-dugme", type: "button", "aria-pressed": String(sesAcik), "aria-label": "Ajan GM'in sesi", on: { click: sesDegistir } },
      ikon(sesAcik ? "ses" : "sessiz"));
    const kafa = kafaYollari ? konusanKafa(kafaYollari) : null;
    const kare = h("figure", { sinif: "yk-kare" }, kafa ? kafa.el : portre("yk-kare-portre"),
      h("span", { sinif: "yk-dusunce", "aria-hidden": "true" }, h("i"), h("i"), h("i")),
      h("figcaption", {}, h("span", { sinif: "yk-kare-ad" }, "Ajan GM"), dalga("yk-dalga-gm"), sesDugme));
    const dinle = h("button", { sinif: "yk-dinle", type: "button", "aria-label": "Soruyu tekrar dinle", on: { click: () => { if (o) seslendir(o.soru.en); } } }, ikon("ses"));
    const tepki = h("p", { sinif: "yk-tepki", lang: "en", hidden: true });
    const soru = h("p", { sinif: "yk-soru", lang: "en" });
    const basitMetin = h("span", { lang: "en" });
    const basit = h("p", { sinif: "yk-basit", hidden: true }, h("span", {}, "Daha basit"), basitMetin);
    const trMetin = h("span", {});
    const tr = h("p", { sinif: "yk-tr", hidden: true }, h("span", {}, "Türkçesi"), trMetin);
    const ipucuMetin = h("span", { lang: "en" });
    const ipucu = h("p", { sinif: "yk-ipucu", id: "yk-ipucu", tabindex: "-1", hidden: true }, h("span", {}, "Şöyle başlayabilirsin"), ipucuMetin);
    const ipucuDugme = h("button", { sinif: "yk-ipucu-dugme", type: "button", hidden: true, "aria-controls": "yk-ipucu", "aria-expanded": "false",
      on: { click: ipucuGoster } }, ikon("ampul"), "Nasıl başlarım?");
    const kart = h("section", { sinif: "yk-soru-kart", "aria-live": "polite", "aria-label": "Ajan GM'in sorusu" },
      h("div", { sinif: "yk-soru-bas" }, h("span", {}, "Ajan GM"), dinle), tepki, soru, ipucuDugme, basit, tr, ipucu);
    const senMetin = h("p", { sinif: "yk-sen-metin", lang: "en" });
    const gonderTaslak = h("button", { sinif: "yk-dugme yk-dugme-kucuk", type: "button", hidden: true, on: { click: taslakGonder } }, ikon("gonder"), "Gönder");
    const sen = h("section", { sinif: "yk-sen", hidden: true, "aria-label": "Senin cevabın" },
      h("p", { sinif: "yk-sen-bas" }, h("span", {}, "Sen"), dalga("yk-dalga-sen")), senMetin, gonderTaslak);
    const durum = h("p", { sinif: "yk-durum-satir", role: "status" });
    const yardimEtiket = h("span", {}, "Anlamadım");
    const yardim = h("button", { sinif: "yk-yardim", type: "button", on: { click: yardimEt } }, ikon("yardim"), yardimEtiket);
    const mik = h("button", { sinif: "yk-mik", type: "button", "aria-label": "Konuşmaya başla", disabled: !mikVar(), on: { click: mikrofon } }, ikon("mik", "ikon yk-mik-ikon"));
    const kapat = h("button", { sinif: "yk-kapat", type: "button", on: { click: kapatDokun } }, ikon("kapat"), h("span", {}, "Kapat"));
    const girdi = h("input", { type: "text", sinif: "yk-girdi", maxlength: String(EN_UZUN_CEVAP), lang: "en", autocomplete: "off",
      autocapitalize: "sentences", enterkeyhint: "send", "aria-label": "İngilizce cevabın", placeholder: "Cevabını İngilizce yaz…" });
    const gonderDugme = h("button", { sinif: "yk-ikon-dugme yk-gonder", type: "submit", "aria-label": "Gönder" }, ikon("gonder"));
    const yaz = h("form", { sinif: "yk-yaz", id: "yk-yaz", hidden: true,
      on: { submit: (ev) => { ev.preventDefault(); const m = girdi.value; girdi.value = ""; gonder(m); } } }, girdi, gonderDugme);
    const klavyeDugme = h("button", { sinif: "yk-klavye-dugme", type: "button", "aria-expanded": "false", "aria-controls": "yk-yaz", on: { click: klavyeAc } },
      ikon("klavye"), h("span", {}, "Yazarak cevap ver"));
    const karneDugme = h("button", { sinif: "yk-dugme yk-karne-dugme", type: "button", hidden: true, on: { click: karneAc } }, "Karneni al", ikon("ok"));
    const kontrol = h("div", { sinif: "yk-kontrol" }, yardim, mik, kapat);
    const klavye = h("div", { sinif: "yk-klavye" }, klavyeDugme, yaz);
    const ustCubuk = h("div", { sinif: "yk-ust-cubuk" },
      h("header", { sinif: "yk-ust" },
        h("p", { sinif: "yk-canli" }, h("span", { sinif: "yk-nokta", "aria-hidden": "true" }), h("span", {}, "Canlı"), saat),
        h("p", { sinif: "yk-adim" }, h("span", { sinif: "yk-seviye-cip", title: o.seviye.ad }, o.seviye.kod), adim)),
      noktalar);
    const tani = TANI ? h("p", { sinif: "yk-durum-satir" }) : null;
    const alt = h("div", { sinif: "yk-alt" }, durum, tani, kontrol, karneDugme, klavye);
    const gorusme = h("div", { sinif: "yk-gorusme" }, ustCubuk,
      h("div", { sinif: "yk-konu-serit" }, konuIkonu("yk-serit-ikon"),
        h("p", {}, h("strong", {}, o.konu.tr || o.konu.ad), o.konu.tr ? h("span", { lang: "en" }, o.konu.ad) : null)),
      kare, kart, sen, alt);
    kok.append(gorusme);
    el = { gorusme, ustCubuk, alt, saat, adim, noktalar, kare, tepki, soru, basit, basitMetin, tr, trMetin, ipucu, ipucuMetin, ipucuDugme, sen, senMetin, gonderTaslak, durum,
           yardim, yardimEtiket, mik, kapat, girdi, gonderDugme, yaz, klavyeDugme, klavye, karneDugme, kontrol, sesDugme, kafa, tani };
    if (!mikVar()) sesliCevapYok();
    taniYaz(dgKapali ? `tarayıcının tanıyıcısı (Deepgram için eksik: ${deepgramEksik() || "-"})` : "Deepgram hazır");
  }
  function taniYaz(m) { if (el.tani) el.tani.textContent = `Ses tanıma: ${m}`; }
  /* Bu tarayıcıda ses tanıma yok (ne Deepgram ne tarayıcının tanıyıcısı): mikrofon kapanır, yazarak cevap verilir */
  function sesliCevapYok() {
    el.mik.disabled = true;
    if (el.yaz.hidden) klavyeAc();
    durumYaz("Bu tarayıcı sesli cevabı desteklemiyor; yazarak cevap ver. Telefonda Chrome ya da Safari'de mikrofon çalışır.");
  }

  function saatiYaz() { if (o && el.saat) el.saat.textContent = saatYazi((Date.now() - o.baslangic) / 1000); }
  function oturumuDurdur() {
    if (o && o.saat) { window.clearInterval(o.saat); o.saat = 0; }
    dinlemeyiKes();
    sesiKes();
  }

  function ilerlemeYaz() {
    el.adim.textContent = `Soru ${Math.min(o.basamak + 1, BASAMAK)}/${BASAMAK}${o.takipte && !o.son ? " · takip" : ""}`;
    [...el.noktalar.children].forEach((li, i) => { li.className = i < o.basamak ? "yk-tamam" : i === o.basamak ? "yk-simdi" : ""; });
  }

  function soruGoster(soru, tepki) {
    o.soru = soru;
    o.yardim = 0;
    el.tepki.textContent = tepki || "";
    el.tepki.hidden = !tepki;
    el.soru.textContent = soru.en;
    el.basitMetin.textContent = soru.basit || soru.en;
    el.trMetin.textContent = soru.tr || "";
    el.ipucuMetin.textContent = soru.ipucu || "";
    el.basit.hidden = true;
    el.tr.hidden = true;
    el.ipucu.hidden = true;
    yardimDugmesi();
    ipucuDugmesi();
    sikistir();
    ilerlemeYaz();
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: hareketAz ? "auto" : "smooth" });
    seslendir(tepki ? `${tepki} ${soru.en}` : soru.en);
  }

  /* Telefonda ipuçlarından biri açıkken avatar küçülüp tek satıra iner (yolculuk.css .yk-ipuclu): soru, ipuçları ve alttaki
     düğmeler aynı ekrana sığar, üst çubuk kaymaz */
  function sikistir() {
    const acik = !el.basit.hidden || !el.tr.hidden || !el.ipucu.hidden;
    el.gorusme.classList.toggle("yk-ipuclu", acik);
    el.gorusme.classList.toggle("yk-yardimli", acik); /* geniş ekranda kafa küçülür (yolculuk.css) */
  }

  /* "Nasıl başlarım?": cevaba başlama kalıbı (Türkçeye geçmeden). Anlamadım sayılmaz: karnedeki yardım ve seviye önerisi değişmez */
  function ipucuDugmesi() {
    const var_ = !!(o && o.soru && o.soru.ipucu) && !o.son && !o.bitti;
    el.ipucuDugme.hidden = !var_ || !el.ipucu.hidden;
    el.ipucuDugme.disabled = !!(o && o.bekliyor);
    el.ipucuDugme.setAttribute("aria-expanded", String(!el.ipucu.hidden));
  }
  function ipucuGoster() {
    if (!o || o.bekliyor || o.son || o.bitti || !o.soru.ipucu) return;
    /* Düğme açılınca gizlenir: odağı ondaysa açılan karta geçer (klavye ve ekran okuyucu yolunu kaybetmesin) */
    const odakta = document.activeElement === el.ipucuDugme;
    el.ipucu.hidden = false;
    ipucuDugmesi();
    sikistir();
    if (odakta) el.ipucu.focus({ preventScroll: true });
    gorunurYap(el.ipucu);
    durumYaz("Cümleye böyle başla, gerisini sen tamamla.");
  }

  function yardimDugmesi() {
    el.yardimEtiket.textContent = o.yardim === 0 ? "Anlamadım" : "Türkçesi";
    el.yardim.disabled = o.bekliyor || o.son || o.bitti || o.yardim >= 2 || (o.yardim === 1 && !o.soru.tr);
  }

  /* 1. dokunuş: daha basit İngilizce, yavaş; 2. dokunuş: Türkçesi ve cevaba başlama kalıbı (yazıyla; tarayıcının Türkçe sesi
     Ajan GM'in sesi değil) */
  function yardimEt() {
    if (!o || o.bekliyor || o.son || o.bitti) return;
    if (dinleyici) { dinlemeyiKes(); taslakYaz(o.taslak); }
    if (o.yardim === 0) {
      o.yardim = 1;
      /* Bu soruda bilinmeyen kelime var: karnedeki "Öğrenmen gereken kelimeler" önce bu sorudan seçilir */
      if (!o.yardimli.includes(o.soru.en)) o.yardimli.push(o.soru.en);
      el.basit.hidden = false;
      sikistir();
      gorunurYap(el.basit);
      seslendir(o.soru.basit || o.soru.en, 0.8);
      durumYaz("Ajan GM soruyu daha basit sordu. Yine anlamazsan Türkçesi'ne dokun.");
    } else if (o.yardim === 1 && o.soru.tr) {
      o.yardim = 2;
      el.tr.hidden = false;
      el.ipucu.hidden = !o.soru.ipucu;
      ipucuDugmesi();
      sikistir();
      gorunurYap(o.soru.ipucu ? el.ipucu : el.tr);
      durumYaz(o.soru.ipucu ? "Türkçesi ve cevaba başlangıç kartta. Şimdi İngilizce cevap ver; kısa olabilir." : "Türkçesi kartta. Şimdi İngilizce cevap ver; kısa olabilir.");
    }
    yardimDugmesi();
  }

  function kilitle(evet) {
    o.bekliyor = evet;
    for (const x of [el.mik, el.girdi, el.gonderDugme, el.gonderTaslak]) if (x) x.disabled = evet || (x === el.mik && !mikVar());
    el.gorusme.classList.toggle("yk-bekle", evet);
    yardimDugmesi();
    ipucuDugmesi();
  }

  /* Cevap taslağı: dinlerken canlı yazılır; tarayıcı dinlemeyi keserse Gönder düğmesiyle kalır */
  function taslakYaz(metin) {
    el.sen.hidden = !metin && !dinleyici;
    el.senMetin.textContent = metin || "";
    el.gonderTaslak.hidden = !metin || !!dinleyici || o.bekliyor;
    gorunurYap(el.sen);
  }
  /* Telefonda yeni açılan parça (taslak, daha basit soru, Türkçesi) alttaki yapışkan çubuğun altında kalmasın: scrollIntoView
     yapışkan çubuğu hesaba katmadığı için parçanın alt kenarı çubuğun üst kenarının üstüne elle getirilir; üst kenarı ekrandan
     taşmaz (uzun parçada başı görünür kalır) */
  function gorunurYap(x) {
    if (!x || x.hidden) return;
    const kutu = x.getBoundingClientRect();
    const altSinir = el.alt ? el.alt.getBoundingClientRect().top - 12 : window.innerHeight - 12;
    const kaydir = Math.min(kutu.bottom - altSinir, kutu.top - 12);
    if (kaydir > 0) window.scrollBy({ top: kaydir, behavior: "auto" });
  }
  function taslakGonder() {
    if (!o) return;
    const m = o.taslak;
    o.taslak = "";
    gonder(m);
  }

  async function gonder(ham) {
    if (!o || o.bekliyor || o.son || o.bitti) return;
    const metin = metinTemiz(ham, EN_UZUN_CEVAP);
    if (!metin) return;
    dinlemeyiKes();
    sesiKes();
    o.taslak = "";
    kilitle(true);
    taslakYaz(metin);
    durumYaz("Ajan GM dinledi, düşünüyor…");
    const basamak = o.basamak;
    const oturum = o;
    const govdesi = { tur: "konus", konu: o.konu.id, seviye: o.seviye.kod, basamak, yardim: o.yardim, gecmis: o.gecmis, soru: o.soru.en, metin,
      takip: o.takip, takipte: o.takipte };
    let c = await istek(govdesi);
    /* Geçici hata (ağ kopması, yeni yayından sonraki ilk yavaş açılış, yapay zekanın gecikmesi): kullanıcı Gönder'e basmadan
       bir kez kendiliğinden yeniden denenir; ikincisi de olmazsa cevap taslakta kalır */
    if (c.durum === "hata" && o === oturum && !o.bitti && o.basamak === basamak) {
      durumYaz("Bağlantı yavaşladı, bir kez daha deniyorum…");
      await new Promise((t) => window.setTimeout(t, 1200));
      if (o === oturum && !o.bitti && o.basamak === basamak) c = await istek(govdesi);
    }
    if (o !== oturum || o.bitti || o.basamak !== basamak) return; /* bu arada ders kapandı */
    kilitle(false);
    if (c.durum === "tamam" && c.yardim === true) {
      taslakYaz("");
      if (o.yardim < 2) yardimEt();
      else durumYaz("Sorunun Türkçesi kartta. Bildiğin kadarıyla İngilizce cevap ver ya da Kapat'a dokun.");
      return;
    }
    const tamam = c.durum === "tamam" && typeof c.tepki === "string" && c.tepki
      && (c.son || (c.soru && typeof c.soru.en === "string" && c.soru.en));
    if (tamam) {
      o.gecmis.push(o.takipte ? { soru: o.soru.en, cevap: metin, takip: true } : { soru: o.soru.en, cevap: metin });
      taslakYaz("");
      durumYaz("");
      const yeni = c.soru ? { en: c.soru.en, basit: c.soru.basit || c.soru.en, tr: c.soru.tr || "", ipucu: typeof c.soru.ipucu === "string" ? c.soru.ipucu : "" } : null;
      /* Takip: kısa cevaptan sonra Ajan GM aynı soruda cevabı açmasını ister; basamak ilerlemez, sevinç yok */
      if (c.takip === true && !c.son && yeni) {
        o.takip += 1;
        o.takipte = true;
        soruGoster(yeni, c.tepki);
        return;
      }
      o.takipte = false;
      o.basamak += 1;
      sevindi();
      if (c.son || o.basamak >= BASAMAK) { bitisGoster(c.tepki); return; }
      soruGoster(yeni, c.tepki);
      return;
    }
    /* Başarısız: cevap taslakta kalır, Gönder ile yeniden denenir */
    o.taslak = metin;
    taslakYaz(metin);
    durumYaz(MESAJ[c.durum] || MESAJ.hata);
  }

  function bitisGoster(tepki) {
    o.son = true;
    o.soru = { en: tepki, basit: tepki, tr: "", ipucu: "" };
    el.gorusme.classList.add("yk-tamamlandi");
    ilerlemeYaz();
    el.adim.textContent = "Yolculuk tamam";
    el.tepki.hidden = true;
    el.soru.textContent = tepki;
    el.basit.hidden = true;
    el.tr.hidden = true;
    el.ipucu.hidden = true;
    ipucuDugmesi();
    sikistir();
    el.kontrol.hidden = true;
    el.klavye.hidden = true;
    el.karneDugme.hidden = false;
    if (o.saat) { window.clearInterval(o.saat); o.saat = 0; }
    seslendir(tepki);
    el.karneDugme.focus({ preventScroll: true });
  }

  function kapatDokun() {
    if (!o || o.bitti) return;
    if (!o.gecmis.length) { konulariGoster(); return; }
    karneAc();
  }

  /* ---------- mikrofon ---------- */
  function mikDurumu(acik) {
    if (!el.mik) return;
    el.mik.classList.toggle("yk-mik-acik", acik);
    el.mik.setAttribute("aria-label", acik ? "Bitirdim, gönder" : "Konuşmaya başla");
    el.sen.classList.toggle("yk-dinliyor", acik);
    if (el.kare) el.kare.classList.toggle("yk-kare-dinliyor", acik);
  }

  /* "Bitirdim"e dokununca dinleme BITIS_PAYI ms daha sürer: kullanıcı son kelimeyi söylerken dokunur, tanıyıcı o kelimeyi
     henüz yazıya geçirmemiş olabilir ("comedy movies" yerine "comedy"). İkinci dokunuş hemen bitirir. */
  const BITIS_PAYI = 700;
  let bitisZamani = 0;
  function mikrofon() {
    if (!mikVar() || !o || o.bitti || o.son) return;
    if (dinleyici) {
      const r = dinleyici;
      if (o.bitirIstendi) { window.clearTimeout(bitisZamani); try { r.stop(); } catch { /* zaten durdu */ } return; }
      o.bitirIstendi = true;
      durumYaz("Son sözlerini alıyorum…");
      bitisZamani = window.setTimeout(() => { if (dinleyici === r) { try { r.stop(); } catch { /* zaten durdu */ } } }, BITIS_PAYI);
      return;
    }
    if (o.bekliyor) return;
    sesiKes();
    let r;
    try { r = dgKapali ? new Tanima() : new DeepgramTanima(sesAnahtari); } catch { durumYaz("Mikrofon başlatılamadı. Yazarak cevap verebilirsin."); return; }
    if (TANI) {
      if (dgKapali) taniYaz(`tarayıcının tanıyıcısı dinliyor${dgSon ? ` · Deepgram: ${dgSon}` : ""}`);
      else r.onbilgi = (m) => taniYaz(`Deepgram · ${m}`);
    }
    const onceki = o.taslak; /* tarayıcı daha önce kestiyse kalan taslak: üstüne devam edilir */
    let kesin = [];
    let ara = ""; /* son olaydaki kesinleşmemiş parça: dinleme onu kesinleştirmeden biterse o da cevaba girer (motor.js dinlemeMetni) */
    let hataKodu = "";
    o.bitirIstendi = false;
    o.canli = onceki;
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = true;
    /* Kesin sonuçta birkaç seçenek istenir, soruya ve önceki cevaplara en uyan alınır (motor.js secenekSec: "mode" değil
       sorudaki "mood"). Seçenek vermeyen tarayıcıda yalnızca ilki gelir, davranış değişmez. */
    r.maxAlternatives = 5;
    const baglam = baglamKokleri([o.soru.en, o.soru.basit, o.soru.ipucu, o.konu.ad, ...o.gecmis.map((g) => g.cevap)]);
    r.onresult = (ev) => {
      if (dinleyici !== r) return; /* dinleme bittikten (ya da kesildikten) sonra geç gelen sonuç taslağı değiştirmez */
      const parcalar = [];
      let yeniAra = "";
      for (let i = 0; i < ev.results.length; i++) {
        const s = ev.results[i];
        if (s.isFinal) parcalar.push(secenekSec(Array.from({ length: s.length }, (_, j) => s[j] && s[j].transcript), baglam));
        else yeniAra += s[0].transcript;
      }
      kesin = parcalar;
      ara = yeniAra.trim();
      /* Noktalı metin (motor.js canliMetin); tanıyıcı son kelimeleri geri alırsa ekranda uzun hâli kalır (kisalmasin) */
      o.canli = kisalmasin(o.canli, canliMetin(onceki, kesin, ara));
      taslakYaz(o.canli);
    };
    r.onerror = (ev) => { hataKodu = (ev && ev.error) || ""; };
    r.onend = () => {
      if (dinleyici !== r) return;
      dinleyici = null;
      window.clearTimeout(bitisZamani);
      const gorunen = o ? o.canli : "";
      if (o) o.canli = "";
      mikDurumu(false);
      if (!o || o.bitti) return;
      const metin = dinlemeMetni(onceki, kesin, ara, gorunen);
      o.taslak = metin;
      taslakYaz(metin);
      if (hataKodu in MIK_HATA) { durumYaz(MIK_HATA[hataKodu]); return; }
      /* Deepgram'a ulaşılamadı (anahtar yok ya da hiç yazı gelmeden bağlantı kurulamadı): tarayıcının tanıyıcısına geçilir;
         dokunuş hâlâ geçerliyse (tarayıcı tanıyıcıyı dokunuşsuz başlatmayabilir) kullanıcı yeniden dokunmadan onunla
         dinlenir. Yazı geldikten sonra koptuysa (kısa ağ kesintisi) taslak kalır, sonraki dokunuş Deepgram'ı yeniden dener. */
      if (hataKodu === "dg-yok" || hataKodu === "dg-hata") {
        dgSon = r.neden || hataKodu;
        if (hataKodu === "dg-yok" || (Tanima && !r.yaziGeldi)) dgKapali = true;
        if (!mikVar()) { sesliCevapYok(); return; }
        if (Tanima && !r.yaziGeldi && !o.bitirIstendi && dokunusSurer()) { mikrofon(); return; }
        if (!metin) { durumYaz("Ses tanımaya bağlanılamadı. Mikrofona yeniden dokun ya da yazarak cevap ver."); return; }
      }
      if (o.bitirIstendi) {
        if (metin) { taslakGonder(); return; }
        durumYaz("Seni duyamadım. Mikrofona dokunup tekrar konuş.");
        return;
      }
      /* Tarayıcı dinlemeyi kendiliğinden kesti: cevap gönderilmez, taslak durur */
      durumYaz(metin ? "Mikrofon durdu. Devam etmek için mikrofona dokun ya da Gönder'e bas." : "Ses gelmedi. Mikrofona dokunup konuş.");
    };
    dinleyici = r;
    mikDurumu(true);
    taslakYaz(onceki);
    durumYaz("Dinliyorum… Bitirince mikrofona yeniden dokun.");
    try {
      r.start();
    } catch {
      dinleyici = null;
      mikDurumu(false);
      taslakYaz(onceki);
      durumYaz("Mikrofon başlatılamadı. Yazarak cevap verebilirsin.");
    }
  }
  /* Dinlemeyi hemen keser (Anlamadım, klavye, gönder, kapat). O ana kadar ekranda görünen metin taslak olarak kalır. */
  function dinlemeyiKes() {
    if (!dinleyici) return;
    const r = dinleyici;
    dinleyici = null;
    window.clearTimeout(bitisZamani);
    try { r.abort(); } catch { /* yok */ }
    if (o && o.canli) { o.taslak = metinTemiz(o.canli, EN_UZUN_CEVAP); o.canli = ""; }
    mikDurumu(false);
  }

  function klavyeAc() {
    const ac = el.yaz.hidden;
    el.yaz.hidden = !ac;
    el.klavyeDugme.setAttribute("aria-expanded", String(ac));
    if (ac) {
      if (dinleyici) { dinlemeyiKes(); taslakYaz(o.taslak); }
      if (o && o.taslak && !el.girdi.value) { el.girdi.value = o.taslak; o.taslak = ""; taslakYaz(""); }
      el.girdi.focus();
    }
  }

  /* ---------- karne ---------- */
  async function karneAc() {
    if (!o || o.bitti) return;
    oturumuDurdur();
    o.bitti = true;
    o.ozet = karneOzeti(o.gecmis, Date.now() - o.baslangic);
    karneKur();
    await analizAl();
  }

  function karneKur() {
    temizle(kok);
    const oz = o.ozet;
    const kutu = (etiket, deger) => h("div", { sinif: "yk-kutu" }, h("span", {}, etiket), h("strong", {}, deger));
    const olcu = (etiket, deger, sinif = "") => h("li", { sinif }, h("span", {}, etiket), h("strong", {}, deger));
    const bag = baglaclar(o.gecmis);
    const baslik = h("h2", { id: "yk-karne-baslik", tabindex: "-1" }, "Karne");
    const degerlendirme = h("div", { sinif: "yk-karne-icerik" }, h("p", { sinif: "yk-yukleniyor" }, "Ajan GM seviyene göre değerlendiriyor…"));
    const oneriler = h("div", { sinif: "yk-karne-icerik" }, h("p", { sinif: "yk-yukleniyor" }, "Ajan GM cevaplarını inceliyor…"));
    const kelimeler = h("div", { sinif: "yk-karne-icerik" }, h("p", { sinif: "yk-yukleniyor" }, "Kelimeler hazırlanıyor…"));
    const yorum = h("p", { sinif: "yk-yorum-metin" }, "Ajan GM karneni yazıyor…");
    const sonraki = h("div", { sinif: "yk-karne-icerik" }, h("p", { sinif: "yk-yukleniyor" }, "Ajan GM sonraki adımını hazırlıyor…"));
    const durum = h("p", { sinif: "yk-karne-durum", role: "status", hidden: true });
    const tarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
    o.tarih = tarih;
    /* Analiz bitene kadar kapalı (PDF'te yapay zeka bölümleri de olsun); bitince açılır ve önceden hazırlanır */
    const pdfDugme = h("button", { sinif: "yk-dugme-cizgi", type: "button", disabled: true, on: { click: pdfDokun } }, ikon("indir"), h("span", {}, "PDF olarak indir"));
    /* Sekmeler (telefonda uzun kaydırma yerine): Özet | Düzeltmeler | Kelimeler; sayılar analiz gelince yazılır. Sekme çubuğu
       kayarken üstte kalır; düğmeler (yeni konu, PDF) her sekmenin altında. */
    const sekmeler = [["ozet", "Özet"], ["duzeltmeler", "Düzeltmeler"], ["kelimeler", "Kelimeler"]].map(([ad, yazi], i) =>
      h("button", { sinif: "yk-sekme", type: "button", role: "tab", id: `yk-sekme-${ad}`, "aria-controls": `yk-panel-${ad}`,
        "aria-selected": i === 0 ? "true" : "false", tabindex: i === 0 ? "0" : "-1", "data-sekme": ad, "data-yazi": yazi, on: { click: () => sekmeSec(ad) } },
      h("span", {}, yazi), h("span", { sinif: "yk-sekme-sayi", "aria-hidden": "true", hidden: true })));
    const sekmeCubugu = h("div", { sinif: "yk-sekmeler", role: "tablist", "aria-label": "Karne bölümleri", on: { keydown: sekmeTusu } }, sekmeler);
    const panel = (ad, ...icerik) => h("div", { sinif: "yk-karne-panel", role: "tabpanel", id: `yk-panel-${ad}`, "aria-labelledby": `yk-sekme-${ad}`,
      "data-sekme": ad, hidden: ad !== "ozet" }, ...icerik);
    const paneller = [
      panel("ozet",
        h("div", { sinif: "yk-kutular" }, kutu("Cevaplanan soru", `${oz.basamak}/${BASAMAK}`), kutu("Kullandığın kelime", String(oz.kelime)), kutu("Süre", sureYazi(oz.sureSn))),
        h("section", { sinif: "yk-karne-bolum" }, h("h3", {}, `Seviyene göre · ${o.seviye.kod} ${o.seviye.ad}`),
          h("p", { sinif: "yk-karne-not" }, "Cevapların yalnızca seçtiğin seviyeye göre değerlendirilir."),
          h("ul", { sinif: "yk-olculer" },
            olcu("Farklı kelime", String(farkliKelime(o.gecmis))),
            olcu("Cevap başına", `${oz.basamak ? Math.round(oz.kelime / oz.basamak) : 0} kelime`),
            olcu("Bağlaçlar", bag.length ? bag.join(", ") : "Henüz yok", "yk-olcu-genis")),
          degerlendirme),
        h("section", { sinif: "yk-karne-bolum" }, h("h3", {}, "Ajan GM'in yorumu"), yorum),
        h("section", { sinif: "yk-karne-bolum" }, h("h3", {}, "Sonraki adım"), sonraki),
        seviyeOneriKutusu()),
      panel("duzeltmeler",
        h("section", { sinif: "yk-karne-bolum" }, h("h3", {}, "Daha doğal söyle"),
          h("p", { sinif: "yk-karne-not" }, "Her öneri kısa bir ders: nedeni, aynı kalıpla iki örnek ve bir alıştırma."), oneriler)),
      panel("kelimeler",
        h("section", { sinif: "yk-karne-bolum" }, h("h3", {}, "Öğrenmen gereken kelimeler"),
          h("p", { sinif: "yk-karne-not" }, "Ajan GM'in sorularındaki, seviyene göre zor kelimeler ve terimler. \"Anlamadım\" dediğin sorulardakiler en üstte."), kelimeler)),
    ];
    kok.append(h("article", { sinif: "yk-karne", "aria-labelledby": "yk-karne-baslik" },
      h("div", { sinif: "yk-karne-serit", "aria-hidden": "true" }, konuIkonu("yk-serit-ikon"), h("span", {}, o.konu.tr || o.konu.ad)),
      h("header", { sinif: "yk-karne-bas" }, portre("yk-karne-avatar"),
        h("div", {}, h("p", { sinif: "yk-ust-yazi" }, h("span", { sinif: "yk-seviye-cip" }, o.seviye.kod), h("span", { lang: "en" }, o.konu.ad)), baslik,
          h("p", { sinif: "yk-karne-tarih" }, tarih))),
      sekmeCubugu,
      paneller,
      h("div", { sinif: "yk-karne-eylem" },
        h("button", { sinif: "yk-dugme-cizgi", type: "button", on: { click: konulariGoster } }, "Yeni konu", ikon("ok")),
        pdfDugme),
      durum));
    el = { degerlendirme, oneriler, kelimeler, yorum, sonraki, durum, pdfDugme, sekmeler, sekmeCubugu, paneller };
    window.scrollTo({ top: 0, behavior: "auto" });
    baslik.focus({ preventScroll: true });
  }

  /* Karne sekmesi seçilir; sayfa yeni panelin başından aşağıdaysa panelin başına (yapışık çubuğun altına) döner.
     odak: klavyeyle geçişte (oklar, Home, End) odak seçilen sekmeye gider. */
  function sekmeSec(ad, odak = false) {
    if (!el.sekmeler) return;
    for (const s of el.sekmeler) {
      const secili = s.dataset.sekme === ad;
      s.setAttribute("aria-selected", secili ? "true" : "false");
      s.tabIndex = secili ? 0 : -1;
      if (secili && odak) s.focus();
    }
    let yeni = null;
    for (const p of el.paneller) { p.hidden = p.dataset.sekme !== ad; if (!p.hidden) yeni = p; }
    if (!yeni) return;
    const ust = yeni.getBoundingClientRect().top + window.scrollY - el.sekmeCubugu.offsetHeight - 12;
    if (window.scrollY > ust) window.scrollTo({ top: Math.max(0, ust), behavior: "auto" });
  }
  function sekmeTusu(e) {
    const n = el.sekmeler.length;
    const i = el.sekmeler.findIndex((s) => s.getAttribute("aria-selected") === "true");
    const hedef = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (hedef === undefined) return;
    e.preventDefault();
    sekmeSec(el.sekmeler[hedef].dataset.sekme, true);
  }
  /* Sekmelerdeki sayılar: çizilen öneri ve kelime sayısı (yoksa ya da alınamadıysa sayı görünmez). Rozet ekran okuyucudan
     gizli; sayı düğmenin adında ("Düzeltmeler, 3 öneri") */
  function sekmeSayilari() {
    if (!el.sekmeler) return;
    const sayi = { duzeltmeler: [el.oneriler.querySelectorAll(".yk-oneri").length, "öneri"],
                   kelimeler: [el.kelimeler.querySelectorAll(".yk-kelimeler > li").length, "kelime"] };
    for (const s of el.sekmeler) {
      const yer = s.querySelector(".yk-sekme-sayi");
      if (!yer || !sayi[s.dataset.sekme]) continue;
      const [n, birim] = sayi[s.dataset.sekme];
      yer.textContent = n ? String(n) : "";
      yer.hidden = !n;
      if (n) s.setAttribute("aria-label", `${s.dataset.yazi}, ${n} ${birim}`); else s.removeAttribute("aria-label");
    }
  }

  /* Çok rahat geçtiyse bir üst, çok zorlandıysa bir alt seviye önerisi (motor.js seviyeOnerisi; gerçek sayılara dayanır).
     Metin karnede ve PDF'te aynı. */
  function seviyeOnerisiMetni() {
    const oneri = seviyeOnerisi(o.ozet, o.seviye, o.yardimli.length);
    const hedef = oneri && SEVIYELER.find((s) => s.kod === oneri.kod);
    if (!hedef) return null;
    return { hedef, metin: oneri.yon === "ust"
      ? `Bu seviye sana rahat geldi: altı soruyu da yardımsız ve uzun cevaplarla bitirdin. Bir üst seviyeyi dene: ${hedef.kod} ${hedef.ad}.`
      : `Bu seviyede zorlandın; bu çok normal. ${hedef.kod} ${hedef.ad} ile pratik yapıp sonra geri dönebilirsin.` };
  }
  function seviyeOneriKutusu() {
    const x = seviyeOnerisiMetni();
    if (!x) return null;
    const { hedef, metin } = x;
    return h("section", { sinif: "yk-seviye-oneri", "aria-label": "Seviye önerisi" }, h("p", {}, metin),
      h("button", { sinif: "yk-dugme-cizgi yk-dugme-kucuk", type: "button", on: { click: () => { seviye = hedef; konulariGoster(); } } },
        `${hedef.kod} ile yeni konu`, ikon("ok")));
  }

  /* Karnenin yapay zeka bölümleri iki ayrı istekle ve aynı anda gelir: analiz (değerlendirme, öneriler, yorum, sonraki adım)
     ve kelimeler. Her biri gelince kendi bölümü çizilir; başarısız olan bölümde "Tekrar dene" çıkar ve yalnızca eksik parça
     yeniden istenir (öbürü beklerken de). 20 sn'yi geçerse yükleniyor yazısı güncellenir. İkisi de bitince PDF hazırlanır. */
  function analizAl() {
    if (!o) return;
    const govde = { konu: o.konu.id, seviye: o.seviye.kod, cevaplar: o.gecmis, yardimli: o.yardimli };
    const isler = [];
    if (!o.karne && !o.karneIstekte) isler.push(parcaIste(o, "karne", govde));
    if (!o.kelimeler && !o.kelimeIstekte) isler.push(parcaIste(o, "kelimeler", govde));
    return Promise.all(isler);
  }

  async function parcaIste(oturum, tur, govde) {
    const bayrak = tur === "karne" ? "karneIstekte" : "kelimeIstekte";
    const kutular = tur === "karne" ? [el.oneriler, el.degerlendirme] : [el.kelimeler];
    oturum[bayrak] = true;
    oturum.analizde = true;
    if (el.pdfDugme) el.pdfDugme.disabled = true;
    if (tur === "karne") {
      temizle(el.oneriler).append(h("p", { sinif: "yk-yukleniyor" }, "Ajan GM cevaplarını inceliyor…"));
      temizle(el.degerlendirme).append(h("p", { sinif: "yk-yukleniyor" }, "Ajan GM seviyene göre değerlendiriyor…"));
    } else {
      temizle(el.kelimeler).append(h("p", { sinif: "yk-yukleniyor" }, "Ajan GM sorulardaki kelimeleri seçiyor…"));
    }
    const uzun = window.setTimeout(() => {
      if (o !== oturum) return;
      for (const k of kutular) {
        const p = k && k.querySelector(".yk-yukleniyor");
        if (p) p.textContent = "Ayrıntılı analiz biraz uzun sürüyor, birazdan burada…";
      }
    }, 20000);
    const c = await istek({ tur, ...govde });
    window.clearTimeout(uzun);
    oturum[bayrak] = false;
    oturum.analizde = !!(oturum.karneIstekte || oturum.kelimeIstekte);
    if (o !== oturum) return; /* bu arada yeni konuya geçildi */
    o.surum = (o.surum || 0) + 1; /* karnenin içeriği değişti: hazır PDF eskidi */
    try {
      if (tur === "karne") karneGeldi(c); else kelimelerGeldi(c);
      sekmeSayilari();
    } finally {
      /* İkisi de bittiyse PDF hazırlanır (eksik parça varsa onsuz; "Tekrar dene" başarılı olursa yenisi) */
      if (!o.analizde) pdfOnHazirlik();
    }
  }

  const tekrarDugme = () => h("button", { sinif: "yk-dugme-cizgi yk-dugme-kucuk", type: "button", on: { click: analizAl } }, ikon("tekrar"), "Tekrar dene");

  function karneGeldi(c) {
    if (c.durum === "tamam") {
      o.karne = { degerlendirme: c.degerlendirme && typeof c.degerlendirme === "object" ? c.degerlendirme : {},
                  oneriler: Array.isArray(c.oneriler) ? c.oneriler : [],
                  yorum: typeof c.yorum === "string" && c.yorum ? c.yorum : yedekYorum(o.ozet),
                  sonraki: c.sonraki && typeof c.sonraki === "object" ? c.sonraki : null };
      analizYaz();
      return;
    }
    temizle(el.oneriler).append(h("p", { sinif: "yk-bos" }, c.durum === "hata" ? "Analiz şu an alınamadı." : MESAJ[c.durum] || "Analiz şu an alınamadı."), tekrarDugme());
    /* Özet sekmesinde de "Tekrar dene" (öneriler başka sekmede; ikisi de yalnızca eksik parçayı ister) */
    temizle(el.degerlendirme).append(h("p", { sinif: "yk-bos" }, "Değerlendirme, analiz gelince burada görünür."), tekrarDugme());
    el.yorum.textContent = yedekYorum(o.ozet);
    sonrakiYaz(null);
  }

  function kelimelerGeldi(c) {
    if (c.durum === "tamam") {
      o.kelimeler = Array.isArray(c.kelimeler) ? c.kelimeler : [];
      temizle(el.kelimeler).append(kelimeleriCiz(o.kelimeler));
      return;
    }
    temizle(el.kelimeler).append(h("p", { sinif: "yk-bos" }, c.durum === "hata" ? "Kelimeler şu an alınamadı." : MESAJ[c.durum] || "Kelimeler şu an alınamadı."), tekrarDugme());
  }

  /* Karnedeki dinle düğmesi: görüşmede ses kapatılmış olsa da dokununca okur; tarayıcıda konuşma sentezi yoksa düğme çıkmaz */
  function dinleDugme(metin, etiket = "Dinle") {
    if (!sentez || !metin) return null;
    return h("button", { sinif: "yk-dinle yk-dinle-kucuk", type: "button", "aria-label": `${etiket}: ${metin}`,
      on: { click: () => seslendir(sesliMetin(metin), 0.9, true) } }, ikon("ses"));
  }
  const sesli = (sinif, metin, etiket) => h("p", { sinif: `yk-sesli ${sinif}` }, h("span", { lang: "en" }, metin), dinleDugme(metin, etiket));

  /* Bir öneri = kısa ders: sen dedin, daha doğal (dinle), neden, iki örnek (dinle), alıştırma (cevap dokununca açılır; PDF'te
     en sondaki cevap anahtarında) */
  function oneriKarti(x) {
    const ornekler = Array.isArray(x.ornekler) ? x.ornekler.filter((m) => typeof m === "string" && m) : [];
    const al = x.alistirma && typeof x.alistirma.soru === "string" && typeof x.alistirma.cevap === "string" && x.alistirma.soru && x.alistirma.cevap
      ? x.alistirma : null;
    let alistirma = null;
    if (al) {
      const cevap = sesli("yk-alistirma-cevap", al.cevap, "Cevabı dinle");
      cevap.hidden = true;
      const goster = h("button", { sinif: "yk-dugme-cizgi yk-dugme-kucuk yk-alistirma-goster", type: "button",
        on: { click: () => { cevap.hidden = false; goster.hidden = true; } } }, "Cevabı göster");
      alistirma = h("div", { sinif: "yk-ders-blok" }, h("p", { sinif: "yk-ders-bas" }, "Alıştırma"), h("p", { sinif: "yk-alistirma-soru" }, al.soru), goster, cevap);
    }
    return h("li", { sinif: "yk-oneri" },
      h("p", { sinif: "yk-oneri-sen" }, h("span", {}, "Sen dedin"), h("span", { lang: "en" }, x.sen)),
      h("div", { sinif: "yk-oneri-iyi" }, h("span", {}, "Daha doğal"), sesli("", x.daha_iyi, "Daha doğal hâlini dinle")),
      x.neden ? h("p", { sinif: "yk-oneri-neden" }, x.neden) : null,
      ornekler.length ? h("div", { sinif: "yk-ders-blok" }, h("p", { sinif: "yk-ders-bas" }, "Örnekler"),
        h("ul", { sinif: "yk-ornekler" }, ornekler.map((m) => h("li", {}, sesli("", m, "Örneği dinle"))))) : null,
      alistirma,
      /* Alaylı kartının kendi notu (ör. "✗ I am agree → ✓ I agree"); not yoksa yalnızca numara yazmak bir şey anlatmaz */
      x.kart && x.kartNot ? h("p", { sinif: "yk-kart-no" }, h("span", {}, "Alaylı notu"), h("span", { lang: "en" }, x.kartNot)) : null);
  }

  /* Öğrenmen gereken kelimeler: geçtikleri soruya göre gruplu ("Anlamadım" denen sorular önce, etiketli). Soru, kelimeleri
     vurgulanmış hâliyle ve dinle düğmesiyle üstte; altında her kelime: Türkçesi, örnek cümlesi (dinle). */
  function kelimeleriCiz(kelimeler) {
    const gruplar = kelimeGruplari(kelimeler);
    if (!gruplar.length) return h("p", { sinif: "yk-bos" }, "Sorularda zor kelime çıkmadı.");
    return h("ul", { sinif: "yk-kelime-gruplari" }, gruplar.map((g) => h("li", { sinif: "yk-kelime-grup" },
      g.yardim ? h("p", { sinif: "yk-kelime-etiket" }, "Anlamadım dediğin soru") : null,
      g.soru ? h("p", { sinif: "yk-sesli yk-kelime-soru" },
        h("span", { lang: "en" }, vurguParcalari(g.soru, g.kelimeler.map((w) => w.bicim)).map((p) => (p.vurgu ? h("strong", {}, p.metin) : p.metin))),
        dinleDugme(g.soru, "Soruyu dinle")) : null,
      h("ul", { sinif: "yk-kelimeler" }, g.kelimeler.map((w) => h("li", {},
        h("p", { sinif: "yk-kelime-bas" }, h("strong", { lang: "en" }, w.en), h("span", {}, w.tr), dinleDugme(w.en, "Kelimeyi dinle")),
        w.ornek ? sesli("yk-kelime-ornek", w.ornek, "Örneği dinle") : null))))));
  }

  /* Sonraki adım: çalışılacak kalıp ve nedeni (yapay zekadan) ve aynı seviyede hemen başlayan sonraki ders (konu listede yoksa
     listedeki bir sonraki konu) */
  function sonrakiYaz(s) {
    if (!o || !el.sonraki) return;
    const k = KONULAR.get(sonrakiKonuSec([...KONULAR.keys()], o.konu.id, s && s.konu));
    temizle(el.sonraki).append(
      s && s.kalip ? h("div", { sinif: "yk-sonraki-kalip" }, h("span", {}, "Çalışacağın kalıp"), sesli("", s.kalip, "Kalıbı dinle")) : null,
      s && s.neden ? h("p", { sinif: "yk-sonraki-neden" }, s.neden) : null,
      k ? h("button", { sinif: "yk-dugme yk-sonraki-dugme", type: "button", on: { click: () => konuBaslat(k.id) } },
        h("span", {}, "Sonraki ders: ", h("span", { lang: "en" }, k.ad)), ikon("ok")) : null);
  }

  /* ---------- PDF ---------- */
  /* Karnenin PDF'i tarayıcıda üretilir (karne-pdf.js, pdfmake); yazdırma penceresi açılmaz, dosya doğrudan iner. Analiz
     bitince ve düğme ekrana yaklaşınca önceden hazırlanır, böylece dokununca hazır dosya hemen iner. Karnenin altına dosyanın
     bağlantısı da yazılır: inmediyse oradan iner. Karne değişirse (Tekrar dene) PDF yeniden hazırlanır. */
  const UYGULAMA_ICI = /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|musical_ly|Bytedance|TikTok/i;
  const birak = (url) => window.setTimeout(() => URL.revokeObjectURL(url), 60000); /* açık sekme dosyayı okumuş olsun */
  /* iOS'ta Safari dışındaki tarayıcılar (Chrome, Firefox, Edge, Opera) ve uygulama içi tarayıcılar indirme özniteliğini yok
     sayar ve blob adresini boş açar: bunlarda dosya veri adresi (data:) olarak hazırlanır ve o açılır (FileSaver.js'in yolu) */
  const ua = navigator.userAgent || "";
  const IOS_DIGER = (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
    && (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) || UYGULAMA_ICI.test(ua));
  const veriAdresi = (blob) => new Promise((tamam) => {
    const r = new FileReader();
    r.onload = () => tamam(typeof r.result === "string" ? r.result : "");
    r.onerror = () => tamam("");
    r.readAsDataURL(blob);
  });

  function pdfVerisi() {
    const oz = o.ozet;
    const k = o.karne;
    const bag = baglaclar(o.gecmis);
    const s = k && k.sonraki;
    const konu = KONULAR.get(sonrakiKonuSec([...KONULAR.keys()], o.konu.id, s && s.konu));
    const seviyeNotu = seviyeOnerisiMetni();
    /* PDF'teki bağlantı ve QR: sayfanın asıl adresi (canonical, derle.py SITE); önizleme ya da yerel adres PDF'e girmez */
    const kanonik = document.querySelector('link[rel="canonical"]');
    return {
      konu: { ad: o.konu.ad, tr: o.konu.tr }, seviye: { kod: o.seviye.kod, ad: o.seviye.ad }, tarih: o.tarih || "",
      renk: sahne ? getComputedStyle(sahne).getPropertyValue("--yk-r").trim() : "",
      adres: (kanonik && kanonik.href) || `${location.origin}${location.pathname}`,
      konusma: o.gecmis.map((g) => ({ soru: g.soru, cevap: g.cevap, yardim: o.yardimli.includes(g.soru), takip: !!g.takip })),
      kutular: [["Cevaplanan soru", `${oz.basamak}/${BASAMAK}`], ["Kullandığın kelime", String(oz.kelime)], ["Süre", sureYazi(oz.sureSn)],
        ["Farklı kelime", String(farkliKelime(o.gecmis))], ["Cevap başına", `${oz.basamak ? Math.round(oz.kelime / oz.basamak) : 0} kelime`],
        ["Bağlaçlar", bag.length ? bag.join(", ") : "Henüz yok"]],
      analiz: !!k,
      degerlendirme: k ? Object.keys(DEGERLENDIRME_AD).filter((ad) => k.degerlendirme[ad] && DURUM_AD[k.degerlendirme[ad].durum])
        .map((ad) => ({ ad: DEGERLENDIRME_AD[ad], durum: k.degerlendirme[ad].durum, durumAd: DURUM_AD[k.degerlendirme[ad].durum], not: k.degerlendirme[ad].not || "" })) : [],
      seviyeOnerisi: seviyeNotu ? seviyeNotu.metin : "",
      oneriler: k ? k.oneriler.map((x) => ({ sen: x.sen, daha_iyi: x.daha_iyi, neden: x.neden || "",
        ornekler: Array.isArray(x.ornekler) ? x.ornekler.filter((m) => typeof m === "string" && m) : [],
        alistirma: x.alistirma && typeof x.alistirma.soru === "string" && typeof x.alistirma.cevap === "string" ? x.alistirma : null, kartNot: (x.kart && x.kartNot) || "" })) : [],
      kelimeAnaliz: !!o.kelimeler,
      kelimeGruplari: o.kelimeler ? kelimeGruplari(o.kelimeler) : [],
      resimler: { ajanGm: kok.dataset.pdfPortre || "", logo: kok.dataset.pdfLogo || "" },
      yorum: k ? k.yorum : yedekYorum(oz),
      sonraki: { kalip: (s && s.kalip) || "", neden: (s && s.neden) || "", konuAd: konu ? konu.ad : "" },
    };
  }
  /* Dosya adındaki tarih yerel saatle (karnedeki tarihle aynı gün; UTC gece yarısı kaymasın) */
  const pdfDosyaAdi = () => {
    const d = new Date();
    const gun = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return `ajan-gm-karnesi-${o.seviye.kod.toLowerCase()}-${o.konu.id}-${gun}.pdf`;
  };

  /* Bu karnenin PDF'i: hazırsa o, hazırlanıyorsa aynı söz; karne değiştiyse yenisi */
  function pdfHazirla() {
    const oturum = o;
    const surum = o.surum || 0;
    if (o.pdf && o.pdf.surum === surum) return Promise.resolve(o.pdf);
    if (o.pdfSoz && o.pdfSoz.surum === surum) return o.pdfSoz.soz;
    const veri = pdfVerisi();
    const ad = pdfDosyaAdi();
    const soz = import("./karne-pdf.js").then((m) => m.karnePdf(veri)).then(async (blob) => {
      const p = { surum, url: URL.createObjectURL(blob), ad, veri: IOS_DIGER ? await veriAdresi(blob) : "" };
      /* bu arada karneden çıkıldıysa ya da daha yeni karnenin PDF'i hazırsa bu dosya kullanılmaz */
      if (o !== oturum || (oturum.pdf && oturum.pdf.surum > surum)) { birak(p.url); return p; }
      if (oturum.pdf) birak(oturum.pdf.url);
      oturum.pdf = p;
      return p;
    });
    o.pdfSoz = { surum, soz };
    soz.catch(() => {}).finally(() => { if (oturum.pdfSoz && oturum.pdfSoz.soz === soz) oturum.pdfSoz = null; });
    return soz;
  }

  /* Analiz bitti: düğme açılır; düğme ekrana yaklaşınca PDF sessizce hazırlanır (hata olursa dokununca yeniden denenir) */
  function pdfOnHazirlik() {
    if (!o || !el.pdfDugme) return;
    el.pdfDugme.disabled = false;
    if (el.pdfGozcu) el.pdfGozcu.disconnect();
    if (!("IntersectionObserver" in window)) return;
    const oturum = o;
    el.pdfGozcu = new IntersectionObserver((girdiler, gozcu) => {
      if (!girdiler.some((x) => x.isIntersecting)) return;
      gozcu.disconnect();
      if (o === oturum && !o.analizde) pdfHazirla().catch(() => {});
    }, { rootMargin: "0px 0px 600px 0px" });
    el.pdfGozcu.observe(el.pdfDugme);
  }

  /* Dosya doğrudan iner; indirmeyi yok sayan tarayıcılarda (IOS_DIGER) veri adresi yeni sekmede açılır */
  function pdfIndir(p) {
    let acildi = false;
    if (p.veri) {
      try { acildi = !!window.open(p.veri, "_blank"); } catch { acildi = false; }
    } else {
      const a = h("a", { href: p.url, download: p.ad, hidden: true });
      document.body.append(a);
      a.click();
      a.remove();
    }
    if (!el.durum) return;
    const baglanti = p.veri
      ? h("a", { href: p.veri, target: "_blank", rel: "noopener" }, acildi ? "Açılmadıysa buraya dokun" : "Açmak için buraya dokun")
      : h("a", { href: p.url, download: p.ad }, "İnmediyse buraya dokun");
    temizle(el.durum).append(p.veri ? (acildi ? "Karnen yeni sekmede açıldı. " : "Karnen hazır. ") : "Karnen PDF olarak indirildi. ", baglanti,
      UYGULAMA_ICI.test(ua) ? " (Instagram gibi uygulamaların içinde inmeyebilir; sayfayı Safari'de ya da Chrome'da aç.)" : "");
    el.durum.hidden = false;
  }

  async function pdfDokun() {
    if (!o || o.analizde || !el.pdfDugme) return;
    sesiKes();
    const hazir = o.pdf && o.pdf.surum === (o.surum || 0) ? o.pdf : null;
    if (hazir) { pdfIndir(hazir); return; }
    const oturum = o;
    const dugme = el.pdfDugme;
    const yazi = dugme.querySelector("span");
    dugme.disabled = true;
    dugme.setAttribute("aria-busy", "true");
    if (yazi) yazi.textContent = "PDF hazırlanıyor…";
    try {
      const p = await pdfHazirla();
      if (o === oturum && p === o.pdf && p.surum === (o.surum || 0)) pdfIndir(p);
    } catch {
      if (o === oturum) durumYazP(el.durum, "PDF hazırlanamadı. İnternet bağlantını kontrol edip yeniden dokun.");
    } finally {
      dugme.disabled = !o || o !== oturum || o.analizde;
      dugme.removeAttribute("aria-busy");
      if (yazi) yazi.textContent = "PDF olarak indir";
    }
  }

  /* Karneden çıkarken (yeni konu, ekran değişimi): gözcü durur, dosya bellekten bırakılır */
  function pdfBirak() {
    if (el.pdfGozcu) { el.pdfGozcu.disconnect(); el.pdfGozcu = null; }
    if (o && o.pdf) { birak(o.pdf.url); o.pdf = null; }
  }

  function analizYaz() {
    const k = o.karne;
    const satirlar = Object.keys(DEGERLENDIRME_AD).filter((ad) => k.degerlendirme[ad] && DURUM_AD[k.degerlendirme[ad].durum])
      .map((ad) => {
        const d = k.degerlendirme[ad];
        return h("li", {},
          h("p", { sinif: "yk-deg-bas" }, h("strong", {}, DEGERLENDIRME_AD[ad]), h("span", { sinif: `yk-rozet yk-rozet-${d.durum}` }, DURUM_AD[d.durum])),
          h("p", { sinif: "yk-deg-not" }, d.not || ""));
      });
    temizle(el.degerlendirme).append(satirlar.length
      ? h("ul", { sinif: "yk-degerlendirme" }, satirlar)
      : h("p", { sinif: "yk-bos" }, "Bu kez seviye değerlendirmesi gelmedi; yukarıdaki sayılar cevaplarından."));
    temizle(el.oneriler).append(k.oneriler.length
      ? h("ul", { sinif: "yk-oneriler" }, k.oneriler.map(oneriKarti))
      : h("p", { sinif: "yk-bos" }, "Cevaplarında düzeltilecek bir şey çıkmadı. Böyle devam."));
    el.yorum.textContent = k.yorum;
    sonrakiYaz(k.sonraki);
  }

  /* Sayfa arka plana geçerken (telefon kilitlendi, sekme değişti) dinleme ve ses durur; taslak kalır */
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && dinleyici && o) { const r = dinleyici; o.bitirIstendi = false; try { r.stop(); } catch { /* yok */ } }
  });
}
