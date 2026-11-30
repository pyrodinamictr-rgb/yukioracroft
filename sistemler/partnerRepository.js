'use strict';
// SQL adapter for Partner Core. All mutating callers enter through transaction(),
// which scopes every query to the Yukiora guild and uses FOR UPDATE reads.
const dbDefault=require('./veritabani');
const json=value=>value==null?null:JSON.stringify(value);
const decode=row=>{if(!row)return null;const copy={...row};for(const key of ['invite_metadata','publication_attempt']){if(typeof copy[key]==='string'){try{copy[key]=JSON.parse(copy[key]);}catch{copy[key]=null;}}}return copy;};
function createPartnerRepository(db=dbDefault){
  return { transaction:(guildId,fn)=>db.withTransaction(async connection=>fn(scope(connection,guildId))) };
}
function scope(c,guildId){
  const one=async(sql,args)=>decode((await c.execute(sql,args))[0][0]);
  return {
    getTarget:id=>one('SELECT * FROM partner_hedefleri WHERE guild_id = ? AND target_guild_id = ? FOR UPDATE',[guildId,id]),
    async insertTarget(r){await c.execute('INSERT INTO partner_hedefleri (id,guild_id,target_guild_id,target_guild_name,verified_invite_url,verified_invite_code,invite_metadata,partner_state,publication_state,publication_attempt,published_at,renewal_available_at,active_since,expires_at,first_action_at,last_action_at,last_application_at,last_rejection_at,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[r.id,guildId,r.target_guild_id,r.target_guild_name,r.verified_invite_url,r.verified_invite_code,json(r.invite_metadata),r.partner_state,r.publication_state,json(r.publication_attempt),r.published_at,r.renewal_available_at,r.active_since,r.expires_at,r.first_action_at,r.last_action_at,r.last_application_at||null,r.last_rejection_at||null,0]);return r;},
    saveTarget:async r=>{const [x]=await c.execute('UPDATE partner_hedefleri SET target_guild_name=?,verified_invite_url=?,verified_invite_code=?,invite_metadata=?,partner_state=?,publication_state=?,publication_attempt=?,published_at=?,renewal_available_at=?,active_since=?,expires_at=?,last_action_at=?,last_application_at=?,last_rejection_at=?,revision=revision+1 WHERE id=? AND guild_id=? AND revision=?',[r.target_guild_name,r.verified_invite_url,r.verified_invite_code,json(r.invite_metadata),r.partner_state,r.publication_state,json(r.publication_attempt),r.published_at||null,r.renewal_available_at||null,r.active_since||null,r.expires_at||null,r.last_action_at||null,r.last_application_at||null,r.last_rejection_at||null,r.id,guildId,r.revision]);if(x.affectedRows!==1)throw Object.assign(new Error('Partner revision conflict'),{code:'CONFLICT'});r.revision++;return r;},
    openApplication:id=>one('SELECT * FROM partner_basvurular WHERE guild_id = ? AND open_target_guild_id = ? FOR UPDATE',[guildId,id]),
    application:id=>one('SELECT * FROM partner_basvurular WHERE guild_id = ? AND id = ? FOR UPDATE',[guildId,id]),
    async insertApplication(r){await c.execute('INSERT INTO partner_basvurular (id,guild_id,target_id,target_guild_id,open_target_guild_id,applicant_user_id,source,status,server_name_submitted,partner_text,partner_text_hash,rejection_reason,created_at,processing_at,decided_at,completed_at,decided_by,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[r.id,guildId,r.target_id,r.target_guild_id,r.open_target_guild_id,r.applicant_user_id,r.source,r.status,r.server_name_submitted,r.partner_text,r.partner_text_hash,r.rejection_reason,r.created_at,r.processing_at,r.decided_at,r.completed_at,r.decided_by,0]);return r;},
    saveApplication:async r=>{const [x]=await c.execute('UPDATE partner_basvurular SET open_target_guild_id=?,status=?,rejection_reason=?,processing_at=?,decided_at=?,completed_at=?,decided_by=?,revision=revision+1 WHERE id=? AND guild_id=? AND revision=?',[r.open_target_guild_id,r.status,r.rejection_reason,r.processing_at,r.decided_at,r.completed_at,r.decided_by,r.id,guildId,r.revision]);if(x.affectedRows!==1)throw Object.assign(new Error('Application revision conflict'),{code:'CONFLICT'});r.revision++;return r;},
    blacklist:id=>one('SELECT * FROM partner_guild_blacklist WHERE guild_id = ? AND active_target_guild_id = ? FOR UPDATE',[guildId,id]),
    async blacklistAdd(r){await c.execute('INSERT INTO partner_guild_blacklist (guild_id,target_guild_id,active_target_guild_id,reason,created_by,created_at) VALUES (?,?,?,?,?,?)',[guildId,r.target_guild_id,r.target_guild_id,r.reason,r.created_by,r.created_at]);return r;},
    async blacklistRemove(id,actor,now){const [x]=await c.execute('UPDATE partner_guild_blacklist SET active_target_guild_id=NULL,removed_by=?,removed_at=? WHERE guild_id=? AND active_target_guild_id=?',[actor,now,guildId,id]);return x.affectedRows===1;},
    override:id=>one('SELECT * FROM partner_cooldown_overrides WHERE guild_id = ? AND target_guild_id = ? FOR UPDATE',[guildId,id]),
    manual:id=>one('SELECT * FROM partner_manual_talepleri WHERE guild_id = ? AND id = ? FOR UPDATE',[guildId,id]),
    async insertManual(r){await c.execute('INSERT INTO partner_manual_talepleri (id,guild_id,requester_user_id,source_message_id,status,created_at,claimed_by,claimed_at,completed_at,cancelled_at,target_id,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',[r.id,guildId,r.requester_user_id,r.source_message_id,r.status,r.created_at,null,null,null,null,null,0]);return r;},
    async claimManual(id,actor,now){const [x]=await c.execute("UPDATE partner_manual_talepleri SET status='claimed',claimed_by=?,claimed_at=?,revision=revision+1 WHERE id=? AND guild_id=? AND status='pending'",[actor,now,id,guildId]);return x.affectedRows===1;},
    history:async r=>{await c.execute('INSERT INTO partner_handler_gecmisi (guild_id,target_id,application_id,manual_request_id,actor_user_id,action,created_at,metadata) VALUES (?,?,?,?,?,?,?,?)',[guildId,r.target_id||null,r.application_id||null,r.manual_request_id||null,r.actor_user_id,r.action,r.created_at,json(r.metadata)]);},
    dueTargets:async now=>{const [rows]=await c.execute("SELECT * FROM partner_hedefleri WHERE guild_id=? AND partner_state='active' AND expires_at <= ? FOR UPDATE",[guildId,now]);return rows.map(decode);}
  };
}
module.exports={createPartnerRepository};
