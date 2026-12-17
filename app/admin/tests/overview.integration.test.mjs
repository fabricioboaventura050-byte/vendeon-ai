import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../../api/admin/overview/route.ts", import.meta.url), "utf8");
const code = stripTypeScriptTypes(source).replace(/^import .*$/gm, "").replace(/^export /gm, "");
async function overview(mode) {
  const fixtures = {
    organizations: [{id:"A"},{id:"B"}],
    admin_company_controls: [{organization_id:"A",status:"suspended"}],
    billing_contracts: [{status:"inactive"},{status:"cancel_requested"},{status:"active"},{status:"canceled"}],
    admin_notifications: [{id:1}],
  };
  const db = { from(table) {
    const data = fixtures[table] ?? [];
    return {
      select(fields, options) { assert.equal(options.count,"exact"); return this; },
      eq(key,id) { assert.equal(key,"admin_user_id"); assert.equal(id,"me"); return this; },
      order(key) {
        assert.equal(key, ({admin_company_controls:"changed_at",admin_platform_settings:"updated_at",admin_affiliate_organizations:"assigned_at",admin_notification_reads:"read_at",whatsapp_usage_events:"occurred_at"})[table] ?? "created_at");
        return this;
      },
      limit() {
        const failure = mode === "offline" && table.startsWith("admin_");
        return {data, error:failure,count:data.length + Number(mode==="partial" && ["admin_company_controls","billing_payments"].includes(table))};
      }
    };
  }};
  return runInNewContext(code+"\nGET({})",{
    requirePlatformAdmin:()=>({db,userId:"me"}),isDenied:()=>false,NextResponse:{json:x=>x}
  });
}
test("suspensão, associação ausente e estados exatos", async()=>{
  const {datasets,metrics}=await overview("normal");
  assert.equal(datasets.organizations.data[0].admin_status,"suspended");
  assert.equal(datasets.organizations.data[1].admin_status,"active");
  assert.equal(metrics.activeSubscriptions,1);
  assert.equal(metrics.cancellations,1);
  assert.equal(datasets.admin_notification_reads,undefined);
});
for(const mode of ["partial","offline"]) test("consulta "+mode,async()=>{
  const {datasets,metrics}=await overview(mode);
  assert.equal(datasets.organizations.data[1].admin_status,"Indisponível");
  assert.equal(metrics.profitMonth,null);
  if(mode==="offline") assert.equal(metrics.unreadNotifications,null);
});
