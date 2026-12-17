import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { buildMessagePayload, extractWebhookChanges, normalizeStatus, parseEmbeddedSignupMessage, requestGraph, verifyMetaSignature } from "../app/lib/whatsapp-meta.mjs";

test("webhook signature authenticates the exact raw body", () => {
  const body = '{"object":"whatsapp_business_account"}';
  const sig = "sha256=" + createHmac("sha256", "test-secret").update(body).digest("hex");
  assert.equal(verifyMetaSignature(body, sig, "test-secret"), true);
  assert.equal(verifyMetaSignature(body + " ", sig, "test-secret"), false);
  assert.equal(verifyMetaSignature(body, "sha256=bad", "test-secret"), false);
});
test("webhook parser isolates each official phone number entry", () => {
  const entries = extractWebhookChanges({ object:"whatsapp_business_account", entry:[
    { changes:[{field:"messages",value:{metadata:{phone_number_id:"111"},messages:[{id:"wamid.1",type:"image"}]}}] },
    { changes:[{field:"messages",value:{metadata:{phone_number_id:"222"},statuses:[{id:"wamid.2",status:"read"}]}}] },
  ]});
  assert.deepEqual(entries.map(e=>e.phoneNumberId), ["111","222"]);
});
test("official message payloads preserve supported media ids and templates", () => {
  assert.deepEqual(buildMessagePayload({to:"5511999999999",type:"image",media:{id:"media-1"}}).image, {id:"media-1"});
  assert.deepEqual(buildMessagePayload({to:"5511999999999",type:"audio",media:{id:"media-2"}}).audio, {id:"media-2"});
  assert.equal(buildMessagePayload({to:"5511999999999",type:"text",text:"Olá"}).text.body, "Olá");
  assert.throws(() => buildMessagePayload({to:"x",type:"qr"}));
});
test("Embedded Signup v4 messages accept Meta string payloads and reject foreign origins", () => {
  const event = JSON.stringify({type:"WA_EMBEDDED_SIGNUP",event:"FINISH",data:{phone_number_id:"123",waba_id:"456"}});
  assert.deepEqual(parseEmbeddedSignupMessage("https://www.facebook.com",event), {
    event:"FINISH", phoneNumberId:"123", businessAccountId:"456", isCoexistence:false, businessId:null,
  });
  assert.equal(parseEmbeddedSignupMessage("https://facebook.com.attacker.example",event), null);
  assert.equal(parseEmbeddedSignupMessage("https://www.facebook.com","{bad json"), null);
  assert.equal(parseEmbeddedSignupMessage("https://www.facebook.com",{type:"OTHER"}), null);
});
test("Embedded Signup v5 extracts the Messaging account and confirms Business App coexistence", () => {
  const event = JSON.stringify({
    type:"WA_EMBEDDED_SIGNUP",
    event:"FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
    data:{
      phone_number_id:"12345678",
      messaging_account_ids:["87654321"],
      is_on_biz_app:true,
      business_id:"business-1",
    },
  });
  assert.deepEqual(parseEmbeddedSignupMessage("https://www.facebook.com",event), {
    event:"FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
    phoneNumberId:"12345678",
    businessAccountId:"87654321",
    isCoexistence:true,
    businessId:"business-1",
  });
});
test("Embedded Signup legacy payload cannot authorize v5 coexistence", () => {
  const event = {
    type:"WA_EMBEDDED_SIGNUP",
    event:"FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
    data:{phone_number_id:"123",waba_id:"456"},
  };
  assert.equal(parseEmbeddedSignupMessage("https://www.facebook.com",event).isCoexistence,false);
});
test("status updates are idempotent and monotonic", () => {
  assert.equal(normalizeStatus("sent","delivered"), true);
  assert.equal(normalizeStatus("read","sent"), false);
  assert.equal(normalizeStatus("failed","delivered"), false);
});
test("Graph API simulation checks official host, version, auth and payload", async () => {
  let call;
  const fetchImpl = async (url, init) => {
    call = {url, init};
    return {ok:true, json:async()=>({messages:[{id:"wamid.test"}]})};
  };
  const result = await requestGraph("123/messages","mock-token", {
    version:"v27.0", init:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"text"})}, fetchImpl,
  });
  assert.equal(call.url,"https://graph.facebook.com/v27.0/123/messages");
  assert.equal(call.init.headers.Authorization,"Bearer mock-token");
  assert.equal(JSON.parse(call.init.body).type,"text");
  assert.equal(result.messages[0].id,"wamid.test");
  await assert.rejects(() => requestGraph("../secrets","x",{fetchImpl}));
  await assert.rejects(() => requestGraph("https://evil.test/123/messages","x",{fetchImpl}));
});
test("Meta rejection is surfaced as a safe API error status", async () => {
  const fetchImpl = async () => ({ok:false,status:400,json:async()=>({error:{message:"invalid parameter"}})});
  await assert.rejects(() => requestGraph("123/messages","x",{fetchImpl}), e => e.status === 502);
  const limited = async () => ({ok:false,status:429,json:async()=>({error:{message:"rate limit"}})});
  await assert.rejects(() => requestGraph("123/messages","x",{fetchImpl:limited}), e => e.status === 503);
});

test("v5 requires an unambiguous messaging account and positive app signal", () => {
  const data = { phone_number_id:"12345", messaging_account_ids:["54321"], is_on_biz_app:true };
  const parse = (changes, origin="https://www.facebook.com") => parseEmbeddedSignupMessage(origin, {
    type:"WA_EMBEDDED_SIGNUP", event:"FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", data:{...data,...changes}
  });
  assert.equal(parse({}, "http://www.facebook.com"), null);
  for (const changes of [{is_on_biz_app:false},{messaging_account_ids:[]},{messaging_account_ids:["12","13"]},{waba_id:"12"}])
    assert.equal(parse(changes).isCoexistence,false);
});
test("Graph permits the exact signup, health and template queries only on the official host", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    assert.equal(options.redirect,"error");
    calls.push(url);
    return {ok:true,json:async()=>({})};
  };
  const paths = ["12345/phone_numbers?fields=id&limit=100","12345?fields=id,display_phone_number,verified_name,is_on_biz_app,platform_type","12345?fields=id,is_on_biz_app,platform_type","12345/message_templates?fields=id,name,language,category,status,components&limit=100","12345/subscribed_apps"];
  for (const path of paths) await requestGraph(path,"mock",{fetchImpl});
  for (const path of ["12345?fields=id&access_token=x","12345/register","12345/smb_app_data","//example.com","12345?fields=id#x"])
    await assert.rejects(requestGraph(path,"mock",{fetchImpl}));
  assert.deepEqual(calls, paths.map(path=>"https://graph.facebook.com/v27.0/"+path));
});
