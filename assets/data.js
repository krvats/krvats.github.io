/* Turns GitHub API answers into the small, safe shape the desktop uses.
   Used by the browser (os.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.KRDATA = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function str(v, max) { return typeof v === "string" ? v.slice(0, max || 300) : ""; }
  function num(v) { return typeof v === "number" && isFinite(v) ? v : 0; }
  function ghUrl(u) { return typeof u === "string" && /^https:\/\/github\.com\//.test(u) ? u.slice(0, 300) : ""; }
  function httpUrl(u) { return typeof u === "string" && /^https?:\/\//i.test(u) ? u.slice(0, 300) : ""; }

  /* the colours GitHub uses for languages, a few of them nudged to read on a pastel tile */
  var LANG = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#4b8bbe", HTML: "#e34c26", CSS: "#a259ff", Shell: "#89e051",
    PowerShell: "#5391fe", C: "#8d8d8d", "C++": "#f34b7d", "C#": "#9b4f96", Java: "#f89820", Go: "#00add8", Rust: "#dea584",
    Lua: "#6a6fff", Kotlin: "#a97bff", Dart: "#00b4ab", Ruby: "#cc342d", PHP: "#8892bf", Swift: "#f05138", "Jupyter Notebook": "#da5b0b", Batchfile: "#c1f12e"
  };

  function repos(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (r) {
      if (!r || typeof r !== "object" || typeof r.name !== "string" || !r.name) return;
      var lic = r.license && typeof r.license === "object" ? (r.license.spdx_id || r.license.name) : r.license;
      if (lic === "NOASSERTION") lic = "";
      var name = str(r.name, 100);
      out.push({
        name: name,
        description: str(r.description, 300),
        language: str(r.language, 40),
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 8).map(function (t) { return str(t, 40); }).filter(Boolean) : [],
        stars: num(r.stargazers_count != null ? r.stargazers_count : r.stars),
        forks: num(r.forks_count != null ? r.forks_count : r.forks),
        license: str(lic, 40),
        homepage: httpUrl(r.homepage),
        pushed_at: str(r.pushed_at, 40),
        created_at: str(r.created_at, 40),
        url: ghUrl(r.html_url || r.url) || "",
        fork: !!r.fork,
        archived: !!r.archived
      });
    });
    return out;
  }

  /* recent commits, from the public events feed */
  function activity(events) {
    var out = [];
    (Array.isArray(events) ? events : []).forEach(function (ev) {
      if (!ev || ev.type !== "PushEvent" || !ev.repo || typeof ev.repo.name !== "string") return;
      var repo = ev.repo.name.split("/").pop(), p = ev.payload || {}, at = str(ev.created_at, 40);
      var commits = Array.isArray(p.commits) ? p.commits.slice().reverse() : [];
      if (commits.length) {
        commits.forEach(function (c) {
          if (c && typeof c.message === "string") out.push({ repo: repo, msg: str(c.message.split("\n")[0], 120), at: at, sha: str(c.sha, 40).slice(0, 7) });
        });
      } else {
        var n = num(p.size) || num(p.distinct_size);
        out.push({ repo: repo, msg: n ? "pushed " + n + " commit" + (n === 1 ? "" : "s") : "pushed some commits", at: at, sha: str(p.head, 40).slice(0, 7) });
      }
    });
    return out.slice(0, 30);
  }

  /* already-shaped commits: just make them safe */
  function cleanActivity(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (c) {
      if (c && typeof c === "object" && typeof c.msg === "string") out.push({ repo: str(c.repo, 100), msg: str(c.msg, 120), at: str(c.at, 40), sha: str(c.sha, 40).slice(0, 7) });
    });
    return out.slice(0, 30);
  }

  function shape(repoList, eventList) { return { repos: repos(repoList), activity: activity(eventList) }; }

  function valid(d) { return !!d && typeof d === "object" && Array.isArray(d.repos); }

  /* "3 days ago" */
  function rel(iso, now) {
    var t = Date.parse(iso); if (isNaN(t)) return "";
    var s = Math.max(0, ((now || Date.now()) - t) / 1000);
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) { var h = Math.round(s / 3600); return h + (h === 1 ? " hour ago" : " hours ago"); }
    var d = Math.floor(s / 86400);
    if (d === 1) return "yesterday";
    if (d < 14) return d + " days ago";
    if (d < 60) return Math.floor(d / 7) + " weeks ago";
    if (d < 700) return Math.floor(d / 30) + " months ago";
    return Math.floor(d / 365) + " years ago";
  }
  function daysSince(iso, now) { var t = Date.parse(iso); return isNaN(t) ? Infinity : ((now || Date.now()) - t) / 86400000; }

  return { LANG: LANG, repos: repos, activity: activity, cleanActivity: cleanActivity, shape: shape, valid: valid, rel: rel, daysSince: daysSince };
});
