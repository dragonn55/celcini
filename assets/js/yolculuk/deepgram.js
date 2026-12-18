/* Ajan GM · Deepgram ses tanıma (ES modülü). Tarayıcının SpeechRecognition arayüzünü taklit eder: start, stop, abort;
   onresult ({ results }: her sonuçta isFinal, length ve [0].transcript), onerror ({ error }), onend. yolculuk.js mikrofonu
   Deepgram'la da tarayıcının kendi tanıyıcısıyla da aynı kodla kullanır.
   - Anahtar: her dinlemede sunucudan kısa ömürlü geçici anahtar alınır (anahtarAl → api/yolculuk.js { tur: "ses" }); asıl
     anahtar tarayıcıya hiç gelmez. Ses doğrudan wss://api.deepgram.com'a gider (vercel.json CSP connect-src), Celcini
     sunucusundan geçmez. mip_opt_out: Deepgram sesi yalnızca işlerken tutar, model geliştirmek için saklamaz.
   - Ses: ses-isci.js (AudioWorklet) mikrofonu 16 kHz, 16 bit PCM'e çevirip 100 ms'lik parçalarla yollar. Anahtar ve bağlantı
     beklenirken gelen ses bekletilir, bağlantı açılınca gönderilir: dokunur dokunmaz konuşulabilir.
   - Sonuçlar: Deepgram'ın kesinleşen parçaları duraksamaya (speech_final, UtteranceEnd) kadar birleştirilir; her duraksama
     tarayıcıdaki bir kesin sonuç gibidir (motor.js noktalamayı bu sınırlara bakarak kurar), süren cümle kesinleşmemiş sonuçtur.
   - stop(): mikrofon kapanır, Deepgram kalan sesi yazıya geçirip bağlantıyı kapatır (CloseStream), sonra onend. abort(): hemen.
   - Hata kodları: not-allowed, audio-capture (tarayıcınınkilerle aynı); dg-yok (sunucuda Deepgram anahtarı yok), dg-hata
     (bağlanılamadı ya da bağlantı koptu). yaziGeldi: bu dinlemede yazı geldi mi (gelmediyse yolculuk.js tarayıcının
     tanıyıcısıyla yeniden dinler). neden: hatanın okunur nedeni (adım ve kod); onbilgi: isteğe bağlı adım adım durum yazısı
     (yolculuk.js'te adres ?tani ile açılır; cihazda deneme için).
   - Bir dinleme en fazla EN_UZUN_SN sürer; sayfa arka plana geçince biter (Deepgram dinlenen her dakikayı ücretlendirir). */
const ADRES = "wss://api.deepgram.com/v1/listen";
const HEDEF_HZ = 16000;
const EN_UZUN_SN = 120;
const BAGLANTI_MS = 8000;  /* mikrofon açıldıktan sonra anahtar ve bağlantı için en fazla bekleme */
const KAPANIS_MS = 3000;   /* CloseStream'den sonra son sonuçlar için en fazla bekleme */
const BEKLEME_EN_COK = 150; /* bağlantı beklenirken tutulan en fazla ses parçası (15 sn) */
const ISCI = new URL("./ses-isci.js", import.meta.url).href;

/* Deepgram dinleme adresi. Ek ücretli özellik yok (keyterm, redaksiyon). endpointing: bu kadar ms sessizlik duraksama sayılır. */
export function dinlemeAdresi(hz = HEDEF_HZ) {
  const p = new URLSearchParams({ model: "nova-3", language: "en", encoding: "linear16", sample_rate: String(hz), channels: "1",
    interim_results: "true", punctuate: "true", endpointing: "800", utterance_end_ms: "1000", mip_opt_out: "true" });
  return `${ADRES}?${p}`;
}

/* Deepgram için tarayıcıda eksik olan (hepsi varsa boş) */
export function deepgramEksik() {
  if (typeof window === "undefined") return "tarayıcı";
  if (!window.isSecureContext) return "güvenli bağlantı (https)";
  if (!window.WebSocket) return "WebSocket";
  if (!window.AudioContext) return "AudioContext";
  if (!window.AudioWorkletNode) return "AudioWorklet";
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return "mikrofon erişimi (getUserMedia)";
  return "";
}
export const deepgramDestekli = () => !deepgramEksik();

