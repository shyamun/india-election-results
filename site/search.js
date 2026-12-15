"use strict";
// Plain-text search across every election, seat, candidate (winners and runners-up), party,
// state and year. Reads data/search.json the first time someone uses a search box.
// Loaded before app.js; it uses app.js's helpers (esc, enc, fmt, dot, getJSON, loadIndex...).

let SEARCH = null;
async function loadSearch() {
  if (SEARCH) return SEARCH;
  const [S, idx] = await Promise.all([getJSON("data/search.json"), loadIndex()]);
  const seats = S.s.map(([name, state, kind, rows]) => ({
    name, state, kind, key: " " + name.toLowerCase().replace(/[^a-z0-9]+/g, " "),
    rows: rows.map(([e, no, wn, wp, rn, rp]) => ({ id: S.e[e], no, wn, wp, rn, rp, wk: " " + wn.toLowerCase().replace(/[^a-z0-9]+/g, " "), rk: " " + rn.toLowerCase().replace(/[^a-z0-9]+/g, " ") })),
  }));
  const byId = new Map(idx.elections.map((e) => [e.id, e]));
  const abbr = new Map(Object.keys(S.p).map((k) => [k.toLowerCase(), k]));
  SEARCH = { seats, parties: S.p, byId, abbr, idx };
  return SEARCH;
}

const STOP = new Set("a an and the of in on for to at by with from vs versus result results election elections poll polls seat seats constituency constituencies who won win winner winners party parties candidate candidates state show me find".split(" "));
const STATE_WORDS = {
  up: "Uttar Pradesh", mp: "Madhya Pradesh", ap: "Andhra Pradesh", tn: "Tamil Nadu", wb: "West Bengal", hp: "Himachal Pradesh",
  jk: "Jammu & Kashmir", "j & k": "Jammu & Kashmir", "jammu and kashmir": "Jammu & Kashmir", kashmir: "Jammu & Kashmir", uk: "Uttarakhand", uttaranchal: "Uttarakhand",
  orissa: "Odisha", bengal: "West Bengal", "new delhi": "Delhi", nct: "Delhi", pondicherry: "Puducherry", ts: "Telangana", mh: "Maharashtra",
  ka: "Karnataka", kl: "Kerala", gj: "Gujarat", rj: "Rajasthan", pb: "Punjab", hr: "Haryana", br: "Bihar", jh: "Jharkhand", cg: "Chhattisgarh", chattisgarh: "Chhattisgarh",
};
const TYPE_WORDS = [
  ["lok sabha", "lok_sabha"], ["general election", "lok_sabha"], ["general", "lok_sabha"], ["parliament", "lok_sabha"], ["parliamentary", "lok_sabha"], ["ls", "lok_sabha"], ["mps", "lok_sabha"], ["mp seat", "lok_sabha"],
  ["vidhan sabha", "assembly"], ["legislative assembly", "assembly"], ["assembly", "assembly"], ["mla", "assembly"], ["mlas", "assembly"], ["state election", "assembly"],
  ["local body", "local"], ["local", "local"], ["panchayat", "local"], ["municipality", "local"], ["municipal", "local"], ["corporation", "local"], ["ward", "local"],
];
// Everyday names for parties, mapped to the short names in the data.
const PARTY_WORDS = {
  congress: "INC", "indian national congress": "INC", "bharatiya janata party": "BJP", "bjp": "BJP", "bharatiya janata": "BJP",
  trinamool: "AITC", tmc: "AITC", "trinamool congress": "AITC", "aam aadmi party": "AAP", "aam aadmi": "AAP",
  "cpi(m)": "CPM", cpim: "CPM", "cpi m": "CPM", marxist: "CPM", communist: "CPI", samajwadi: "SP", "samajwadi party": "SP",
  "bahujan samaj": "BSP", "bahujan samaj party": "BSP", aiadmk: "ADMK", "anna dmk": "ADMK", "shiv sena": "SHS", shivsena: "SHS",
  "shiv sena ubt": "SHSUBT", "sena ubt": "SHSUBT", ubt: "SHSUBT", jdu: "JD(U)", "jd u": "JD(U)", "janata dal united": "JD(U)", jds: "JD(S)", "jd s": "JD(S)", "janata dal secular": "JD(S)",
  brs: "BHRS", "bharat rashtra samithi": "BHRS", "telangana rashtra samithi": "TRS", ysrcp: "YSRCP", ycp: "YSRCP", "ysr congress": "YSRCP", ysr: "YSRCP",
  "telugu desam": "TDP", "biju janata dal": "BJD", "jharkhand mukti morcha": "JMM", "muslim league": "IUML", mim: "AIMIM", owaisi: "AIMIM",
  "national conference": "JKN", akali: "SAD", "akali dal": "SAD", "shiromani akali dal": "SAD", ljp: "LJPRV", janasena: "JSP", "jana sena": "JSP",
  npp: "NPEP", "jan sangh": "BJS", "janata party": "JNP", "janata dal": "JD", "nationalist congress": "NCP", "rashtriya janata dal": "RJD",
  independent: "IND", independents: "IND", tvk: "TVK", "tamilaga vettri kazhagam": "TVK", dravida: "DMK",
};

