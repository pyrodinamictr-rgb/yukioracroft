'use strict';
const { randomUUID, createHash } = require('node:crypto');
const { ID } = require('./partnerAyarlari');
const APPLICATION = Object.freeze({ PENDING:'pending', PROCESSING:'processing', APPROVED:'approved', REJECTED:'rejected', COMPLETED:'completed' });
const PARTNER = Object.freeze({ ACTIVE:'active', EXPIRED:'expired', INACTIVE:'inactive' });
const MANUAL = Object.freeze({ PENDING:'pending', CLAIMED:'claimed', COMPLETED:'completed', CANCELLED:'cancelled' });
const PUBLICATION = Object.freeze({ NOT_SENT:'not_sent', PUBLISHING:'publishing', PUBLISHED:'published', FAILED:'failed', UNKNOWN:'unknown' });
const TRANSITIONS = Object.freeze({ pending:new Set(['processing']), processing:new Set(['approved','rejected']), approved:new Set(['completed']), rejected:new Set(['completed']), completed:new Set() });
class PartnerCoreError extends Error { constructor(code,message=code){ super(message); this.code=code; } }
function fail(code,message) { throw new PartnerCoreError(code,message); }
function id(value,name='ID') { if(typeof value!=='string'||!ID.test(value)) fail('ID',`${name} geçersiz.`); return value; }
function text(value,name,max) { if(typeof value!=='string'||!value.trim()||value.length>max) fail('CONTENT',`${name} geçersiz.`); return value.trim(); }
function hash(value) { return createHash('sha256').update(value.normalize('NFC').replace(/\r\n?/g,'\n').trim()).digest('hex'); }
function transition(current,next,{reason=null}={}) { if(!TRANSITIONS[current]?.has(next)) fail('STATE',`Geçersiz durum geçişi: ${current} → ${next}`); if(next===APPLICATION.REJECTED && !text(reason,'Red sebebi',1000)) fail('REJECTION_REASON'); return next; }
function application(input,now=Date.now()) { const target=id(input.targetGuildId,'Hedef Guild ID'); return { id:randomUUID(),guild_id:id(input.guildId,'Sunucu ID'),target_id:input.targetId,target_guild_id:target,open_target_guild_id:target,applicant_user_id:id(input.userId,'Kullanıcı ID'),source:input.source||'bot',status:APPLICATION.PENDING,server_name_submitted:text(input.serverName,'Sunucu adı',100),partner_text:text(input.partnerText,'Partner metni',2000),partner_text_hash:hash(input.partnerText),rejection_reason:null,created_at:now,processing_at:null,decided_at:null,completed_at:null,decided_by:null,revision:0 }; }
module.exports={ID,APPLICATION,PARTNER,MANUAL,PUBLICATION,PartnerCoreError,fail,id,text,hash,transition,application};