/* Aynı duraksamanın içinde Deepgram yeni parçayı büyük harfle başlatabilir; önceki parça cümleyi bitirmediyse küçültülür
   ("I like watching" + "Comedy movies" → "comedy movies"). I, I'm ve TV gibi büyük harfle süren kelimeler kalır. */
const BITIS = /[.!?…]["'”’)]*$/;
function devam(onceki, metin) {
  if (!onceki || !metin || BITIS.test(onceki) || /^I(?!\p{L})/u.test(metin)) return metin;
  return metin.replace(/^(\p{Lu})(?=\p{Ll})/u, (x) => x.toLowerCase());
}
const ekle = (a, b) => (!a ? b : !b ? a : `${a} ${devam(a, b)}`);
function parcaKapat(d) {
  return d.parca ? { kesin: [...d.kesin, d.parca], parca: "", ara: d.ara } : d;
}

/* Deepgram mesajını duruma işler. d: { kesin: [duraksamayla biten parçalar], parca: süren duraksamanın kesinleşenleri,
   ara: henüz kesinleşmemiş son yazı }. Değişiklik yoksa aynı nesne döner. */
export function sonucIsle(d, v) {
  if (!v || typeof v !== "object") return d;
  if (v.type === "UtteranceEnd") return parcaKapat(d);
  if (v.type !== "Results") return d;
  const alt = v.channel && Array.isArray(v.channel.alternatives) ? v.channel.alternatives[0] : null;
  const metin = alt && typeof alt.transcript === "string" ? alt.transcript.trim() : "";
  if (!v.is_final) return metin === d.ara ? d : { ...d, ara: metin };
  const yeni = { kesin: d.kesin, parca: ekle(d.parca, metin), ara: "" };
  return v.speech_final ? parcaKapat(yeni) : yeni;
}

/* Durumun SpeechRecognition sonuç listesi hâli: kesinleşen her duraksama bir kesin sonuç, süren cümle en sonda kesinleşmemiş */
export function sonucListesi(d) {
  const sonuc = (transcript, isFinal) => ({ 0: { transcript, confidence: 1 }, length: 1, isFinal });
  const liste = d.kesin.map((m) => sonuc(m, true));
  const suren = ekle(d.parca, d.ara);
  if (suren) liste.push(sonuc(suren, false));
  return liste;
}

function mikHatasi(e) {
  const ad = (e && e.name) || "";
  return ad === "NotAllowedError" || ad === "SecurityError" || ad === "PermissionDeniedError" ? "not-allowed" : "audio-capture";
}
const hataAdi = (e) => [(e && e.name) || "hata", e && e.message].filter(Boolean).join(": ").slice(0, 120);

export class DeepgramTanima {
  /* anahtarAl: () => Promise<{ durum: "tamam", anahtar } | { durum: "ses-yok" } | { durum: "hata" }> */
  constructor(anahtarAl) {
    this.anahtarAl = anahtarAl;
    this.lang = "en-US";
    this.interimResults = true;
    this.continuous = true;
    this.maxAlternatives = 1;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this.onbilgi = null; /* isteğe bağlı: adım adım durum yazısı (yolculuk.js ?tani) */
    this.yaziGeldi = false;
    this.neden = "";     /* hata olduysa nedeni, okunur yazıyla (hangi adımda, hangi kod) */
    this._d = { kesin: [], parca: "", ara: "" };
    this._basladi = false;
    this._durdur = false;
    this._bitti = false;
    this._bekleyen = [];
    this._zaman = [];
    this._ws = null;
    this._bag = null;
    this._akim = null;
    this._kaynak = null;
    this._isci = null;
    this._gizlenince = () => { if (document.hidden) this.stop(); };
  }

  start() {
    if (this._basladi) throw new Error("InvalidStateError");
    this._basladi = true;
    /* Ses bağlamı ve mikrofon isteği dokunuşun içinde başlar (iPhone'da sonradan açılan ses bağlamı susabilir) */
    try {
      this._bag = new window.AudioContext();
      if (this._bag.state === "suspended") this._bag.resume().catch(() => {});
    } catch (e) { this._bitir("dg-hata", `ses bağlamı açılamadı (${hataAdi(e)})`); return; }
    document.addEventListener("visibilitychange", this._gizlenince);
    let mikSoz;
    try {
      mikSoz = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { mikSoz = Promise.reject(e); }
    const anahtarSoz = Promise.resolve().then(() => this.anahtarAl());
    anahtarSoz.catch(() => { /* aşağıda bakılır */ });
    this._kur(mikSoz, anahtarSoz);
  }

  stop() {
    if (this._bitti || this._durdur) return;
    this._durdur = true;
    const sesAkti = !!this._isci;
    this._mikKapat();
    if (!sesAkti) { this._bitir(""); return; } /* mikrofon izni ya da ses hattı beklenirken: gönderilecek ses yok */
    if (this._ws && this._ws.readyState === 1) this._kapat();
    /* bağlantı kuruluyorsa açılınca bekleyen ses gönderilip kapatılır; kurulamazsa bağlantı zamanlayıcısı bitirir */
  }

  abort() {
    this._bitir("");
  }

  async _kur(mikSoz, anahtarSoz) {
    let akim;
    try { akim = await mikSoz; } catch (e) { this._bitir(mikHatasi(e), `mikrofon açılamadı (${hataAdi(e)})`); return; }
    if (this._bitti || this._durdur) {
      for (const t of akim.getTracks()) t.stop();
      this._bitir("");
      return;
    }
    this._akim = akim;
    let hz;
    try {
      await this._bag.audioWorklet.addModule(ISCI);
      if (this._bitti || this._durdur) { this._bitir(""); return; }
      hz = Math.min(HEDEF_HZ, Math.round(this._bag.sampleRate));
      this._kaynak = this._bag.createMediaStreamSource(akim);
      this._isci = new window.AudioWorkletNode(this._bag, "ses-isci", { processorOptions: { hedef: hz } });
      this._isci.port.onmessage = (e) => this._ses(e.data);
      this._kaynak.connect(this._isci);
      this._isci.connect(this._bag.destination); /* işçi sessizdir; bağlı olmazsa bazı tarayıcılar onu çalıştırmaz */
      if (this._bag.state === "suspended") this._bag.resume().catch(() => {});
    } catch (e) { this._bitir("dg-hata", `ses hattı kurulamadı (${hataAdi(e)})`); return; }
    this._bilgi(`mikrofon açık (${Math.round(this._bag.sampleRate)} Hz), anahtar isteniyor`);
    this._zamanla(() => this.stop(), EN_UZUN_SN * 1000);
    const baglanti = this._zamanla(() => this._bitir("dg-hata", this._ws ? "bağlantı zaman aşımı" : "anahtar zaman aşımı"), BAGLANTI_MS);
    let c = null;
    try { c = await anahtarSoz; } catch { c = null; }
    if (this._bitti) return;
    if (!c || c.durum !== "tamam" || typeof c.anahtar !== "string" || !c.anahtar) {
      if (c && c.durum === "ses-yok") this._bitir("dg-yok", "sunucuda Deepgram anahtarı yok");
      else this._bitir("dg-hata", `anahtar alınamadı (${c ? [c.durum, c.neden].filter(Boolean).join(", ") : "yanıt yok"})`);
      return;
    }
    if (this._durdur && !this._bekleyen.length) { this._bitir(""); return; }
    this._bilgi("anahtar alındı, bağlanıyor");
    let ws;
    try { ws = new window.WebSocket(dinlemeAdresi(hz), ["bearer", c.anahtar]); } catch (e) { this._bitir("dg-hata", `bağlantı kurulamadı (${hataAdi(e)})`); return; }
    this._ws = ws;
    ws.binaryType = "arraybuffer";
    let acildi = false;
    ws.onopen = () => {
      acildi = true;
      window.clearTimeout(baglanti);
      this._bilgi("bağlandı, dinliyor");
      for (const p of this._bekleyen) ws.send(p);
      this._bekleyen = [];
      if (this._durdur) this._kapat();
    };
    ws.onmessage = (e) => this._mesaj(e.data);
    ws.onerror = () => { /* ardından onclose gelir */ };
    /* Bitirdim'den (CloseStream) sonra kapanış olağandır; öncesinde ya da hiç açılmadan kapanırsa bağlantı kurulamadı/koptu.
       Tarayıcı el sıkışmadaki HTTP hatasını göstermez: açılmadan kapanınca kod çoğunlukla 1006'dır. */
    ws.onclose = (e) => this._bitir(acildi && this._durdur ? "" : "dg-hata",
      `bağlantı ${acildi ? "koptu" : "açılamadı"} (kod ${e && e.code}${e && e.reason ? `, ${e.reason}` : ""})`);
  }

  _bilgi(m) {
    if (this.onbilgi) { try { this.onbilgi(m); } catch { /* yalnızca bilgi */ } }
  }

  _ses(parca) {
    if (this._bitti || this._durdur) return;
    const ws = this._ws;
    if (ws && ws.readyState === 1) { try { ws.send(parca); } catch { /* kapanıyor */ } }
    else if (this._bekleyen.length < BEKLEME_EN_COK) this._bekleyen.push(parca);
  }

  _kapat() {
    try { this._ws.send(JSON.stringify({ type: "CloseStream" })); } catch { /* kapandı */ }
    this._zamanla(() => this._bitir(""), KAPANIS_MS);
  }

  _mesaj(veri) {
    if (this._bitti || typeof veri !== "string") return;
    let v;
    try { v = JSON.parse(veri); } catch { return; }
    const yeni = sonucIsle(this._d, v);
    if (yeni === this._d) return;
    this._d = yeni;
    if (!this.yaziGeldi && (yeni.kesin.length || yeni.parca || yeni.ara)) { this.yaziGeldi = true; this._bilgi("yazı geliyor"); }
    this._bildir();
  }

  _bildir() {
    if (this.onresult) this.onresult({ results: sonucListesi(this._d) });
  }

  _zamanla(is, ms) {
    const z = window.setTimeout(is, ms);
    this._zaman.push(z);
    return z;
  }

  _mikKapat() {
    try { if (this._kaynak) this._kaynak.disconnect(); } catch { /* yok */ }
    try { if (this._isci) { this._isci.port.onmessage = null; this._isci.disconnect(); } } catch { /* yok */ }
    if (this._akim) for (const t of this._akim.getTracks()) { try { t.stop(); } catch { /* yok */ } }
    if (this._bag && this._bag.state !== "closed") this._bag.close().catch(() => { /* yok */ });
    this._kaynak = null;
    this._isci = null;
    this._akim = null;
  }

  /* Tek çıkış: zamanlayıcılar, mikrofon ve bağlantı kapanır; süren parça kesinleşir; onerror (varsa) ve onend sonra gelir */
  _bitir(kod, neden = "") {
    if (this._bitti) return;
    this._bitti = true;
    if (kod) this.neden = neden || kod;
    this._bilgi(kod ? this.neden : "dinleme bitti");
    for (const z of this._zaman) window.clearTimeout(z);
    this._zaman = [];
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", this._gizlenince);
    this._mikKapat();
    const ws = this._ws;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { if (ws.readyState <= 1) ws.close(1000); } catch { /* yok */ }
    }
    this._bekleyen = [];
    const son = parcaKapat(this._d);
    const degisti = son !== this._d;
    this._d = son;
    window.setTimeout(() => {
      if (degisti) this._bildir();
      if (kod && this.onerror) this.onerror({ error: kod });
      if (this.onend) this.onend();
    }, 0);
  }
}
