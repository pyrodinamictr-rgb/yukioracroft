'use strict';
const { PartnerCoreError } = require('./partnerCoreModel');
const KEYS=Object.freeze({trigger:'triggerMs',application:'basvuruMs',rejection:'redMs',operation:'islemMs'});
function duration(settings,override,type){ const key=KEYS[type]; if(!key) throw new PartnerCoreError('COOLDOWN_TYPE'); const specific=override?.[`${type}_cooldown_ms`]; return Number.isSafeInteger(specific)&&specific>=0?specific:settings.cooldownlar[key]; }
function remaining(start,durationMs,now=Date.now()){ if(!start||!durationMs) return 0; return Math.max(0,start+durationMs-now); }
function enforce(start,durationMs,now=Date.now()){ const ms=remaining(start,durationMs,now); if(ms) throw new PartnerCoreError('COOLDOWN',`İşlem için ${ms} ms beklenmeli.`); }
function publicationAllowed(state){ return !['publishing','unknown'].includes(state); }
module.exports={KEYS,duration,remaining,enforce,publicationAllowed};
