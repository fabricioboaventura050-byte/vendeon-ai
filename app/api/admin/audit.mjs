export async function writeAudit(db, actorId, action, details = {}) {
  try {
    const { error } = await db.from("admin_audit_logs").insert({ actor_id: actorId, action, details });
    if (error) throw new Error("AUDIT_INSERT_FAILED");
  } catch (error) {
    console.error("Administrative audit insert failed", {
      actorId, action,
      errorType: error instanceof Error ? error.name : "PostgRESTError",
    });
    throw new Error("ADMIN_AUDIT_WRITE_FAILED");
  }
}
