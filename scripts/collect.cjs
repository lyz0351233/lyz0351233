// Read only the public calendar and the language byte counts of public, original projects.
'use strict';
const fs = require('node:fs');
const login = 'lyz0351233';

async function read(url, isAPI = false) {
  const headers = { 'Accept-Language': 'en-US', 'User-Agent': 'smallDuck-profile' };
  if (isAPI) {
    headers.Accept = 'application/vnd.github+json';
    if (process.env.GITHUB_ACTIONS === 'true' && process.env.GH_TOKEN)
      headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw Error('HTTP ' + response.status + ' fetching ' + url);
      return await (isAPI ? response.json() : response.text());
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
}
const api = path => read('https://api.github.com/' + path, true);
function calendar(html) {
  const counts = new Map();
  for (const [, tag, label] of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)<\/tool-tip>/gi)) {
    const id = tag.match(/\bfor="([^"]+)"/)?.[1];
    const prefix = label.trim().match(/^(No|[\d,]+)\s+contributions?\s+on\s/i)?.[1];
    if (id && prefix) counts.set(id, /^no$/i.test(prefix) ? 0 : Number(prefix.replaceAll(',', '')));
  }
  const days = [];
  for (const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/gi)) {
    const date = cell.match(/\bdata-date="([^"]+)"/)[1];
    const id = cell.match(/\sid="([^"]+)"/)?.[1];
    const level = Number(cell.match(/\bdata-level="(\d+)"/)?.[1]);
    const count = counts.get(id);
    if (!Number.isSafeInteger(count) || count < 0 || ![0,1,2,3,4].includes(level)
        || Boolean(level) !== Boolean(count) || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw Error('Cannot verify calendar cell for ' + date + '. Keeping existing artwork.');
    days.push({ date, count, level });
  }
  days.sort((a,b) => a.date.localeCompare(b.date));
  if (days.length < 360 || days.some((d,i) => i && Date.parse(d.date)-Date.parse(days[i-1].date) !== 86400000))
    throw Error('Incomplete contribution calendar. Keeping existing artwork.');
  const asOf = days.at(-1).date;
  const start = Date.parse(asOf) - (52*7 + new Date(asOf).getUTCDay()) * 86400000;
  const weeks = Array.from({length:53}, () => Array(7).fill(null));
  for (const day of days) {
    const offset = (Date.parse(day.date)-start)/86400000;
    if (offset >= 0) weeks[Math.floor(offset/7)][offset%7] = day;
  }
  return { weeks, asOf };
}
async function projects() {
  const languages = new Map();
  let originalRepos = 0;
  for (let page = 1;; page++) {
    const repos = await api('users/' + login + '/repos?type=owner&per_page=100&page=' + page);
    for (const repo of repos) {
      if (repo.private || repo.fork || repo.name.toLowerCase() === login || repo.owner.login.toLowerCase() !== login) continue;
      originalRepos++;
      const langs = await api('repos/' + login + '/' + encodeURIComponent(repo.name) + '/languages');
      for (const [lang, bytes] of Object.entries(langs)) {
        if (!Number.isSafeInteger(bytes) || bytes < 0) throw Error('Malformed language result');
        languages.set(lang, bytes + (languages.get(lang) || 0));
      }
    }
    if (repos.length < 100) break;
  }
  return { originalRepos, languages: Object.fromEntries(languages) };
}
async function collect() {
  const graph = calendar(await read('https://github.com/users/' + login + '/contributions'));
  const info = await projects();
  const data = { login, ...graph, ...info };
  fs.writeFileSync(process.argv[2] || 'data.json', JSON.stringify(data));
  console.log(graph.asOf, info, graph.weeks.flat().filter(d=>d?.count).length, 'active days');
}
if (require.main === module) collect().catch(err => {console.error(err); process.exitCode = 1;});
module.exports = {calendar};

