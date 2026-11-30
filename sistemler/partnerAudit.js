'use strict';
function event(type,{guildId,targetGuildId,actorId,recordId,errorCode}={}) { return Object.freeze({type,guildId,targetGuildId,actorId,recordId,errorCode:errorCode||null,at:Date.now()}); }
async function emit(sink,auditEvent){ try { if(sink) await sink(auditEvent); } catch { /* Audit delivery is intentionally isolated from business state. */ } }
module.exports={event,emit};
