import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const dryRun = args.length === 1 && args[0] === "--dry-run";
const {
  TEYVAT_BUILD_WORKER_NAME: name = "",
  TEYVAT_BUILD_DOMAIN: domain = "",
  TEYVAT_BUILD_OAUTH_KV_ID: namespace = "",
} = process.env;

if ((args.length && !dryRun) ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name) ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain) ||
    domain.length > 253 || !/^[a-f0-9]{32}$/.test(namespace) || /^0+$/.test(namespace)) {
  console.error("WORKER_DEPLOY_CONFIG_INVALID");
  process.exitCode = 2;
} else {
  const temp = mkdtempSync(join(tmpdir(), "teyvat-worker-deploy-"));
  try {
    const require = createRequire(import.meta.url);
    const config = JSON.parse(readFileSync(new URL("../wrangler.example.jsonc", import.meta.url), "utf-8"));
    config.name = name;
    config.main = fileURLToPath(new URL("../src/worker.ts", import.meta.url));
    config.kv_namespaces[0].id = namespace;
    config.routes = [{ pattern: domain, custom_domain: true }];
    const path = join(temp, "wrangler.json");
    writeFileSync(path, JSON.stringify(config), { mode: 0o600 });

    const wrangler = join(dirname(require.resolve("wrangler/package.json")), "bin", "wrangler.js");
    const command = [wrangler, "deploy", "--config", path];
    if (dryRun) command.push("--dry-run", "--outdir", temp);
    const result = spawnSync(process.execPath, command, {
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: "false",
        WRANGLER_HIDE_BANNER: "true",
        WRANGLER_LOG_PATH: join(temp, "deployment.log"),
      },
      stdio: "ignore",
    });
    if (result.status === 0) {
      console.log(dryRun ? "Worker configuration and bundle verified." : "Worker deployment accepted.");
    } else {
      console.error("WORKER_DEPLOY_FAILED");
      process.exitCode = result.status || 1;
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
