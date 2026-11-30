'use strict';
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const ID = /^\d{16,22}$/;
const CODE = /^[\p{L}\p{N}_-]{1,60}$/u;
const MAX_CATEGORIES = 250;
const SAFE_MENTIONS = Object.freeze({parse:[],users:[],roles:[],repliedUser:false});
class TicketPolitikaHatasi extends Error {}
function hata(message) { throw new TicketPolitikaHatasi(message); }
const id = value => typeof value === 'string' && ID.test(value) ? value : null;
const boolean = (value,fallback) => typeof value === 'boolean' ? value : fallback;
function kategoriler(ayarlar) {
    return Array.isArray(ayarlar.ticket?.kategoriler) ? ayarlar.ticket.kategoriler : [];
}
function ticketPolitikasiniCoz(ayarlar,konuKodu='genel',{legacy=false}={}) {
    const t=ayarlar.ticket || {}, list=legacy?[]:kategoriler(ayarlar);
    const category=list.find(k=>k.value===konuKodu);
    if (!legacy && (!CODE.test(konuKodu) || (list.length ? !category : konuKodu!=='genel'))) hata('Bu Ticket kategorisi artık mevcut değil. Ticket Aç panelinden yeniden başlayın.');
    const globalRole=id(t.yetkiliRolId),globalOpen=id(ayarlar.ticket_kategori_acik),globalClosed=id(ayarlar.ticket_kategori_kapali);
    return {schemaVersion:1,kategoriKodu:konuKodu || 'genel',kategoriAdi:String(category?.label || 'Genel Destek'),
        yetkiliRolId:id(category?.yetkiliRolId)||globalRole,
        acikKategoriId:id(category?.acikKategoriId)||globalOpen,
        kapaliKategoriId:id(category?.kapaliKategoriId)||globalClosed,
        kullaniciKapatabilir:boolean(category?.kullaniciKapatabilir,!t.sadeceYetkiliKapatabilir),
        yapayZekaAktif:boolean(category?.yapayZekaAktif,!!t.yapayZekaAktif),
        // Frozen, validated fallbacks prevent later settings edits from retargeting an open ticket.
        varsayilanYetkiliRolId:globalRole,varsayilanAcikKategoriId:globalOpen,varsayilanKapaliKategoriId:globalClosed};
}
function snapshotOku(raw) {
    if (raw==null) return null;
    let s;try{s=typeof raw==='string'?JSON.parse(raw):raw;}catch{hata('Ticket politika kaydı doğrulanamadı.');}
    if (!s || s.schemaVersion!==1 || typeof s.kategoriKodu!=='string' || typeof s.kategoriAdi!=='string'
        || typeof s.kullaniciKapatabilir!=='boolean' || typeof s.yapayZekaAktif!=='boolean') hata('Ticket politika kaydı doğrulanamadı.');
    const result={schemaVersion:1,kategoriKodu:s.kategoriKodu,kategoriAdi:s.kategoriAdi,
        kullaniciKapatabilir:s.kullaniciKapatabilir,yapayZekaAktif:s.yapayZekaAktif};
    for(const key of ['yetkiliRolId','acikKategoriId','kapaliKategoriId','varsayilanYetkiliRolId','varsayilanAcikKategoriId','varsayilanKapaliKategoriId']) {
        if (s[key]!=null && !id(s[key])) hata('Ticket politika hedefi doğrulanamadı.');
        result[key]=s[key]??null;
    }
    return result;
}
async function rolGetir(guild,roleId) {
    if (!id(roleId) || roleId===guild.id) return null;
    try {const r=await guild.roles.fetch(roleId,{force:true});return r?.id===roleId && r.guild?.id===guild.id ? r : null;}catch{return null;}
}
async function kategoriGetir(guild,channelId) {
    if (!id(channelId)) return null;
    try {const c=await guild.channels.fetch(channelId,{force:true});return c?.id===channelId && c.guildId===guild.id && c.type===ChannelType.GuildCategory ? c : null;}catch{return null;}
}
async function kaynaklariDogrula(guild,policy) {
    const roleCache=new Map(),channelCache=new Map();
    const role=key=>{if(!roleCache.has(key))roleCache.set(key,rolGetir(guild,key));return roleCache.get(key);};
    const channel=key=>{if(!channelCache.has(key))channelCache.set(key,kategoriGetir(guild,key));return channelCache.get(key);};
    const [globalRole,globalOpen,globalClosed]=await Promise.all([
        role(policy.varsayilanYetkiliRolId),channel(policy.varsayilanAcikKategoriId),channel(policy.varsayilanKapaliKategoriId)]);
    const [selectedRole,selectedOpen,selectedClosed]=await Promise.all([
        role(policy.yetkiliRolId),channel(policy.acikKategoriId),channel(policy.kapaliKategoriId)]);
    return {...policy,yetkiliRolId:(selectedRole||globalRole)?.id||null,
        acikKategoriId:(selectedOpen||globalOpen)?.id||null,kapaliKategoriId:(selectedClosed||globalClosed)?.id||null,
        varsayilanYetkiliRolId:globalRole?.id||null,varsayilanAcikKategoriId:globalOpen?.id||null,varsayilanKapaliKategoriId:globalClosed?.id||null};
}
async function kayitPolitikasiniCoz(guild,ayarlar,kayit) {
    // Snapshot-less legacy tickets deliberately use globals, even if konu_kodu is reused.
    return kaynaklariDogrula(guild,snapshotOku(kayit.ayarSnapshot) || ticketPolitikasiniCoz(ayarlar,kayit.konuKodu,{legacy:true}));
}
async function guncelUye(interaction) {
    try {
        const m=await interaction.guild.members.fetch({user:interaction.user.id,force:true});
        if(m.id!==interaction.user.id || m.guild?.id!==interaction.guild.id) throw new Error('Member');
        return m;
    } catch { hata('Güncel sunucu üyeliğiniz doğrulanamadı. İşlem yapılmadı.'); }
}
function destekYetkisiVar(member,policy) {
    return !!(member.permissions?.has(PermissionFlagsBits.ManageChannels)
        || (policy.yetkiliRolId && member.roles?.cache?.has(policy.yetkiliRolId)));
}
module.exports={ID,CODE,MAX_CATEGORIES,SAFE_MENTIONS,TicketPolitikaHatasi,hata,kategoriler,
    ticketPolitikasiniCoz,snapshotOku,rolGetir,kategoriGetir,kaynaklariDogrula,kayitPolitikasiniCoz,guncelUye,destekYetkisiVar};
