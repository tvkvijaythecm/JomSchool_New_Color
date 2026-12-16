const fs = require("node:fs");
const url = process.env.API_URL;
if (!/^https:\/\/[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/.test(url))
  throw Error("Invalid verification endpoint");
const config = "assets/campus-whatsapp.js";
const worker = "campus-sw.js";
const source = fs.readFileSync(config, "utf8");
const cache = fs.readFileSync(worker, "utf8");
const endpoint = /^export const whatsappApiUrl = "[^"]*";/m;
const version = /const buildVersion = "campus-pro-(\d+)";/;
if (!endpoint.test(source) || !version.test(cache)) throw Error("Unexpected app configuration");
const updated = source.replace(endpoint, `export const whatsappApiUrl = "${url}";`);
if (source !== updated) {
  fs.writeFileSync(config, updated);
  fs.writeFileSync(worker, cache.replace(version, (_, n) => `const buildVersion = "campus-pro-${Number(n)+1}";`));
}
