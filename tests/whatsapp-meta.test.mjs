import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { buildMessagePayload, extractWebhookChanges, normalizeStatus, requestGraph, verifyMetaSignature } from "../app/lib/whatsapp-meta.mjs";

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
    version:"v23.0", init:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"text"})}, fetchImpl,
  });
  assert.equal(call.url,"https://graph.facebook.com/v23.0/123/messages");
  assert.equal(call.init.headers.Authorization,"Bearer mock-token");
  assert.equal(JSON.parse(call.init.body).type,"text");
  assert.equal(result.messages[0].id,"wamid.test");
  await assert.rejects(() => requestGraph("../secrets","x",{fetchImpl}));
});
test("Meta rejection is surfaced as a safe API error status", async () => {
  const fetchImpl = async () => ({ok:false,status:400,json:async()=>({error:{message:"invalid parameter"}})});
  await assert.rejects(() => requestGraph("123/messages","x",{fetchImpl}), e => e.status === 502);
});
