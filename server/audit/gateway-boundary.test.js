import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const gateway = "server/audit/gateway.js";
function inferenceSurface(source, file) {
  // Type references and the pure JSON Schema helper cannot create a client.
  let code = source.replace(/\/\*\*[\s\S]*?\*\//g, "");
  if (file.endsWith(".d.ts"))
    code = code.replace(
      /import\(["']openai\/resources\/[^"']+["']\)\.\w+/g,
      "",
    );
  if (file === "server/audit/provider.js")
    code = code.replace(
      /import \{ zodTextFormat \} from ["']openai\/helpers\/zod["'];?/g,
      "",
    );
  if (file === "server/audit/budget-pricing.js")
    code = code.replace(/["']https:\/\/api\.openai\.com\/v1\/?["']/g, "");
  return /(?:\b(?:from|import|require)\s*\(?\s*["'](?:openai|@ai-sdk\/openai|@azure\/openai|ai)(?:\/[^"']*)?["']|\b(?:new\s+(?:Azure)?OpenAI|from\s+openai\s+import|import\s+openai)\b|api\.openai\.com|\.openai\.azure\.com|\/(?:v1\/)?(?:responses|chat\/completions|embeddings|audio\/(?:speech|transcriptions)|images\/generations)(?:\/|["'\x60?\s])|\.(?:responses|completions|embeddings)\s*(?:\.|\[)\s*["']?(?:create|parse|stream|inputTokens)|\b(?:generateText|streamText)\s*\()/i.test(
    code,
  );
}
test("only the server gateway can count or dispatch inference in executable repository sources", () => {
  const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8" },
  ).split("\0");
  const offenders = [];
  for (const path of files) {
    if (
      !path ||
      path === gateway ||
      /^(?:dist|tests|node_modules)\//.test(path) ||
      /\.(?:test|spec)\.[^.]+$/.test(path) ||
      !(
        /\.(?:[cm]?[jt]sx?|py|ps1|cmd|bat|sh|lua|ya?ml|html)$/i.test(path) ||
        path === "package.json"
      )
    )
      continue;
    const source = readFileSync(
      new URL("../../" + path, import.meta.url),
      "utf8",
    );
    if (
      inferenceSurface(
        path === "package.json"
          ? JSON.stringify(JSON.parse(source).scripts)
          : source,
        path,
      )
    )
      offenders.push(path);
  }
  assert.deepEqual(offenders, []);
  const code = readFileSync(new URL("./gateway.js", import.meta.url), "utf8");
  assert.equal((code.match(/new OpenAI\(/g) ?? []).length, 1);
  assert.equal((code.match(/sdk\.responses\.create\(/g) ?? []).length, 1);
  assert.equal(
    (code.match(/sdk\.responses\.inputTokens\.count\(/g) ?? []).length,
    1,
  );
  assert.doesNotMatch(
    code,
    /sdk\.(?!baseURL\b|responses\.(?:create\(|inputTokens\.count\())/,
  );
  assert.doesNotMatch(
    code,
    /maxRetries\s*:\s*[1-9]|audit-budget-policy\.local|createBudgetAdministration/,
  );
});
test("boundary detects SDK aliases, raw provider calls, count requests and alternate inference clients", () => {
  for (const source of [
    'import O from "openai"',
    'await import("openai/client")',
    'const client=require("openai")',
    'fetch(base + "/v1/responses")',
    "curl https://api.openai.com/v1/chat/completions",
    "client.responses.inputTokens.count(x)",
    "client.chat.completions.create(x)",
    "from openai import OpenAI",
    'import { openai } from "@ai-sdk/openai"',
  ])
    assert.equal(
      inferenceSurface(source, "scripts/alternate.js"),
      true,
      source,
    );
});
test("the historical CLI command with ordinary website credentials has no live mode", () => {
  const r = spawnSync(process.execPath, ["scripts/check-audit-live.js"], {
    cwd: root,
    encoding: "utf8",
    env: {
      SystemRoot: process.env.SystemRoot,
      OPENAI_API_KEY: "offline-placeholder",
      AUDIT_ANALYSIS_ENABLED: "true",
    },
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /disabled by default/);
  assert.equal(r.stdout, "");
});
