import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const forbiddenKeys = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "META_APP_SECRET",
  "WHATSAPP_VERIFY_TOKEN",
  "ASAAS_SANDBOX_API_KEY",
  "ASAAS_SANDBOX_WEBHOOK_TOKEN",
  "OPENAI_API_KEY",
];
const assignment = new RegExp(
  "(?:" + forbiddenKeys.join("|") + ")[ \\t]*=[ \\t]*([^\\r\\n \\t#\\\"'\x60]{16,})",
  "g"
);
const privateKeyHeader = new RegExp(
  ["-----BEGIN", "(?:(?:RSA|EC|OPENSSH)\\s+)?PRIVATE", "KEY-----"].join("\\s+"),
  "m"
);
const tokenPrefixes = ["gh" + "p_", "gh" + "o_", "github" + "_pat_", "xox" + "[baprs]-"];
const tokenPattern = new RegExp("(?:" + tokenPrefixes.join("|") + ")[A-Za-z0-9_-]{20,}");
const findings = [];

for (const path of tracked) {
  let bytes;
  try {
    bytes = readFileSync(path);
  } catch {
    continue;
  }
  if (bytes.length > 2_000_000 || bytes.includes(0)) continue;
  const content = bytes.toString("utf8");
  if (privateKeyHeader.test(content)) findings.push({ path, rule: "private-key" });
  if (tokenPattern.test(content)) findings.push({ path, rule: "provider-token" });
  if (assignment.test(content)) findings.push({ path, rule: "server-secret-assignment" });
  assignment.lastIndex = 0;
  tokenPattern.lastIndex = 0;
}

if (findings.length) {
  for (const finding of findings) process.stderr.write(`Potential secret: ${finding.rule} in ${finding.path}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Secret scan passed for ${tracked.length} tracked files (working tree only; no history scan).\n`);
}
