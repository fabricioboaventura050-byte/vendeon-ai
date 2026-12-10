import { performance } from "node:perf_hooks";

const origin = process.argv[2] ?? "http://127.0.0.1:3000";
const total = Number(process.env.LAUNCH_LOAD_REQUESTS ?? 200);
const concurrency = Number(process.env.LAUNCH_LOAD_CONCURRENCY ?? 20);
const paths = ["/comercial", "/comercial/planos"];
const durations = [];
const failures = [];
let next = 0;

async function worker() {
  while (true) {
    const index = next++;
    if (index >= total) return;
    const url = new URL(paths[index % paths.length], origin);
    const started = performance.now();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      await response.arrayBuffer();
      const elapsed = performance.now() - started;
      durations.push(elapsed);
      if (!response.ok) failures.push({ path: url.pathname, status: response.status });
    } catch (error) {
      failures.push({ path: url.pathname, error: error instanceof Error ? error.name : "unknown" });
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
durations.sort((a, b) => a - b);
const percentile = (p) => durations.length ? durations[Math.min(durations.length - 1, Math.ceil(durations.length * p) - 1)] : Infinity;
const result = {
  origin,
  total,
  concurrency,
  successes: total - failures.length,
  failures: failures.length,
  p50_ms: Math.round(percentile(0.50)),
  p95_ms: Math.round(percentile(0.95)),
  max_ms: Math.round(durations.at(-1) ?? Infinity),
  sample_errors: failures.slice(0, 5),
};
console.log(JSON.stringify(result, null, 2));
if (failures.length || percentile(0.95) > 2000 || (durations.at(-1) ?? Infinity) > 10_000) process.exitCode = 1;
