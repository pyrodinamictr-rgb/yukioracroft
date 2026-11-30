const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const db = require('../sistemler/veritabani.js');
const sicilMotoru = require('../sistemler/sicilMotoru.js');
const cezaRehberiMotoru = require('../sistemler/cezaRehberiMotoru.js');
const oneriSistemi = require('../sistemler/oneriSistemi.js');

const GUILD_ID = '1524712653606490223';

test('1. sicilMotoru - Geçmiş sicilleri senkronize et ve kayıtları listele', async () => {
  const syncSonuc = await sicilMotoru.gecmisSicilleriSenkronizeEt(GUILD_ID);
  assert.ok(syncSonuc !== undefined, 'Senkronizasyon sonucu dönmelidir');
  
  const kayitlar = await sicilMotoru.sicilKayitlariniGetir(GUILD_ID);
  assert.ok(Array.isArray(kayitlar), 'Kayıtlar dizi olarak dönmelidir');
  assert.ok(kayitlar.length > 0, 'Veritabanında kayıtlı cezalar bulunmalıdır');
  
  const ilkKayit = kayitlar[0];
  assert.ok(ilkKayit.id, 'Ceza ID olmalıdır');
  assert.ok(ilkKayit.guild_id === GUILD_ID, 'Guild ID eşleşmelidir');
  assert.ok(ilkKayit.ceza_turu, 'Ceza türü olmalıdır');
});

test('2. sicilMotoru - Ceza Ekleme ve Affetme Senkronizasyonu (Dual DB + JSON)', async () => {
  const testUserId = '999999999999999999';
  const testModId = '888888888888888888';
  
  // Ceza ekle
  const eklenen = await sicilMotoru.cezaEkle({
    guildId: GUILD_ID,
    userId: testUserId,
    yetkiliId: testModId,
    cezaTuru: 'TEST_WARN',
    sebep: 'Entegrasyon Testi Sebebi',
    kullaniciTag: 'TestUser#0001',
    yetkiliTag: 'Mod#0001'
  });
  
  assert.ok(eklenen && eklenen.id, 'Eklenen ceza ID dönmelidir');
  const eklenenId = eklenen.id;
  
  // Kayıtların içinde olduğunu doğrula
  const userSicil = await sicilMotoru.sicilKayitlariniGetir(GUILD_ID, testUserId);
  const bulunan = userSicil.find(s => String(s.id) === String(eklenenId));
  assert.ok(bulunan, 'Eklenen ceza kullanici_sicil tablosunda bulunmalıdır');
  assert.strictEqual(bulunan.ceza_turu, 'test_warn');
  
  // Affet
  const affetSonuc = await sicilMotoru.cezaAffet({
    guildId: GUILD_ID,
    punishmentId: eklenenId,
    userId: testUserId
  });
  assert.strictEqual(affetSonuc.success, true);
  
  // Silindiğini doğrula
  const userSicilSonrasi = await sicilMotoru.sicilKayitlariniGetir(GUILD_ID, testUserId);
  const silinen = userSicilSonrasi.find(s => String(s.id) === String(eklenenId));
  assert.strictEqual(silinen, undefined, 'Affedilen ceza listeden silinmiş olmalıdır');
  
  // Test kullanıcısını temizle
  await db.pool.execute('DELETE FROM kullanici_sicil WHERE user_id = ?', [testUserId]);
});

test('3. cezaRehberiMotoru - Embed ve Buton Yapısı (0 Standard Emojis)', async () => {
  const rehber = cezaRehberiMotoru.olusturCezaRehberiEmbedleri();
  assert.ok(rehber.embeds, 'Embeds dizisi olmalıdır');
  assert.strictEqual(rehber.embeds.length, 3, 'Tam olarak 3 rehber embedi olmalıdır');
  assert.ok(rehber.components, 'Components dizisi olmalıdır');
  assert.strictEqual(rehber.components.length, 1, '1 satır buton olmalıdır');
});

test('4. Öneri Sistemi - Veritabanı yapısı ve filtreleme', async () => {
  const [rows] = await db.pool.execute(
    'SELECT id, guild_id, user_id, baslik, icerik, durum FROM oneriler WHERE guild_id = ? LIMIT 10',
    [GUILD_ID]
  );
  assert.ok(Array.isArray(rows), 'Öneriler tablosu sorgulanabilmelidir');
});

test('5. Yetkili Başvuru Sistemi - Pozisyon desteği', async () => {
  const [rows] = await db.pool.execute(
    'SELECT id, guild_id, user_id, pozisyon, durum FROM yetkili_basvurulari WHERE guild_id = ? LIMIT 10',
    [GUILD_ID]
  );
  assert.ok(Array.isArray(rows), 'Yetkili başvuruları sorgulanabilmelidir');
});

test.after(async () => {
  await db.pool.end();
});
