'use strict';
const {EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,ModalBuilder,TextInputBuilder,TextInputStyle,
    StringSelectMenuBuilder,RoleSelectMenuBuilder,ChannelSelectMenuBuilder,ChannelType}=require('discord.js');
const ack=require('../interactionGuvenligi');
const db=require('../veritabani');
const {modulYetkisiVar}=require('../yonetimYetkisi');
const policy=require('../ticketPolitikasi');
const { EMOJILER, btnEmoji } = require('../emojiler');
const row=(...items)=>new ActionRowBuilder().addComponents(...items);
const button=(id,label,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const inherited=value=>value==null?'Varsayılan':value?'Evet':'Hayır';
const destination=(value,role=false)=>value?(role?`<@&${value}>`:`<#${value}>`):'Varsayılan';
const categoryByCode=(s,code)=>{const c=policy.kategoriler(s).find(k=>k.value===code);if(!c)policy.hata('Kategori artık mevcut değil. Listeyi yeniden açın.');return c;};
function panelOlustur(s,page='ana',{code=null,index=0}={}) {
    const t=s.ticket||{},list=policy.kategoriler(s);let title=`${EMOJILER.ticket} Ticket Yönetimi`,description='',components=[];
    if(page==='ana') {
        description=`Kategori sayısı: ${list.length}\nGenel ayarlar varsayılandır; kategoriler yalnız seçilen alanları değiştirir.`;
        components=[row(button('ayar_ticket_genel','Genel Ayarlar'),button('ayar_ticket_kategoriler','Kategoriler'),button('ayar_ana_menuye_don','Ana Menü'))];
    } else if(page==='genel') {
        title=`${EMOJILER.ticket} Ticket • Genel Ayarlar`;
        description=`Yetkili rol: ${destination(t.yetkiliRolId,true)}\nAçık kategori: ${destination(s.ticket_kategori_acik)}\nArşiv: ${destination(s.ticket_kategori_kapali)}\nKullanıcı kapatma: ${!t.sadeceYetkiliKapatabilir?'Evet':'Hayır'}\nAI: ${t.yapayZekaAktif?'Açık':'Kapalı'}`;
        components=[row(new RoleSelectMenuBuilder().setCustomId('ayar_ticket_rol').setPlaceholder('Varsayılan Ticket yetkili rolü').setMinValues(0).setMaxValues(1)),
            row(new ChannelSelectMenuBuilder().setCustomId('ayar_ticket_kategori_acik').setPlaceholder('Varsayılan açık Ticket kategorisi').addChannelTypes(ChannelType.GuildCategory).setMinValues(0).setMaxValues(1)),
            row(new ChannelSelectMenuBuilder().setCustomId('ayar_ticket_kategori_kapali').setPlaceholder('Varsayılan arşiv kategorisi').addChannelTypes(ChannelType.GuildCategory).setMinValues(0).setMaxValues(1)),
            row(button('ayar_ticket_yetkili','Kullanıcı kapatma: '+(!t.sadeceYetkiliKapatabilir?'Evet':'Hayır')),button('ayar_ticket_ai','AI: '+(t.yapayZekaAktif?'Açık':'Kapalı'))),
            row(button('ayar_ticket_ana_sayfa','Ticket Yönetimi'))];
    } else if(page==='kategoriler') {
        title=`${EMOJILER.ticket} Ticket • Kategoriler`;
        index=Math.max(0,Math.min(Number(index)||0,Math.max(0,Math.ceil(list.length/25)-1)));
        description=`Toplam: ${list.length} • Sayfa ${index+1}/${Math.max(1,Math.ceil(list.length/25))}\nKategori seçerek düzenleyebilir veya silebilirsiniz. Silme mevcut Ticket kayıtlarını değiştirmez.`;
        const slice=list.slice(index*25,index*25+25);
        if(slice.length)components.push(row(new StringSelectMenuBuilder().setCustomId('ayar_ticket_ksec').setPlaceholder('Düzenlenecek kategori').addOptions(slice.map(k=>({label:String(k.label).slice(0,100),value:k.value,description:String(k.description||k.value).slice(0,100)})))));
        components.push(row(button('ayar_ticket_kat_ekle','Kategori Ekle',ButtonStyle.Success),button('ayar_ticket_ana_sayfa','◀ Geri (Ticket Yönetimi)',ButtonStyle.Secondary)));
        if(list.length>25)components.push(row(button(`ayar_ticket_ksayfa:${Math.max(0,index-1)}`,'Önceki').setDisabled(index===0),button(`ayar_ticket_ksayfa:${index+1}`,'Sonraki').setDisabled((index+1)*25>=list.length)));
    } else {
        const c=categoryByCode(s,code);title=`${EMOJILER.ticket} Ticket • Kategori`;
        description=`**${c.label}**\n${c.description||'Açıklama yok.'}\nKod: \`${c.value}\`\nYetkili rol: ${destination(c.yetkiliRolId,true)}\nAçık kategori: ${destination(c.acikKategoriId)}\nArşiv: ${destination(c.kapaliKategoriId)}\nKullanıcı kapatma: ${inherited(c.kullaniciKapatabilir)}\nAI: ${c.yapayZekaAktif==null?'Varsayılan':c.yapayZekaAktif?'Açık':'Kapalı'}`;
        if(page==='politika') {
            for(const [field,label,yes,no] of [['kapat','Kullanıcı kapatma','Evet','Hayır'],['ai','AI','Açık','Kapalı']]) {
                const value=c[field==='kapat'?'kullaniciKapatabilir':'yapayZekaAktif'];
                components.push(row(new StringSelectMenuBuilder().setCustomId(`ayar_ticket_k${field}:${code}`).setPlaceholder(label).addOptions([
                    {label:'Varsayılanı kullan',value:'inherit',default:value==null},{label:yes,value:'true',default:value===true},{label:no,value:'false',default:value===false}])));
            }
            components.push(row(button(`ayar_ticket_kac:${code}`,'◀ Geri (Kategoriye Dön)',ButtonStyle.Secondary),button('ayar_ticket_kategoriler','◀ Kategoriler Listesi',ButtonStyle.Secondary)));
        } else {
            components=[row(new RoleSelectMenuBuilder().setCustomId(`ayar_ticket_krol:${code}`).setPlaceholder('Özel yetkili rolü (temizle: varsayılan)').setMinValues(0).setMaxValues(1)),
                row(new ChannelSelectMenuBuilder().setCustomId(`ayar_ticket_kacik:${code}`).setPlaceholder('Özel açık kategori (temizle: varsayılan)').addChannelTypes(ChannelType.GuildCategory).setMinValues(0).setMaxValues(1)),
                row(new ChannelSelectMenuBuilder().setCustomId(`ayar_ticket_kkapali:${code}`).setPlaceholder('Özel arşiv (temizle: varsayılan)').addChannelTypes(ChannelType.GuildCategory).setMinValues(0).setMaxValues(1)),
                row(button(`ayar_ticket_kmetin:${code}`,'Ad / Açıklama'),button(`ayar_ticket_kpolitika:${code}`,'Kapatma / AI'),button(`ayar_ticket_ksil:${code}`,'Sil',ButtonStyle.Danger)),
                row(button('ayar_ticket_kategoriler','◀ Geri (Kategoriler)',ButtonStyle.Secondary),button('ayar_ticket_ana_sayfa','◀ Ticket Yönetimi',ButtonStyle.Secondary))];
        }
    }
    return {content:'',embeds:[new EmbedBuilder().setColor('#2b2d31').setTitle(title).setDescription(description).setFooter({text:'Yukiora Tech'})],components,allowedMentions:policy.SAFE_MENTIONS};
}
function modalMi(id) {return id==='ayar_ticket_kat_ekle' || id.startsWith('ayar_ticket_kmetin:');}
async function modalAc(i) {
    const create=i.customId==='ayar_ticket_kat_ekle',code=create?null:i.customId.slice('ayar_ticket_kmetin:'.length);
    if(!create && !policy.CODE.test(code))policy.hata('Geçersiz kategori kodu.');
    const modal=new ModalBuilder().setCustomId(create?'ayar_modal_ayar_ticket_kat':`ayar_modal_ayar_ticket_duzenle:${code}`).setTitle(create?'Yeni Ticket kategorisi':'Kategori adını / açıklamasını düzenle');
    modal.addComponents(row(new TextInputBuilder().setCustomId('k_label').setLabel('Adı').setStyle(TextInputStyle.Short).setMaxLength(100).setRequired(true)));
    if(create)modal.addComponents(row(new TextInputBuilder().setCustomId('k_value').setLabel('Sabit kod (yalnız oluştururken)').setStyle(TextInputStyle.Short).setMaxLength(60).setRequired(true)));
    modal.addComponents(row(new TextInputBuilder().setCustomId('k_description').setLabel('Açıklama').setStyle(TextInputStyle.Short).setMaxLength(100).setRequired(false)));
    return ack.modalGoster(i,modal);
}
async function staffContext(i) {
    const member=await policy.guncelUye(i),roles=await i.guild.roles.fetch();
    return {guild:i.guild,user:i.user,memberPermissions:member.permissions,
        member:{roles:{cache:new Map([...member.roles.cache].filter(([id])=>roles.get(id)?.guild?.id===i.guild.id))}}};
}
async function show(i,page='ana',options={}) {
    const ctx=await staffContext(i),s=await db.veriyiGetir(i.guildId);
    if(!modulYetkisiVar(ctx,s,'ticket'))policy.hata('Ticket ayar yetkiniz yok.');
    return ack.yanitiDuzenle(i,panelOlustur(s,page,options));
}
async function etkilesimiIsle(i) {
    try {
        // Forms are an immediate ACK. Fresh guild membership and RBAC are checked on submit.
        if(i.isButton?.() && modalMi(i.customId))return await modalAc(i);
        await ack.ackDogrula(i);
        const id=i.customId;
        if(id==='ayar_ticket_ana_sayfa')return show(i);
        if(id==='ayar_ticket_genel')return show(i,'genel');
        if(['ayar_ticket_kategoriler','ayar_ticket_kat_sil'].includes(id))return show(i,'kategoriler');
        if(id.startsWith('ayar_ticket_ksayfa:'))return show(i,'kategoriler',{index:Number(id.split(':')[1])});
        if(id==='ayar_ticket_ksec')return show(i,'kategori',{code:i.values[0]});
        if(id.startsWith('ayar_ticket_kac:'))return show(i,'kategori',{code:id.split(':')[1]});
        if(id.startsWith('ayar_ticket_kpolitika:'))return show(i,'politika',{code:id.split(':')[1]});
        const ctx=await staffContext(i);
        const role=id==='ayar_ticket_rol'||id.startsWith('ayar_ticket_krol:');
        const channel=['ayar_ticket_kategori_acik','ayar_ticket_kategori_kapali'].includes(id)||/^ayar_ticket_k(?:acik|kapali):/.test(id);
        const selection=i.values?.[0]||null;
        if(selection && role && !await policy.rolGetir(i.guild,selection))policy.hata('Bu sunucuya ait geçerli bir destek rolü seçin.');
        if(selection && channel && !await policy.kategoriGetir(i.guild,selection))policy.hata('Bu sunucuya ait bir Discord kategorisi seçin.');
        let page='genel',code=null;
        await db.ayarlariGuncelle(i.guildId,s=>{
            if(!modulYetkisiVar(ctx,s,'ticket'))policy.hata('Ticket ayar yetkiniz artık yok.');
            if(!s.ticket)s.ticket={};const t=s.ticket;
            if(!Array.isArray(t.kategoriler))t.kategoriler=[];
            if(id==='ayar_ticket_yetkili')t.sadeceYetkiliKapatabilir=!t.sadeceYetkiliKapatabilir;
            else if(id==='ayar_ticket_ai')t.yapayZekaAktif=!t.yapayZekaAktif;
            else if(id==='ayar_ticket_rol')t.yetkiliRolId=selection;
            else if(id==='ayar_ticket_kategori_acik')s.ticket_kategori_acik=selection;
            else if(id==='ayar_ticket_kategori_kapali')s.ticket_kategori_kapali=selection;
            else if(id==='ayar_modal_ayar_ticket_kat'||id.startsWith('ayar_modal_ayar_ticket_duzenle:')) {
                const create=id==='ayar_modal_ayar_ticket_kat';
                const label=i.fields.getTextInputValue('k_label').trim();let description='';
                try{description=i.fields.getTextInputValue('k_description').trim();}catch{/* Pre-v2 form omitted description. */}
                if(!label||label.length>100||description.length>100)policy.hata('Ad ve açıklama en fazla 100 karakter olmalı.');
                if(create) {
                    code=i.fields.getTextInputValue('k_value').normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/\s+/g,'-').replace(/[^\p{L}\p{N}_-]/gu,'').slice(0,60);
                    if(!policy.CODE.test(code))policy.hata('Geçersiz kategori kodu.');
                    if(t.kategoriler.some(k=>k.value===code))policy.hata('Bu kategori kodu zaten kullanılıyor.');
                    if(t.kategoriler.length>=policy.MAX_CATEGORIES)policy.hata(`En fazla ${policy.MAX_CATEGORIES} kategori eklenebilir.`);
                    t.kategoriler.push({label,value:code,description,yetkiliRolId:null,acikKategoriId:null,kapaliKategoriId:null,kullaniciKapatabilir:null,yapayZekaAktif:null});
                } else {code=id.split(':')[1];Object.assign(categoryByCode(s,code),{label,description});}
                page='kategori';
            } else if(id==='ayar_ticket_kat_onay'||id.startsWith('ayar_ticket_ksil:')) {
                code=id==='ayar_ticket_kat_onay'?selection:id.split(':')[1];categoryByCode(s,code);
                t.kategoriler=t.kategoriler.filter(k=>k.value!==code);page='kategoriler';code=null;
            } else {
                const match=/^ayar_ticket_k(rol|acik|kapali|kapat|ai):(.+)$/.exec(id);
                if(!match)policy.hata('Geçersiz Ticket ayar işlemi.');
                code=match[2];const c=categoryByCode(s,code),field={rol:'yetkiliRolId',acik:'acikKategoriId',kapali:'kapaliKategoriId',kapat:'kullaniciKapatabilir',ai:'yapayZekaAktif'}[match[1]];
                if(['kapat','ai'].includes(match[1])) {
                    if(!['inherit','true','false'].includes(selection))policy.hata('Geçersiz politika seçimi.');
                    c[field]=selection==='inherit'?null:selection==='true';page='politika';
                } else {c[field]=selection;page='kategori';}
            }
        });
        return show(i,page,{code});
    } catch(error) {
        return ack.guvenliHataYaniti(i,error instanceof policy.TicketPolitikaHatasi?error.message:'Ticket ayarı kaydedilemedi. Güncel paneli yeniden açın.');
    }
}
module.exports={etkilesimiIsle,altMenuyuGoster:async i=>{await ack.ackDogrula(i);return show(i);},modalMi,panelOlustur};
