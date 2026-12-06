// Checks every service in status.config.json and updates status.json and history.json.
// Runs on GitHub every few minutes (see check.yml). No packages needed (Node 18+).
//
// To keep the repository quiet, it only writes when something changed
// (a service went up or down) or when the last write is older than 30 minutes.

const fs = require("fs");

const config = JSON.parse(fs.readFileSync("status.config.json", "utf8"));
const read = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return fallback; } };

const previous = read("status.json", { updated: 0, services: [] });
const history = read("history.json", {});
const KEEP_DAYS = 45;
const QUIET_MINUTES = 30;

async function probe(service) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(service.url, {
      method: service.method || "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "jeffnet-status-check" }
    });
    const expected = service.expect || null; // optional: an exact status such as 200
    const good = expected ? response.status === expected : response.status >= 200 && response.status < 400;

    return { up: good, ms: Date.now() - started, code: response.status };
  } catch (error) {
    return { up: false, ms: Date.now() - started, code: 0 };
  } finally {
    clearTimeout(timer);
  }
}

async function check(service) {
  let result = await probe(service);

  // One quick second try, so a single hiccup isn't reported as an outage.
  if (!result.up) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    result = await probe(service);
  }

  return result;
}

(async () => {
  const now = Date.now();
  const results = await Promise.all(config.services.map(check));
  let changed = false;

  const services = config.services.map((service, index) => {
    const before = previous.services.find((item) => item.id === service.id);
    const result = results[index];

    if (!before || before.up !== result.up) {
      changed = true;
    }

    return {
      id: service.id,
      name: service.name,
      up: result.up,
      ms: result.ms,
      code: result.code,
      since: before && before.up === result.up ? before.since : now
    };
  });

  const stale = now - (previous.updated || 0) > QUIET_MINUTES * 60 * 1000;

  if (!changed && !stale) {
    console.log("Nothing changed, nothing saved.");
    return;
  }

  const cutoff = now - KEEP_DAYS * 86400000;

  services.forEach((service) => {
    const list = (history[service.id] || []).filter((row) => row[0] > cutoff);

    list.push([now, service.up ? 1 : 0, service.ms]);
    history[service.id] = list;
  });

  fs.writeFileSync("status.json", JSON.stringify({ updated: now, services }, null, 1) + "\n");
  fs.writeFileSync("history.json", JSON.stringify(history) + "\n");
  console.log("Saved:", services.map((s) => s.name + " " + (s.up ? "up" : "DOWN")).join(", "));
})();
