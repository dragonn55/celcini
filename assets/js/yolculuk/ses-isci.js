/* Ajan GM · mikrofon ses işçisi (AudioWorklet; deepgram.js yükler). Mikrofonun örneklerini hedef hıza (processorOptions.hedef,
   16 kHz) indirir, 16 bit PCM'e çevirir ve 100 ms'lik parçalarla ana iş parçacığına yollar. İndirirken her çıkış örneği ona
   düşen giriş örneklerinin ortalamasıdır (basit alçak geçiren süzgeç; konuşma için yeterli). Çıkışa ses yazmaz (sessiz). */
class SesIsci extends AudioWorkletProcessor {
  constructor(secenek) {
    super();
    const hedef = (secenek && secenek.processorOptions && secenek.processorOptions.hedef) || 16000;
    this.oran = Math.max(1, sampleRate / hedef);
    this.boy = Math.max(1, Math.round(Math.min(hedef, sampleRate) / 10));
    this.tampon = new Int16Array(this.boy);
    this.dolu = 0;
    this.toplam = 0;
    this.sayi = 0;
    this.konum = 0;
  }

  process(girdiler) {
    const kanal = girdiler[0] && girdiler[0][0];
    if (!kanal) return true;
    for (let i = 0; i < kanal.length; i++) {
      this.toplam += kanal[i];
      this.sayi += 1;
      this.konum += 1;
      if (this.konum < this.oran) continue;
      this.konum -= this.oran;
      const s = Math.max(-1, Math.min(1, this.toplam / this.sayi));
      this.tampon[this.dolu++] = s < 0 ? s * 32768 : s * 32767;
      this.toplam = 0;
      this.sayi = 0;
      if (this.dolu === this.boy) {
        this.port.postMessage(this.tampon.buffer, [this.tampon.buffer]);
        this.tampon = new Int16Array(this.boy);
        this.dolu = 0;
      }
    }
    return true;
  }
}
registerProcessor("ses-isci", SesIsci);
