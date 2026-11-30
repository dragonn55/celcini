/* Ajan GM · İngilizce konuşma (ES modülü).
   Sayfa kabuğunu scripts/derle.py üretir: giriş ve erişim kodu ([data-ig-ekran="giris"], [data-ig-kod-form]), senaryo listesi
   ([data-ig-ekran="senaryo"]; düğmelerde data-ig-senaryo, data-ad, data-acilis) ve uygulama kökü ([data-ig-uygulama]: data-api,
   data-avatar-webp, data-avatar-png). Bu modül kodu doğrular, dersi başlatır; konuşmayı (mikrofon ya da klavye), Ajan GM'in
   sesli cevabını, anlık düzeltmeleri ve ders sonu karnesini kurar.
   API: POST {api} { tur: "giris" | "konus" | "karne", kod, ... } → { durum: "tamam" | "kod" | "kapali" | "yapay-zeka-yok" | "sinir" | "hata", ... }
   Ses tanıma ve seslendirme tarayıcının kendi özellikleridir (SpeechRecognition, speechSynthesis); ek servis yok.
   Konuşma ve kod yalnızca bu sekmenin belleğinde durur; sunucu da saklamaz. Satır içi style yazılmaz (CSP). */
import { h, temizle } from "/fabricakit/js/arayuz/dom.js";
import { EN_FAZLA_TUR, metinTemiz, karneOzeti, sureYazi, yedekYorum, paylasimMetni, sesSec } from "./motor.js";

const SVG = "http://www.w3.org/2000/svg";
/* Lucide çizgi ikonları (ISC lisansı) */
const IKON = {
  mik: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  gonder: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  ses: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  sessiz: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  tekrar: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  paylas: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  geri: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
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
  kod: "Bu kod geçerli değil. Harfleri kontrol edip tekrar dene.",
  kapali: "Test henüz açılmadı. Biraz sonra tekrar dene.",
  "yapay-zeka-yok": "Ajan GM şu an konuşamıyor: test ayarı henüz tamamlanmadı.",
  sinir: "Bu dersteki cümle hakkın doldu. Karneni almak için Dersi bitir'e dokun.",
  hata: "Bağlantı kurulamadı. Cümlen kutuya geri kondu; tekrar gönder.",
};
const GIRIS_HATA = "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.";
const MIK_HATA = {
  "not-allowed": "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver ya da yazarak konuş.",
  "service-not-allowed": "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver ya da yazarak konuş.",
  "no-speech": "Ses gelmedi. Mikrofona dokunup tekrar konuş.",
  "audio-capture": "Mikrofon bulunamadı. Yazarak konuşabilirsin.",
  network: "Ses tanıma için internet bağlantısı gerekiyor. Yazarak da konuşabilirsin.",
  "language-not-supported": "Bu tarayıcı İngilizce ses tanımayı desteklemiyor. Yazarak konuş.",
  aborted: "",
};

const hareketAz = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const durumYaz = (p, m) => { if (!p) return; p.textContent = m || ""; p.hidden = !m; };

const kok = document.querySelector("[data-ig-uygulama]");
if (kok) kur(kok);

