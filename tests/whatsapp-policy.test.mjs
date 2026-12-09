import test from "node:test";
import assert from "node:assert/strict";
import { isWithinServiceWindow, maySendTemplate, isValidMetaStatusTransition, isWithinBusinessHours, MEDIA_TYPES } from "../app/lib/whatsapp-policy.mjs";

test("service window allows only messages within the previous 24 hours", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  assert.equal(isWithinServiceWindow("2026-12-08T12:00:01Z", now), true);
  assert.equal(isWithinServiceWindow("2026-12-08T12:00:00Z", now), false);
  assert.equal(isWithinServiceWindow("2026-12-09T12:01:00Z", now), false);
  assert.equal(isWithinServiceWindow(null, now), false);
});
test("proactive templates require both Meta approval and recorded consent", () => {
  assert.equal(maySendTemplate({approved:true, consent:true}), true);
  assert.equal(maySendTemplate({approved:false, consent:true}), false);
  assert.equal(maySendTemplate({approved:true, consent:false}), false);
});
test("message statuses do not move backward or overwrite terminal states", () => {
  assert.equal(isValidMetaStatusTransition("sent", "delivered"), true);
  assert.equal(isValidMetaStatusTransition("read", "delivered"), false);
  assert.equal(isValidMetaStatusTransition("delivered", "sent"), false);
  assert.equal(isValidMetaStatusTransition("sent", "failed"), true);
});
test("only supported official Cloud API message types are enabled", () => {
  for (const type of ["text","image","audio","video","document","template"]) assert.equal(MEDIA_TYPES.has(type), true);
  assert.equal(MEDIA_TYPES.has("qr_automation"), false);
});
test("consent remains mandatory for proactive sends and revoked consent blocks templates", () => {
  assert.equal(maySendTemplate({approved:true, consent:false}), false);
  assert.equal(maySendTemplate({approved:true, consent:true, revoked:true}), false);
});
test("business hours use the configured timezone and day intervals", () => {
  const schedule = { 1: [{open:"09:00",close:"17:00"}] };
  assert.equal(isWithinBusinessHours(schedule, "America/Sao_Paulo", new Date("2026-12-07T15:00:00Z")), true);
  assert.equal(isWithinBusinessHours(schedule, "Invalid/Zone", new Date()), false);
});
