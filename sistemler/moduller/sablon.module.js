'use strict';

/**
 * =========================================================================
 * [REHBER] ELYSIA MODUL SABLONU (YENI SISTEM EKLEME REHBERI)
 * =========================================================================
 * 
 * Yeni bir sistem mi eklemek istiyorsun? Cok kolay!
 * 1. Bu dosyayi kopyala ve adini "benimSistemim.module.js" yap.
 * 2. Asagidaki "id", "name", ve eventleri doldur.
 * 3. Botu yeniden baslat veya ".yenile" yaz.
 * 
 * CoreManager bu dosyayi otomatik olarak:
 *  - Keşfeder ve doğrular.
 *  - Hata sınırına (CircuitBreaker) alır (Bu modülde hata olsa bile bot ASLA çökmez/donmaz!).
 *  - Yüksek performanslı EventPipeline'a bağlar.
 */

module.exports = {
    // [ZORUNLU] Benzersiz modül ID'si (Türkçe karakter ve boşluk içermemeli)
    id: 'ornek_yeni_sistem',

    // [ZORUNLU] Panellerde ve loglarda görünecek sistem adı
    name: 'Örnek Yeni Sistem',

    // [OPSİYONEL] Sistem açıklaması
    description: 'Yeni eklenen özel sistemin görev tanımı.',

    // [OPSİYONEL] Sürüm
    version: '1.0.0',

    // [OPSİYONEL] Çalışma önceliği (1: En yüksek/önce, 50: Normal, 100: En son)
    priority: 50,

    // [OPSİYONEL] Sistemin aktiflik durumu
    enabled: true,

    /**
     * Modül bot açılırken ilk kez yüklendiğinde çalışır.
     * @param {import('../core/CoreManager')} core - Yukiora Çekirdek Yöneticisi
     */
    async onInit(core) {
        // Gerekli veritabanı tablolarını veya hazırlıklarını burada yapabilirsiniz.
        // Örn: console.log(`${this.name} sistemi hazır!`);
    },

    /**
     * Modül kapatılırken veya bot durdurulurken çalışır.
     */
    async onShutdown() {
        // Varsa açık interval veya timer'ları burada temizleyin.
    },

    /**
     * Dinlemek istediğiniz Discord olayları (Eventler)
     */
    events: {
        /**
         * Her mesaj geldiğinde tetiklenir.
         * @param {import('discord.js').Message} message
         * @param {import('../core/CoreManager')} core
         */
        async messageCreate(message, core) {
            // Örnek: Eğer gelen mesajda özel bir kelime varsa tepki ver
            // if (message.content === 'selam') {
            //     await message.reply('Aleyküm selam!');
            // }
        },

        /**
         * Ses durumları değiştiğinde tetiklenir (Kanal değiştirme, mikrofon kapatma, vb.)
         * @param {import('discord.js').VoiceState} oldState
         * @param {import('discord.js').VoiceState} newState
         * @param {import('../core/CoreManager')} core
         */
        async voiceStateUpdate(oldState, newState, core) {
            // Ses olayları mantığı
        }
    }
};
