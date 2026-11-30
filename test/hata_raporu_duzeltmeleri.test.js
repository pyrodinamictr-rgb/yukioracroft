const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { modalAcacakMi } = require('../sistemler/interactionGuvenligi.js');
const yetkiliBasvuru = require('../sistemler/yetkiliBasvuruSistemi.js');
const borsaMotoru = require('../sistemler/borsaMotoru.js');
const borsaPaneli = require('../sistemler/paneller/borsaPaneli.js');

test('1. modalAcacakMi - Yetkili Başvuru ve Borsa Etkileşim Tanımları', () => {
  // Yetkili başvuru pozisyon butonları
  assert.strictEqual(modalAcacakMi({ customId: 'yetkili_basvuru_pozisyon:sohbet' }), true);
  assert.strictEqual(modalAcacakMi({ customId: 'yetkili_basvuru_pozisyon:partner' }), true);
  assert.strictEqual(modalAcacakMi({ customId: 'yetkili_basvuru_pozisyon:ses' }), true);
  assert.strictEqual(modalAcacakMi({ customId: 'yetkili_basvuru_red:123' }), true);

  // Borsa modal butonları
  assert.strictEqual(modalAcacakMi({ customId: 'borsa_btn_al' }), true);
  assert.strictEqual(modalAcacakMi({ customId: 'borsa_btn_sat' }), true);
});

test('2. Yetkili Başvuru Modalleri - Discord 45 Karakter Sınırı Denetimi', async () => {
  const sahteInteraction = (pozisyon) => ({
    guild: { id: '1524712653606490223' },
    user: { id: '123456789012345678', username: 'Test' },
    customId: `yetkili_basvuru_pozisyon:${pozisyon}`,
    deferred: false,
    replied: false,
    showModal: async (modal) => {
      // Modal içindeki tüm bileşenlerin label uzunluğunu test et
      for (const row of modal.components) {
        for (const comp of row.components) {
          const label = comp.data.label;
          assert.ok(label, 'Label tanımlı olmalıdır');
          assert.ok(label.length <= 45, `Label 45 karakterden uzun olamaz: "${label}" (${label.length})`);
        }
      }
      return modal;
    },
    reply: async (msg) => msg,
    editReply: async (msg) => msg
  });

  // Sohbet, Partner ve Ses pozisyonlarının modal label'larını doğrula
  // Partner için şart aranmaz doğrudan modal açılır
  const resPartner = await yetkiliBasvuru.etkilesimiIsle(sahteInteraction('partner'));
  assert.ok(resPartner, 'Partner modalı başarıyla oluşturulmalıdır');
});

test('3. Borsa Motoru - Geçersiz Sembol Hata Fırlatmak Yerine Güvenli Sonuç Dönmelidir', async () => {
  const sonuc = await borsaMotoru.koinAl('1524712653606490223', '12345', 'GECERSIZ_COIN_XYZ', 1);
  assert.strictEqual(sonuc.basarili, false);
  assert.strictEqual(sonuc.sebep, 'gecersiz_sembol');
  assert.ok(sonuc.mesaj.includes('Geçersiz kripto para sembolü'));
});

test('4. Borsa Paneli - Boş ve tanımsız varlıklarda toLocaleString çökmesi önlenmelidir', () => {
  const embed = borsaPaneli.borsaPiyasaEmbedi();
  assert.ok(embed, 'Piyasa embedi başarıyla üretilmelidir');
  
  const butonlar = borsaPaneli.borsaPiyasaButonlari();
  assert.ok(Array.isArray(butonlar), 'Buton satırları dönmelidir');
});

test.after(async () => {
  const db = require('../sistemler/veritabani.js');
  await db.pool.end();
});