function kur(kok) {
  const api = kok.dataset.api || "/api/ingilizce/";
  const avatarYolu = { webp: kok.dataset.avatarWebp, png: kok.dataset.avatarPng };
  const girisEkrani = document.querySelector('[data-ig-ekran="giris"]');
  const senaryoEkrani = document.querySelector('[data-ig-ekran="senaryo"]');
  const form = document.querySelector("[data-ig-kod-form]");
  const girisDurum = document.querySelector("[data-ig-durum]");
  const Tanima = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const sentez = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window ? window.speechSynthesis : null;

  let kod = "";
  let sesAcik = true;
  let secilenSes = null;
  let ders = null;      /* { senaryo, ad, baslangic, turlar, bekliyor, bitti, yorum } */
  let dinleyici = null; /* çalışan SpeechRecognition */
  let el = {};          /* ders ekranının elemanları */

  /* ---------- ses ---------- */
  if (sentez) {
    const sesleriYukle = () => { try { secilenSes = sesSec(sentez.getVoices()); } catch { secilenSes = null; } };
    sesleriYukle();
    if (typeof sentez.addEventListener === "function") sentez.addEventListener("voiceschanged", sesleriYukle);
  }
  function seslendir(metin) {
    if (!sentez || !sesAcik || !metin) return;
    try {
      sentez.cancel();
      const u = new SpeechSynthesisUtterance(metin);
      u.lang = secilenSes ? secilenSes.lang : "en-US";
      if (secilenSes) u.voice = secilenSes;
      u.rate = 0.95;
      sentez.speak(u);
    } catch { /* seslendirme yok; yazı yeter */ }
  }
  function sesiKes() { try { if (sentez) sentez.cancel(); } catch { /* yok */ } }

  async function istek(veri) {
    try {
      const y = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...veri, kod }) });
      if (!y.ok) return { durum: "hata" };
      return await y.json();
    } catch {
      return { durum: "hata" };
    }
  }

  function avatar(sinif) {
    return h("picture", { sinif: `ig-avatar ${sinif}` },
      h("source", { type: "image/webp", srcset: avatarYolu.webp }),
      h("img", { src: avatarYolu.png, alt: "", width: "512", height: "512", decoding: "async" }));
  }

  /* ---------- giriş ve senaryo ---------- */
  if (form) {
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const girdi = form.querySelector("input");
      const dugme = form.querySelector("button");
      const deneme = metinTemiz(girdi.value, 64);
      if (!deneme) { durumYaz(girisDurum, "Erişim kodunu yaz."); girdi.focus(); return; }
      dugme.disabled = true;
      durumYaz(girisDurum, "Kod kontrol ediliyor…");
      kod = deneme;
      const c = await istek({ tur: "giris" });
      dugme.disabled = false;
      if (c.durum === "tamam") {
        durumYaz(girisDurum, "");
        senaryolariGoster();
      } else {
        kod = "";
        durumYaz(girisDurum, c.durum === "hata" ? GIRIS_HATA : MESAJ[c.durum] || GIRIS_HATA);
      }
    });
  }

  for (const d of document.querySelectorAll("[data-ig-senaryo]")) {
    d.addEventListener("click", () => dersBaslat({ id: d.dataset.igSenaryo, ad: d.dataset.ad || "", acilis: d.dataset.acilis || "" }));
  }

  function senaryolariGoster() {
    ders = null;
    temizle(kok);
    kok.hidden = true;
    if (girisEkrani) girisEkrani.hidden = true;
    senaryoEkrani.hidden = false;
    const baslik = senaryoEkrani.querySelector("h2");
    window.scrollTo({ top: Math.max(0, senaryoEkrani.getBoundingClientRect().top + window.scrollY - 24), behavior: hareketAz() ? "auto" : "smooth" });
    if (baslik) baslik.focus({ preventScroll: true });
  }

  /* ---------- ders ---------- */
  function dersBaslat(s) {
    if (!kod || !s.id) return;
    ders = { senaryo: s.id, ad: s.ad, baslangic: Date.now(), turlar: [], bekliyor: false, bitti: false, yorum: "" };
    senaryoEkrani.hidden = true;
    kok.hidden = false;
    dersEkraniKur();
    window.scrollTo({ top: Math.max(0, kok.getBoundingClientRect().top + window.scrollY - 16), behavior: "auto" });
    gmSoyle(s.acilis, []); /* dokunuşun içinde seslendirilir: iOS sesi ancak böyle açar */
  }

  function dersEkraniKur() {
    temizle(kok);
    const sesDugme = h("button", { sinif: "ig-ikon-dugme", type: "button", "aria-pressed": "true", "aria-label": "Ajan GM'in sesi", on: { click: sesDegistir } }, ikon("ses"));
    const bitirDugme = h("button", { sinif: "ig-dugme ig-dugme-kucuk", type: "button", on: { click: dersiBitir } }, "Dersi bitir");
    const akis = h("ol", { sinif: "ig-akis", "aria-live": "polite", "aria-label": "Konuşma" });
    const durum = h("p", { sinif: "ig-dinle-durum", role: "status", hidden: true });
    const mik = Tanima
      ? h("button", { sinif: "ig-mik", type: "button", "aria-label": "Konuşmak için dokun", on: { click: mikrofon } }, ikon("mik", "ikon ig-mik-ikon"))
      : null;
    const girdi = h("input", { type: "text", sinif: "ig-girdi", maxlength: "300", lang: "en", autocomplete: "off", autocapitalize: "sentences",
      enterkeyhint: "send", "aria-label": "İngilizce cümlen", placeholder: Tanima ? "Ya da buraya yaz…" : "İngilizce cümleni yaz…" });
    const gonderDugme = h("button", { sinif: "ig-ikon-dugme ig-gonder", type: "submit", "aria-label": "Gönder" }, ikon("gonder"));
    const yaz = h("form", { sinif: "ig-yaz", on: { submit: (ev) => { ev.preventDefault(); const m = girdi.value; girdi.value = ""; gonder(m); } } }, girdi, gonderDugme);
    const sayac = h("p", { sinif: "ig-sayac" });
    kok.append(h("div", { sinif: "ig-sohbet" },
      h("div", { sinif: "ig-ust" }, avatar("ig-ust-avatar"),
        h("div", { sinif: "ig-ust-metin" }, h("strong", {}, "Ajan GM"), h("span", {}, ders.ad)), sesDugme, bitirDugme),
      akis,
      h("div", { sinif: "ig-alt" }, durum, h("div", { sinif: "ig-kontrol" }, mik, yaz), sayac)));
    el = { akis, durum, mik, girdi, gonderDugme, sayac, sesDugme, bitirDugme };
    sesDugme.setAttribute("aria-pressed", String(sesAcik));
    temizle(sesDugme).append(ikon(sesAcik ? "ses" : "sessiz"));
    if (!Tanima) durumYaz(durum, "Bu tarayıcı sesli girişi desteklemiyor; yazarak konuş. Telefonda Chrome ya da Safari'de mikrofon da çalışır.");
    sayaciYaz();
  }

  const benimTurum = () => (ders ? ders.turlar.filter((t) => t.kim === "ben").length : 0);
  function sayaciYaz() { if (el.sayac) el.sayac.textContent = `Cümle ${benimTurum()}/${EN_FAZLA_TUR}`; }
  function sonaKaydir() {
    const son = el.akis && el.akis.lastElementChild;
    if (son) son.scrollIntoView({ block: "nearest", behavior: hareketAz() ? "auto" : "smooth" });
  }
  function kilitle(evet) {
    if (ders) ders.bekliyor = evet;
    for (const x of [el.mik, el.girdi, el.gonderDugme]) if (x) x.disabled = evet;
    if (el.akis) el.akis.closest(".ig-sohbet").classList.toggle("ig-bekle", evet);
  }

  function gmBalonu(tur) {
    const kelime = (tur.kelimeler || []).length
      ? h("p", { sinif: "ig-kelimeler" }, h("span", {}, "Yeni: "),
          tur.kelimeler.map((k, i) => [i ? " · " : "", h("strong", { lang: "en" }, k.en), ` = ${k.tr}`]))
      : null;
    const tekrar = sentez ? h("button", { sinif: "ig-tekrar", type: "button", on: { click: () => seslendir(tur.metin) } }, ikon("tekrar"), "Tekrar dinle") : null;
    return h("li", { sinif: "ig-satir ig-satir-gm" }, avatar("ig-balon-avatar"),
      h("div", { sinif: "ig-balon ig-balon-gm" }, h("p", { lang: "en" }, tur.metin), kelime, tekrar));
  }

  function duzeltmeKarti(d) {
    return h("div", { sinif: "ig-duzeltme" },
      h("p", { sinif: "ig-duzeltme-bas" }, h("span", {}, "Anlık düzeltme"), d.kart ? h("span", { sinif: "ig-kart-no" }, `Alaylı kart ${d.kart}`) : null),
      h("p", { sinif: "ig-yanlis", lang: "en" }, h("span", { sinif: "ig-sr" }, "Yanlış: "), h("span", { "aria-hidden": "true" }, "✗ "), h("s", {}, d.yanlis)),
      h("p", { sinif: "ig-dogru", lang: "en" }, h("span", { sinif: "ig-sr" }, "Doğru: "), h("span", { "aria-hidden": "true" }, "✓ "), d.dogru),
      d.aciklama ? h("p", { sinif: "ig-aciklama" }, d.aciklama) : null);
  }

  function gmSoyle(metin, kelimeler) {
    const tur = { kim: "gm", metin, kelimeler: kelimeler || [] };
    ders.turlar.push(tur);
    el.akis.append(gmBalonu(tur));
    sonaKaydir();
    seslendir(metin);
  }

  async function gonder(ham) {
    if (!ders || ders.bekliyor || ders.bitti) return;
    const metin = metinTemiz(ham);
    if (!metin) return;
    if (benimTurum() >= EN_FAZLA_TUR) { hakBitti(); return; }
    sesiKes();
    const gecmis = ders.turlar.map((t) => ({ kim: t.kim, metin: t.metin }));
    const tur = { kim: "ben", metin, duzeltmeler: [], bekliyor: true };
    ders.turlar.push(tur);
    const kap = h("div", { sinif: "ig-ben-kap" }, h("div", { sinif: "ig-balon ig-balon-ben" }, h("p", { lang: "en" }, metin)));
    const satir = h("li", { sinif: "ig-satir ig-satir-ben" }, kap);
    const dusunuyor = h("li", { sinif: "ig-satir ig-satir-gm ig-dusunuyor" }, avatar("ig-balon-avatar"),
      h("div", { sinif: "ig-balon ig-balon-gm" }, h("p", {}, "Ajan GM düşünüyor…")));
    el.akis.append(satir, dusunuyor);
    durumYaz(el.durum, "");
    sonaKaydir();
    kilitle(true);
    const c = await istek({ tur: "konus", senaryo: ders.senaryo, gecmis, metin });
    dusunuyor.remove();
    if (!ders || ders.bitti || !ders.turlar.includes(tur)) return;
    kilitle(false);
    if (c.durum === "tamam" && typeof c.cevap === "string" && c.cevap) {
      tur.bekliyor = false;
      tur.duzeltmeler = Array.isArray(c.duzeltmeler) ? c.duzeltmeler : [];
      for (const d of tur.duzeltmeler) kap.append(duzeltmeKarti(d));
      gmSoyle(c.cevap, Array.isArray(c.kelimeler) ? c.kelimeler : []);
      sayaciYaz();
      if (benimTurum() >= EN_FAZLA_TUR) hakBitti();
      return;
    }
    /* Başarısız tur geri alınır; cümle yeniden gönderilebilsin diye kutuya döner */
    ders.turlar.splice(ders.turlar.indexOf(tur), 1);
    satir.remove();
    if (c.durum === "sinir") { hakBitti(); return; }
    el.girdi.value = metin;
    durumYaz(el.durum, MESAJ[c.durum] || MESAJ.hata);
  }

  function hakBitti() {
    for (const x of [el.mik, el.girdi, el.gonderDugme]) if (x) x.disabled = true;
    el.bitirDugme.classList.add("ig-dikkat");
    durumYaz(el.durum, MESAJ.sinir);
  }

  /* ---------- mikrofon ---------- */
  function mikrofon() {
    if (!Tanima || !ders || ders.bitti) return;
    if (dinleyici) { try { dinleyici.stop(); } catch { /* zaten durdu */ } return; }
    if (ders.bekliyor) return;
    sesiKes();
    let r;
    try { r = new Tanima(); } catch { durumYaz(el.durum, "Mikrofon başlatılamadı. Yazarak konuşabilirsin."); return; }
    let kesin = "";
    let hataKodu = "";
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    r.onresult = (ev) => {
      let ara = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const sonuc = ev.results[i];
        if (sonuc.isFinal) kesin += sonuc[0].transcript;
        else ara += sonuc[0].transcript;
      }
      durumYaz(el.durum, `${kesin} ${ara}`.trim() || "Dinliyorum…");
    };
    r.onerror = (ev) => { hataKodu = (ev && ev.error) || ""; };
    r.onend = () => {
      if (dinleyici !== r) return;
      dinleyici = null;
      el.mik.classList.remove("ig-mik-acik");
      el.mik.setAttribute("aria-label", "Konuşmak için dokun");
      const metin = metinTemiz(kesin);
      if (metin) { durumYaz(el.durum, ""); gonder(metin); return; }
      durumYaz(el.durum, hataKodu in MIK_HATA ? MIK_HATA[hataKodu] : "Seni duyamadım. Mikrofona dokunup tekrar dene.");
    };
    dinleyici = r;
    el.mik.classList.add("ig-mik-acik");
    el.mik.setAttribute("aria-label", "Dinlemeyi bitir");
    durumYaz(el.durum, "Dinliyorum… İngilizce konuş.");
    try {
      r.start();
    } catch {
      dinleyici = null;
      el.mik.classList.remove("ig-mik-acik");
      durumYaz(el.durum, "Mikrofon başlatılamadı. Yazarak konuşabilirsin.");
    }
  }
  function dinlemeyiKes() {
    if (!dinleyici) return;
    const r = dinleyici;
    dinleyici = null;
    try { r.abort(); } catch { /* yok */ }
  }

  function sesDegistir() {
    sesAcik = !sesAcik;
    if (!sesAcik) sesiKes();
    el.sesDugme.setAttribute("aria-pressed", String(sesAcik));
    temizle(el.sesDugme).append(ikon(sesAcik ? "ses" : "sessiz"));
  }

  /* ---------- karne ---------- */
  async function dersiBitir() {
    if (!ders || ders.bitti) return;
    dinlemeyiKes();
    sesiKes();
    ders.bitti = true;
    const ozet = karneOzeti(ders.turlar, Date.now() - ders.baslangic);
    const yorumP = h("p", { sinif: "ig-yorum-metin" }, "Ajan GM karneni yazıyor…");
    karneKur(ozet, yorumP);
    let yorum = "";
    if (ozet.cumle) {
      const c = await istek({ tur: "karne", senaryo: ders.senaryo, ozet: {
        cumle: ozet.cumle, hatasiz: ozet.hatasiz, sureSn: ozet.sureSn,
        duzeltmeler: ozet.duzeltmeler.map(({ yanlis, dogru }) => ({ yanlis, dogru })), kelimeler: ozet.kelimeler } });
      if (c.durum === "tamam" && typeof c.yorum === "string") yorum = c.yorum;
    }
    if (!ders) return;
    ders.yorum = yorum || yedekYorum(ozet);
    yorumP.textContent = ders.yorum;
  }

  function karneKur(o, yorumP) {
    temizle(kok);
    const kutu = (etiket, deger) => h("div", { sinif: "ig-kutu" }, h("span", {}, etiket), h("strong", {}, deger));
    const hatalar = o.duzeltmeler.length
      ? h("ul", { sinif: "ig-karne-liste" }, o.duzeltmeler.map((d) => h("li", {},
          h("p", { sinif: "ig-yanlis", lang: "en" }, h("span", { sinif: "ig-sr" }, "Yanlış: "), h("span", { "aria-hidden": "true" }, "✗ "), h("s", {}, d.yanlis)),
          h("p", { sinif: "ig-dogru", lang: "en" }, h("span", { sinif: "ig-sr" }, "Doğru: "), h("span", { "aria-hidden": "true" }, "✓ "), d.dogru),
          d.aciklama ? h("p", { sinif: "ig-aciklama" }, d.aciklama) : null)))
      : h("p", { sinif: "ig-bos" }, o.cumle ? "Düzeltilecek hata çıkmadı." : "Bu derste hiç cümle kurmadın.");
    const kelimeler = o.kelimeler.length
      ? h("ul", { sinif: "ig-karne-kelime" }, o.kelimeler.map((k) => h("li", {}, h("strong", { lang: "en" }, k.en), h("span", {}, k.tr))))
      : h("p", { sinif: "ig-bos" }, "Bu derste yeni kelime çıkmadı.");
    const durum = h("p", { sinif: "ig-dinle-durum", role: "status", hidden: true });
    const baslik = h("h2", { id: "ig-karne-baslik", tabindex: "-1" }, "Karne");
    kok.append(h("article", { sinif: "ig-karne", "aria-labelledby": "ig-karne-baslik" },
      h("header", { sinif: "ig-karne-bas" }, avatar("ig-karne-avatar"), h("div", {}, h("p", { sinif: "ig-ust-yazi" }, ders.ad), baslik)),
      h("div", { sinif: "ig-kutular" }, kutu("Konuşma süresi", sureYazi(o.sureSn)), kutu("Cümle", String(o.cumle)),
        kutu("Düzeltme", String(o.duzeltmeler.length)), kutu("Yeni kelime", String(o.kelimeler.length))),
      h("section", { sinif: "ig-karne-bolum" }, h("h3", {}, "Hataların ve doğruları"), hatalar),
      h("section", { sinif: "ig-karne-bolum" }, h("h3", {}, "Yeni kelimeler"), kelimeler),
      h("section", { sinif: "ig-karne-bolum ig-yorum" }, h("h3", {}, "Ajan GM'in yorumu"), yorumP),
      h("div", { sinif: "ig-karne-eylem" },
        h("button", { sinif: "ig-dugme", type: "button", on: { click: () => karnePaylas(o, durum) } }, ikon("paylas"), "Karneni paylaş"),
        h("button", { sinif: "ig-dugme-cizgi", type: "button", on: { click: senaryolariGoster } }, ikon("geri"), "Yeni ders")),
      durum));
    window.scrollTo({ top: Math.max(0, kok.getBoundingClientRect().top + window.scrollY - 16), behavior: "auto" });
    baslik.focus({ preventScroll: true });
  }

  async function karnePaylas(o, durum) {
    const metin = paylasimMetni(o, ders ? ders.yorum : "", ders ? ders.ad : "");
    if (navigator.share) {
      try { await navigator.share({ title: "Ajan GM karnem", text: metin }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(metin);
      durumYaz(durum, "Karne panoya kopyalandı. İstediğin yere yapıştırabilirsin.");
    } catch {
      durumYaz(durum, "Kopyalanamadı. Ekran görüntüsü alarak paylaşabilirsin.");
    }
  }
}