const allStates = (idx) => [...new Set(idx.elections.map((e) => e.state).filter(Boolean))];

// Splits a query into years, a state, an election type, a party and the leftover words.
function parseQuery(raw, S) {
  let t = " " + String(raw || "").toLowerCase().replace(/&/g, " & ").replace(/[^a-z0-9()&]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  const out = { years: [], state: null, type: null, party: null, words: [] };
  const take = (phrase) => {
    const k = " " + phrase + " ";
    if (!t.includes(k)) return false;
    t = t.replace(k, " ");
    return true;
  };
  t = t.replace(/ (19[5-9]\d|20[0-3]\d) /g, (m, y) => { out.years.push(+y); return " "; }).replace(/ (19[5-9]\d|20[0-3]\d) /g, (m, y) => { out.years.push(+y); return " "; });
  const states = allStates(S.idx).concat(Object.keys(FORMER)).map((n) => [n.toLowerCase().replace(/&/g, " & ").replace(/[^a-z0-9&]+/g, " ").trim(), n])
    .concat(Object.entries(STATE_WORDS)).sort((a, b) => b[0].length - a[0].length);
  for (const [k, n] of states) if (take(k.replace(/ & /g, " & ").replace(/\s+/g, " "))) { out.state = n; break; }
  for (const [k, ty] of TYPE_WORDS) if (take(k)) { out.type = ty; break; }
  for (const [k, p] of Object.entries(PARTY_WORDS).sort((a, b) => b[0].length - a[0].length)) if (take(k)) { out.party = p; break; }
  const rest = [];
  for (const w of t.trim().split(" ").filter(Boolean)) {
    if (!out.party && S.abbr.has(w) && !STOP.has(w) && w.length > 1 && !/^\d+$/.test(w)) out.party = S.abbr.get(w);
    else if (!STOP.has(w)) rest.push(w);
  }
  out.words = rest;
  return out;
}

const seatHref = (id, state, no, name) => "#/e/" + enc(id) + "/c/" + enc(state) + "/" + no + "/" + enc(name);
const KIND_NAME = { ls: "Lok Sabha seat", ae: "Assembly seat" };

// All results for a query, grouped. Each item: { href, title, sub, icon }.
function runSearch(q, S) {
  const P = parseQuery(q, S);
  const groups = { elections: [], parties: [], states: [], seats: [], people: [] };
  const words = P.words;
  const yearOk = (y) => !P.years.length || P.years.includes(y);
  const has = (key, ws) => ws.every((w) => key.includes(" " + w));
  const statesOf = (n) => [n].concat(FORMER[n] || []);

  // Elections that fit a year, state or type.
  if (P.years.length || P.state || P.type) {
    const names = P.state ? statesOf(P.state) : null;
    let list = S.idx.elections.filter((e) => yearOk(e.year) && (!P.type || e.type === P.type) &&
      (!names || e.type === "lok_sabha" || names.includes(e.state)));
    if (names && !P.years.length && !P.type) list = list.filter((e) => e.type !== "lok_sabha");
    if (!P.state && !P.type && P.years.length) list.sort((a, b) => (a.type === "lok_sabha" ? -1 : 0) - (b.type === "lok_sabha" ? -1 : 0));
    const order = { assembly: 0, lok_sabha: 1, local: 2 };
    if (P.state) list.sort((a, b) => b.year - a.year || order[a.type] - order[b.type]);
    else list.sort((a, b) => b.year - a.year || order[b.type] - order[a.type]);
    if (!words.length) {
      for (const e of list) {
        const qs = [];
        if (P.state && e.type === "lok_sabha") qs.push("s=" + enc(P.state));
        if (P.party && e.type !== "local") qs.push("p=" + enc(P.party));
        const top = e.top && e.top[0];
        groups.elections.push({
          href: "#/e/" + enc(e.id) + (qs.length ? "?" + qs.join("&") : ""),
          title: e.title + (P.state && e.type === "lok_sabha" ? " in " + P.state : "") + (P.party && e.type !== "local" ? ": seats won by " + P.party : ""),
          sub: P.state && e.type === "lok_sabha" ? P.state + "'s seats in the general election" + (P.party ? "" : ", with the all-India result a click away")
            : (e.type === "local" ? fmt(e.seats) + " wards" : fmt(e.seats) + " seats") + (top ? " · largest: " + top.party + " " + top.won : ""),
          icon: P.party && e.type !== "local" ? dot(P.party, e.year) : top && !(P.state && e.type === "lok_sabha") ? dot(top.party, e.year) : "",
        });
      }
    }
  }
  if (P.state && !words.length && !P.years.length && !P.type) {
    groups.states.push({ href: "#/s/" + enc(P.state), title: P.state, sub: "Every assembly, Lok Sabha and local body result in " + P.state, icon: "" });
  }
  if (P.party && !words.length && !P.years.length) {
    const name = S.parties[P.party] || P.party;
    groups.parties.push({ href: "#/p/" + enc(P.party), title: P.party + (name !== P.party ? ": " + name : ""), sub: "Seats over the years, and where it is strongest", icon: dot(P.party) });
  }
  // Seats and people by the leftover words.
  if (words.length) {
    const kind = P.type === "lok_sabha" ? "ls" : P.type === "assembly" ? "ae" : null;
    const names = P.state ? statesOf(P.state) : null;
    const seatHits = [];
    for (const s of S.seats) {
      if (kind && s.kind !== kind) continue;
      if (names && !names.includes(s.state)) continue;
      if (!has(s.key, words)) continue;
      const rows = s.rows.filter((r) => yearOk(S.byId.get(r.id) ? S.byId.get(r.id).year : 0) && (!P.party || r.wp === P.party || r.rp === P.party));
      if (!rows.length) continue;
      const exact = s.key.trim() === words.join(" ");
      seatHits.push({ s, r: rows[rows.length - 1], exact });
    }
    seatHits.sort((a, b) => b.exact - a.exact || (a.s.kind === "ls" ? -1 : 1) - (b.s.kind === "ls" ? -1 : 1) || S.byId.get(b.r.id).year - S.byId.get(a.r.id).year);
    for (const { s, r } of seatHits) {
      const e = S.byId.get(r.id);
      groups.seats.push({
        href: seatHref(r.id, s.state, r.no, s.name), title: s.name,
        sub: KIND_NAME[s.kind] + ", " + s.state + " · " + e.year + ": " + (r.wn ? r.wn + " (" + r.wp + ")" : "no result"),
        icon: r.wp ? dot(r.wp, e.year) : "",
      });
    }
    const people = [];
    for (const s of S.seats) {
      if (kind && s.kind !== kind) continue;
      if (names && !names.includes(s.state)) continue;
      for (const r of s.rows) {
        const e = S.byId.get(r.id);
        if (!e || !yearOk(e.year)) continue;
        for (const [nm, key, p, won, other, op] of [[r.wn, r.wk, r.wp, true, r.rn, r.rp], [r.rn, r.rk, r.rp, false, r.wn, r.wp]]) {
          // Every word must be in the name or the seat's name, and at least one in the name ("modi varanasi").
          if (!nm || (P.party && p !== P.party) || !has(key + s.key, words) || !words.some((w) => key.includes(" " + w))) continue;
          people.push({ e, s, r, nm, p, won, other, op });
        }
      }
    }
    people.sort((a, b) => b.e.year - a.e.year || b.won - a.won);
    for (const x of people) {
      groups.people.push({
        href: seatHref(x.r.id, x.s.state, x.r.no, x.s.name), title: x.nm + " (" + x.p + ")",
        sub: (x.won ? "Won " : "Runner-up in ") + x.s.name + ", " + (x.s.kind === "ls" ? "Lok Sabha " + x.e.year : x.s.state + " assembly " + x.e.year) +
          (x.won ? (x.other ? ", beating " + x.other + " (" + x.op + ")" : "") : ", lost to " + x.other + " (" + x.op + ")"),
        icon: dot(x.p, x.e.year),
      });
    }
    // A party name typed with other words still offers the party.
    if (P.party && !groups.parties.length) groups.parties.push({ href: "#/p/" + enc(P.party), title: P.party + (S.parties[P.party] && S.parties[P.party] !== P.party ? ": " + S.parties[P.party] : ""), sub: "The party's results over the years", icon: dot(P.party) });
  }
  return { P, groups };
}

const GROUP_TITLES = { states: "State", parties: "Party", elections: "Elections", seats: "Seats", people: "Candidates" };
const GROUP_ORDER = (P) => P.words.length ? ["seats", "people", "elections", "parties", "states"] : ["states", "parties", "elections", "seats", "people"];

function understood(P) {
  const bits = [];
  if (P.state) bits.push("state " + P.state);
  if (P.years.length) bits.push((P.years.length > 1 ? "years " : "year ") + P.years.join(", "));
  if (P.type) bits.push(TYPE[P.type]);
  if (P.party) bits.push("party " + P.party);
  if (P.words.length) bits.push('name "' + P.words.join(" ") + '"');
  return bits.join(" · ");
}

// The best few results, for the drop-down under a search box.
function topResults(q, S, n = 8) {
  const { P, groups } = runSearch(q, S);
  const out = [];
  const order = GROUP_ORDER(P);
  // Take the first of each group in order, then fill up.
  for (const g of order) if (groups[g][0]) out.push(groups[g][0]);
  for (const g of order) for (const x of groups[g].slice(1)) { if (out.length >= n) break; out.push(x); }
  return { P, items: out.slice(0, n), total: order.reduce((a, g) => a + groups[g].length, 0) };
}

// Wires a search box: a drop-down of the best matches, arrow keys to move, Enter to open.
function attachSearch(input, box) {
  let active = 0, items = [], timer = null, last = "";
  const go = (href) => { box.hidden = true; input.blur(); location.hash = href.replace(/^#/, ""); };
  const allHref = () => "#/search?q=" + enc(input.value.trim());
  async function update() {
    const q = input.value.trim();
    if (q === last) return;
    last = q;
    if (!q) { box.hidden = true; items = []; return; }
    if (!SEARCH) { box.hidden = false; box.innerHTML = '<div class="sitem muted">Loading the search index…</div>'; }
    let S;
    try { S = await loadSearch(); } catch (e) { box.innerHTML = '<div class="sitem muted">The search index could not be loaded.</div>'; return; }
    if (input.value.trim() !== q) return;
    const r = topResults(q, S);
    items = r.items.concat([{ href: allHref(), title: r.total ? "See all " + fmt(r.total) + " results" : "No direct match. Search anyway", sub: understood(r.P) ? "Read as: " + understood(r.P) : "", icon: "", all: true }]);
    active = 0;
    draw();
  }
  function draw() {
    box.hidden = false;
    box.innerHTML = items.map((x, i) => '<a class="sitem' + (i === active ? " on" : "") + (x.all ? " all" : "") + '" href="' + x.href + '" data-i="' + i + '">' +
      '<span class="sicon">' + (x.icon || "") + "</span><span><b>" + esc(x.title) + "</b>" + (x.sub ? '<span class="small muted">' + esc(x.sub) + "</span>" : "") + "</span></a>").join("");
  }
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(update, 120); });
  input.addEventListener("focus", () => { loadSearch().catch(() => {}); if (items.length) draw(); });
  input.addEventListener("keydown", async (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      if (!items.length) return;
      ev.preventDefault();
      active = (active + (ev.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
      draw();
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      clearTimeout(timer);
      if (!input.value.trim()) return;
      await update();
      go(items[active] ? items[active].href : allHref());
    } else if (ev.key === "Escape") box.hidden = true;
  });
  box.addEventListener("mousedown", (ev) => ev.preventDefault()); // keep focus so the click lands
  box.addEventListener("click", (ev) => { const a = ev.target.closest("a"); if (a) { ev.preventDefault(); go(a.getAttribute("href")); } });
  input.addEventListener("blur", () => setTimeout(() => (box.hidden = true), 150));
}

// ---------- search results page ----------
async function viewSearch(params) {
  setNav("");
  const q = params.get("q") || "";
  $app.innerHTML = '<h1>Search</h1><div class="bigsearch"><input type="search" id="sq" autocomplete="off" placeholder="A seat, candidate, party, state or year"><div class="sugg" id="ssugg" hidden></div></div><div id="sres"><p class="muted">Searching…</p></div>';
  const input = document.getElementById("sq");
  input.value = q;
  attachSearch(input, document.getElementById("ssugg"));
  const S = await loadSearch();
  const { P, groups } = runSearch(q, S);
  const total = Object.values(groups).reduce((a, g) => a + g.length, 0);
  const limits = { states: 3, parties: 3, elections: 30, seats: 30, people: 40 };
  const box = document.getElementById("sres");
  const row = (x) => '<a class="sitem" href="' + x.href + '"><span class="sicon">' + (x.icon || "") + "</span><span><b>" + esc(x.title) + "</b>" + (x.sub ? '<span class="small muted">' + esc(x.sub) + "</span>" : "") + "</span></a>";
  const shown = {};
  function draw() {
    box.innerHTML = (q ? '<p class="small muted">' + (understood(P) ? "Read as: " + esc(understood(P)) + ". " : "") + fmt(total) + " result" + (total === 1 ? "" : "s") + ". Candidate search covers winners and runners-up in Lok Sabha and assembly elections.</p>" : "") +
      (!q ? '<p class="muted">Type a seat, a candidate, a party, a state or a year, or a mix such as "Karnataka 2023 BJP".</p>' : "") +
      (q && !total ? '<p class="muted">Nothing matches. Try fewer words, or check the spelling of the seat or name.</p>' : "") +
      GROUP_ORDER(P).filter((g) => groups[g].length).map((g) => {
        const lim = shown[g] || limits[g];
        return "<h2>" + GROUP_TITLES[g] + (groups[g].length > 1 ? " (" + fmt(groups[g].length) + ")" : "") + '</h2><div class="slist">' + groups[g].slice(0, lim).map(row).join("") + "</div>" +
          (groups[g].length > lim ? '<div class="more"><button data-g="' + g + '">Show ' + Math.min(50, groups[g].length - lim) + " more</button></div>" : "");
      }).join("");
    box.querySelectorAll("button[data-g]").forEach((b) => (b.onclick = () => { const g = b.dataset.g; shown[g] = (shown[g] || limits[g]) + 50; draw(); }));
  }
  draw();
}

// ---------- one party ----------
async function viewParty(abbr) {
  setNav("");
  const [S, hist, gov] = await Promise.all([loadSearch(), loadHistory(), loadGov()]);
  const name = S.parties[abbr] || abbr;
  const s = typeof PARTY_SYMBOLS !== "undefined" && PARTY_SYMBOLS[abbr];
  // Lok Sabha seats by year.
  const ls = hist.lok_sabha.map((e) => {
    let won = 0, total = 0;
    for (const [, [n, parties]] of Object.entries(e.states)) {
      total += n;
      for (const [p, k] of parties) if (p === abbr) won += k;
    }
    return { id: e.id, year: e.year, won, total };
  });
  const maxWon = Math.max(1, ...ls.map((x) => x.won));
  const W = 560, H = 170, bw = W / ls.length;
  const chart = ls.some((x) => x.won) ? '<svg class="pchart" viewBox="0 0 ' + W + " " + (H + 34) + '" role="img" aria-label="Lok Sabha seats won by ' + esc(abbr) + ' in each election">' +
    ls.map((x, i) => {
      const h = (x.won / maxWon) * H;
      return '<a href="#/e/' + enc(x.id) + "?p=" + enc(abbr) + '"><title>' + x.year + ": " + x.won + " of " + x.total + ' seats</title><rect x="' + (i * bw + 4).toFixed(1) + '" y="' + (H - h + 14).toFixed(1) + '" width="' + (bw - 8).toFixed(1) + '" height="' + Math.max(h, x.won ? 1 : 0).toFixed(1) + '" fill="' + color(abbr) + '" rx="2"/>' +
        (x.won ? '<text x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (H - h + 10).toFixed(1) + '" text-anchor="middle" class="pv">' + x.won + "</text>" : "") +
        '<text x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (H + 30) + '" text-anchor="middle" class="py">' + String(x.year).slice(2) + "</text></a>";
    }).join("") + '<line x1="0" x2="' + W + '" y1="' + (H + 14) + '" y2="' + (H + 14) + '" class="pax"/></svg>' : "";
  // Latest assembly result in each state where the party won seats.
  const best = new Map();
  for (const e of hist.assembly) {
    const hit = e.parties.find((x) => x[0] === abbr);
    if (!hit || !hit[1]) continue;
    const cur = best.get(e.state);
    if (!cur || e.year > cur.e.year) best.set(e.state, { e, won: hit[1], vs: hit[2], first: cur ? Math.min(cur.first, e.year) : e.year, n: (cur ? cur.n : 0) + 1 });
    else { cur.first = Math.min(cur.first, e.year); cur.n++; }
  }
  const states = [...best.values()].sort((a, b) => b.e.year - a.e.year || b.won - a.won);
  const governs = Object.entries(gov.states).filter(([, g]) => g && g.party === abbr).map(([n]) => n);
  const lsWins = ls.filter((x) => x.won);
  const peak = lsWins.slice().sort((a, b) => b.won - a.won)[0];
  $app.innerHTML =
    '<div class="phead">' + (sym(abbr, 9999, "sym big") || '<i class="pdot" style="background:' + color(abbr) + '"></i>') +
    "<div><h1>" + esc(abbr) + "</h1><p>" + esc(name !== abbr ? name : "") + "</p>" +
    '<p class="small muted">' + (s ? "Election symbol: " + esc(s[1]) + ", used since " + s[2] + ". Icon drawn for this site." : "No symbol drawn for this party yet.") + "</p></div></div>" +
    '<div class="stats">' +
    "<div><b>" + (lsWins.length ? lsWins[lsWins.length - 1].won : 0) + "</b><span>Lok Sabha seats, " + (lsWins.length ? lsWins[lsWins.length - 1].year : "–") + "</span></div>" +
    "<div><b>" + (peak ? peak.won : 0) + "</b><span>most Lok Sabha seats" + (peak ? " (" + peak.year + ")" : "") + "</span></div>" +
    "<div><b>" + best.size + "</b><span>states where it has won assembly seats</span></div>" +
    "<div><b>" + governs.length + "</b><span>states it leads now</span></div></div>" +
    (governs.length ? '<p>Leads the government in ' + governs.map((n) => '<a href="#/s/' + enc(n) + '">' + esc(n) + "</a>").join(", ") + ".</p>" : "") +
    "<h2>Lok Sabha seats by election</h2>" + (chart || '<p class="muted">Has not won a Lok Sabha seat.</p>') +
    (chart ? '<p class="small muted">Tap a bar to see the seats it won that year.</p>' : "") +
    "<h2>Assembly results by state</h2>" +
    (states.length ? '<div class="tablewrap"><table><thead><tr><th>State</th><th>Latest win</th><th class="n">Seats</th><th class="n">Vote share</th><th class="n hide-sm">Elections with seats</th></tr></thead><tbody>' +
      states.map((x) => '<tr><td><a href="#/s/' + enc(x.e.state) + '">' + esc(x.e.state) + '</a></td><td><a href="#/e/' + enc(x.e.id) + "?p=" + enc(abbr) + '">' + x.e.year + '</a></td><td class="n">' + x.won + " of " + x.e.seats +
        '</td><td class="n">' + pct(x.vs) + '</td><td class="n hide-sm">' + x.n + " since " + x.first + "</td></tr>").join("") + "</tbody></table></div>"
      : '<p class="muted">Has not won an assembly seat.</p>') +
    (lsWins.length ? '<p><a class="button" href="#/e/' + enc(lsWins[lsWins.length - 1].id) + "?p=" + enc(abbr) + '">Its seats in Lok Sabha ' + lsWins[lsWins.length - 1].year + "</a></p>" : "") +
    '<p class="small muted">Short party names were sometimes reused by different parties over the years; the full name shown is the one under which this short name won the most seats.</p>';
}
