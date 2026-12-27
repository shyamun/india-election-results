"use strict";
// India Election Results: a static page that reads data/index.json,
// data/elections/<id>.json and data/reference/*.json. No build step, no libraries.

const $app = document.getElementById("app");
const cache = new Map();
let INDEX = null;
const listState = { q: "", type: "", state: "", decade: "" };

const COLORS = {
  BJP: "#f28c28", INC: "#1fa4e0", AAP: "#0a4d8c", AITC: "#20c997", CPM: "#d62728", "CPI(M)": "#d62728", CPI: "#b22222",
  SP: "#e2312d", BSP: "#2a3eb1", DMK: "#c8102e", ADMK: "#2e8b57", TDP: "#f2d500", YSRCP: "#1569c7",
  JD_U: "#2c7a3f", "JD(U)": "#2c7a3f", JDU: "#2c7a3f", RJD: "#0b6623", SHS: "#ff6f00", SS: "#ff6f00",
  NCP: "#00a0a0", BJD: "#3a8f3a", TRS: "#e754a2", BRS: "#e754a2", IUML: "#118c4f", JMM: "#2e7d32",
  INLD: "#1b5e20", JKN: "#c62828", JKNC: "#c62828", AGP: "#5c9ded", NPP: "#f7a10c", SKM: "#d81b60",
  IND: "#9e9e9e", JNP: "#6d4c41", JD: "#2e7d32", BLD: "#795548", CPI_M: "#d62728", NDPP: "#8e24aa",
  MNF: "#3949ab", ZPM: "#00897b", NPF: "#6a1b9a", AIMIM: "#136207", LJPRV: "#00838f", RLD: "#006400",
  TVK: "#8b1a1a", AINRC: "#b8860b",
  // Kerala fronts and the alliance view
  UDF: "#1fa4e0", LDF: "#d62728", NDA: "#f28c28", OTH: "#9e9e9e", INDIA: "#1fa4e0", UPA: "#1fa4e0", Neither: "#7b61ff",
};
const palette = ["#7b61ff", "#00a3a3", "#c2185b", "#8d6e63", "#5e7d1a", "#ef6c00", "#455a64", "#ad1457"];
function color(p) {
  if (COLORS[p]) return COLORS[p];
  let h = 0; for (const ch of String(p)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}
const NO_GOV = "#d9d6cf";
const GROUP_COLORS = ["#7b61ff", "#00a3a3", "#c2185b"];

// States whose territory was earlier part of, or called, another state in past results.
const FORMER = {
  Kerala: ["Travancore-Cochin"], "Tamil Nadu": ["Madras"], Karnataka: ["Mysore", "Coorg"],
  Maharashtra: ["Bombay"], Gujarat: ["Bombay", "Saurashtra", "Kutch"], Punjab: ["PEPSU"],
  "Madhya Pradesh": ["Madhya Bharat", "Bhopal", "Vindhya Pradesh"], Telangana: ["Hyderabad"],
  Rajasthan: ["Ajmer"], "Himachal Pradesh": ["Bilaspur"], Goa: ["Goa, Daman & Diu"],
  "Dadra & Nagar Haveli and Daman & Diu": ["Dadra & Nagar Haveli", "Daman & Diu"],
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (n == null ? "–" : Number(n).toLocaleString("en-IN"));
const pct = (n) => (n == null ? "–" : Number(n).toFixed(2) + "%");
const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
const TYPE = { lok_sabha: "Lok Sabha", assembly: "Assembly", local: "Local body" };
const enc = encodeURIComponent;

function hl(text, q) {
  const e = esc(text);
  if (!q) return e;
  const k = esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return e.replace(new RegExp(k, "gi"), (m) => "<mark>" + m + "</mark>");
}

async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then((r) => {
    if (!r.ok) throw new Error(url + " answered " + r.status);
    return r.json();
  });
  cache.set(url, p);
  try { return await p; } catch (e) { cache.delete(url); throw e; }
}
const loadIndex = async () => (INDEX = INDEX || (await getJSON("data/index.json")));
const loadElection = (id) => getJSON("data/elections/" + enc(id) + ".json");
const loadGov = () => getJSON("data/reference/governments.json");
const loadMap = () => getJSON("data/reference/india-map.json");

function setNav(which) {
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.dataset.nav === which));
}

// Party symbols (site/symbols.js): a small badge in the party's colour. A party gets its symbol
// from the year it started using it; views that show one election set symYear to that year.
let symYear = 9999;
function lightColour(c) {
  const m = /^#(..)(..)(..)$/.exec(c);
  if (!m) return false;
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}
function sym(p, year, cls) {
  const s = typeof PARTY_SYMBOLS !== "undefined" && PARTY_SYMBOLS[p];
  if (!s || (year == null ? symYear : year) < s[2]) return null;
  const c = color(p);
  return '<svg class="' + (cls || "sym") + '" viewBox="0 0 24 24" role="img" aria-label="' + esc(p + " symbol: " + s[1]) + '"><title>' + esc(p + ": " + s[1]) + "</title>" +
    '<circle cx="12" cy="12" r="12" fill="' + c + '"/><g transform="translate(4.8 4.8) scale(.6)" fill="' + (lightColour(c) ? "#1d1d1b" : "#fff") + '" color="' + (lightColour(c) ? "#1d1d1b" : "#fff") + '">' +
    SYMBOL_ICONS[s[0]] + "</g></svg>";
}
const dot = (p, year) => sym(p, year) || '<i style="background:' + color(p) + '"></i>';
const swatch = (c) => '<i class="sw" style="background:' + c + '"></i>';
function chips(top, max = 4, year) {
  return '<div class="chips">' + (top || []).slice(0, max).map((p) =>
    '<span class="chip">' + dot(p.party, year) + esc(p.party) + " " +
    (p.won || 0) + (p.leading ? "+" + p.leading : "") + (p.vote_share != null ? " · " + p.vote_share.toFixed(1) + "%" : "") +
    "</span>").join("") + "</div>";
}

function card(e, href) {
  const meta = e.type === "local"
    ? fmt(e.bodies) + " local bodies · " + fmt(e.seats) + " wards"
    : fmt(e.seats) + " seats" + (e.turnout ? " · turnout " + e.turnout.toFixed(1) + "%" : "");
  return '<a class="card" href="' + (href || "#/e/" + enc(e.id)) + '">' +
    '<div class="t">' + esc(e.title) + (e.status !== "final" ? '<span class="badge counting">counting</span>' : "") + "</div>" +
    '<div class="meta">' + meta + "</div>" + chips(e.top, 4, e.year) + "</a>";
}

// ---------- home: maps of India ----------
// Where a state of today was part of another state in an earlier year, its area on the
// map shows that state's result for those years.
// "until" is the last election year in which the parent's result covered that area.
const PARENT = {
  Telangana: [["Andhra Pradesh"], 2014], "Andhra Pradesh": [["Madras"], 1953], Jharkhand: [["Bihar"], 2000],
  Uttarakhand: [["Uttar Pradesh"], 2000], Chhattisgarh: [["Madhya Pradesh"], 2000], Haryana: [["Punjab"], 1966],
  Ladakh: [["Jammu & Kashmir"], 2019], Meghalaya: [["Assam"], 1972], Mizoram: [["Assam"], 1972], Nagaland: [["Assam"], 1963],
};
const MAP_TYPES = { gov: "Who governs now", ls: "Lok Sabha seats", ae: "Assembly seats" };
const ASSEMBLY_LIFE = 5; // years an assembly result stays on the map without a newer one
// area: colour whole states or single constituencies; changes: pick out the seats that
// changed hands; focus: the state the map is zoomed to ("" for all of India).
const homeState = { type: "gov", by: "party", year: null, area: "seat", changes: false, focus: "" };
// New names of the same party or alliance, so that a rename doesn't count as a change of hands.
const RENAMED = { BHRS: "TRS", BRS: "TRS", JKNC: "JKN", INDIA: "UPA" };
const sameSide = (a, b) => (RENAMED[a] || a) === (RENAMED[b] || b);
const loadHistory = () => getJSON("data/reference/map-history.json");
const loadAlliances = () => getJSON("data/reference/alliances.json");
// Constituency borders (pc = Lok Sabha, ac = assembly) and who won each one.
const loadSeatShapes = (kind) => getJSON("data/reference/" + kind + "-map.json");
const loadSeatResults = () => getJSON("data/reference/seat-results.json");
const UNMATCHED = "#b9b4aa";

// The alliance lists in force in a year, or null before the first one.
function eraFor(al, year) {
  let era = null;
  for (const e of al.eras) if (e.from <= year) era = e;
  return era;
}
function allianceOf(era, party) {
  if (!era) return null;
  for (const [name, members] of Object.entries(era.alliances)) if (members.includes(party)) return name;
  return null;
}
function mergeParties(lists) {
  const m = new Map();
  for (const list of lists) for (const [p, n, vs] of list) {
    const t = m.get(p) || [p, 0, vs];
    t[1] += n;
    m.set(p, t);
  }
  return [...m.values()].sort((a, b) => b[1] - a[1] || (b[2] || 0) - (a[2] || 0));
}

// What one area of the map shows for a year: { title, href, seats, parties, via } or null.
function seatResult(hist, type, name, year) {
  const own = [name].concat(FORMER[name] || []);
  const [parent, until] = PARENT[name] || [[], 0];
  const tries = [own, parent];
  const allowed = (names, y) => names === own || y <= until;
  if (type === "ls") {
    const ls = hist.lok_sabha.filter((e) => e.year <= year).pop();
    if (!ls) return null;
    for (const names of tries) {
      const found = allowed(names, ls.year) ? names.filter((n) => ls.states[n]) : [];
      if (!found.length) continue;
      return {
        id: ls.id, title: "Lok Sabha " + ls.year, year: ls.year, via: names === own && found.includes(name) ? null : found.join(" and "),
        href: "#/e/" + enc(ls.id) + "?s=" + enc(found[0]),
        seats: found.reduce((n, k) => n + ls.states[k][0], 0), parties: mergeParties(found.map((k) => ls.states[k][1])),
      };
    }
    return null;
  }
  for (const names of tries) {
    const hits = hist.assembly.filter((e) => names.includes(e.state) && allowed(names, e.year) && e.year <= year && year <= e.year + ASSEMBLY_LIFE);
    if (!hits.length) continue;
    const last = Math.max(...hits.map((e) => e.year));
    const e = hits.filter((x) => x.year === last).sort((a, b) => b.seats - a.seats)[0];
    return { id: e.id, title: e.state + " assembly " + e.year, year: e.year, via: e.state === name ? null : e.state, href: "#/e/" + enc(e.id), seats: e.seats, parties: e.parties };
  }
  return null;
}
// Seats by alliance, largest first, with "Neither" for parties outside them.
function allianceTotals(era, parties) {
  const m = new Map();
  for (const [p, n] of parties) { const k = allianceOf(era, p) || "Neither"; m.set(k, (m.get(k) || 0) + n); }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] === "Neither") - (b[0] === "Neither"));
}

async function viewHome() {
  setNav("results");
  const [idx, gov, map, hist, al] = await Promise.all([loadIndex(), loadGov(), loadMap(), loadHistory(), loadAlliances()]);
  const ls = idx.elections.filter((e) => e.type === "lok_sabha").sort((a, b) => b.year - a.year);
  const local = idx.elections.filter((e) => e.type === "local").sort((a, b) => b.year - a.year);
  const govYear = +gov.as_of.slice(0, 4);
  const minYear = Math.min(...hist.lok_sabha.map((e) => e.year));
  const maxYear = Math.max(govYear, ...idx.elections.map((e) => e.year));
  if (homeState.year == null) homeState.year = maxYear;
  const asOf = new Date(gov.as_of + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const firstEra = al.eras[0].from;

  const recent = idx.elections.filter((e) => e.type !== "local").sort((a, b) => b.year - a.year || b.seats - a.seats).slice(0, 6);
  const cands = idx.elections.reduce((n, e) => n + (e.candidates || 0), 0);
  const contests = idx.elections.reduce((n, e) => n + (e.type === "local" ? 0 : e.seats || 0), 0);
  const tries = ["Karnataka 2023 BJP", "Wayanad", "Rahul Gandhi", "Lok Sabha 2024 Uttar Pradesh", "Trinamool", "Kerala 1957"];
  $app.innerHTML =
    '<section class="hero"><h1>Every Indian election result, seat by seat</h1>' +
    '<p class="muted">Lok Sabha from 1951, ' + idx.counts.assembly + " state assembly elections and Kerala's local bodies. Type a seat, a candidate, a party, a state or a year.</p>" +
    '<div class="bigsearch"><input type="search" id="hq" autocomplete="off" placeholder="Try: Karnataka 2023 BJP, Wayanad or Rahul Gandhi" aria-label="Search elections"><div class="sugg" id="hsugg" hidden></div></div>' +
    '<p class="tries small">Try ' + tries.map((t) => '<a href="#/search?q=' + enc(t) + '">' + esc(t) + "</a>").join(" ") + "</p>" +
    '<div class="stats big">' +
    "<div><b>" + fmt(idx.elections.length) + "</b><span>elections</span></div>" +
    "<div><b>" + fmt(contests) + "</b><span>seat contests</span></div>" +
    "<div><b>" + fmt(cands) + "</b><span>candidates</span></div>" +
    "<div><b>1951–" + maxYear + "</b><span>years covered</span></div></div></section>" +
    "<h2>Latest results</h2>" +
    '<div class="grid">' + recent.map((e) => card(e)).join("") + "</div>" +
    "<h2>India on the map</h2>" +
    '<p class="muted small" id="maptext"></p>' +
    '<div class="tabs" id="mtype">' + Object.entries(MAP_TYPES).map(([k, v]) => '<button data-t="' + k + '">' + v + "</button>").join("") + "</div>" +
    '<div class="tabs" id="mode"><button data-mode="party">By party</button><button data-mode="alliance">By alliance</button></div>' +
    '<div class="tabs" id="area"><button data-area="state">State wise</button><button data-area="seat">Constituency wise</button></div>' +
    '<div class="tabs" id="seatopts"><button id="changes">Seats that changed hands</button>' +
    '<select id="focus" aria-label="Zoom to a state"><option value="">Zoom to a state: all India</option>' +
    map.states.map((s) => s.name).sort().map((n) => "<option value=\"" + esc(n) + "\">" + esc(n) + "</option>").join("") + "</select></div>" +
    '<div class="slider" id="slider"><button id="yprev" aria-label="Year before">◀</button>' +
    '<input type="range" id="year" min="' + minYear + '" max="' + maxYear + '" step="1" aria-label="Year">' +
    '<button id="ynext" aria-label="Year after">▶</button><b id="ylabel"></b><button id="play">Play</button></div>' +
    '<p class="small muted" id="yearnote"></p>' +
    '<div class="mapwrap"><div class="map" id="map"></div><div class="side"><div id="info" class="infobox"></div><div id="legend"></div></div></div>' +
    '<div id="changelist"></div>' +
    '<p class="small muted" id="mapsrc"></p>' +
    "<h2>Lok Sabha general elections</h2>" +
    (ls[0] ? '<div class="grid">' + card(ls[0]) + "</div>" : "") +
    '<p class="years">Earlier: ' + ls.slice(1).map((e) => '<a href="#/e/' + enc(e.id) + '">' + e.year + "</a>").join(" · ") + "</p>" +
    "<h2>Local body elections</h2>" +
    '<p class="small muted">Covered so far: Kerala (panchayats, municipalities and corporations, 2015, 2020 and 2025). Other states are not added yet; see About the data.</p>' +
    '<div class="grid">' + local.map((e) => card(e)).join("") + "</div>" +
    '<p class="more"><a href="#/all">Browse all ' + idx.elections.length + " elections</a></p>";

  attachSearch(document.getElementById("hq"), document.getElementById("hsugg"));
  document.getElementById("map").innerHTML =
    '<svg viewBox="' + esc(map.viewBox) + '" role="img" aria-label="Map of India">' +
    '<g id="gst">' + map.states.map((s) => '<path tabindex="0" data-name="' + esc(s.name) + '" d="' + s.d + '"><title>' + esc(s.name) + "</title></path>").join("") + "</g>" +
    '<g id="gseat"></g><g id="gout">' + map.states.map((s) => '<path d="' + s.d + '"></path>').join("") + "</g></svg>";
  const titleOf = new Map(idx.elections.map((e) => [e.id, e.title]));

  const yearInput = document.getElementById("year");
  let current = new Map(); // state name -> what it shows now
  let timer = null;
  // Seat-by-seat layer: borders load the first time a seat map is picked.
  let seatData = null, loading = null;
  const failed = new Set();
  let seatsDrawn = new Map(); // shape index -> { party, key, st, no, id, name }
  let bySeat = new Set(); // areas drawn seat by seat
  let coveredAreas = new Set();
  let pinned = null; // the seat last tapped: its box stays while the year changes
  const wantKind = () => (homeState.area !== "seat" ? null : homeState.type === "ls" ? "pc" : homeState.type === "ae" ? "ac" : null);
  async function ensureSeats(kind) {
    try {
      const [shapes, res] = await Promise.all([loadSeatShapes(kind), loadSeatResults()]);
      const past = new Map(); // shape index -> its results in every election on these borders, oldest first
      for (const e of res[kind].slice().sort((a, b) => a.year - b.year)) for (const [i, party, st, no] of e.w) {
        if (!past.has(i)) past.set(i, []);
        past.get(i).push({ id: e.id, year: e.year, party, st, no });
      }
      seatData = { kind, shapes: shapes.seats, source: shapes.source, res: new Map(res[kind].map((e) => [e.id, e])), past, held: new Map() };
      for (const e of res[kind]) for (const st of new Set(e.w.map((w) => shapes.seats[w[0]].s))) {
        if (!seatData.held.has(st)) seatData.held.set(st, new Set());
        seatData.held.get(st).add(e.year); // the years each state voted on these borders
      }
      document.getElementById("gseat").innerHTML = shapes.seats.map((x, i) => '<path data-i="' + i + '" d="' + x.d + '"></path>').join("");
    } catch (e) {
      failed.add(kind);
    }
  }

  // Work out every area's colour key and details for the current settings.
  function compute() {
    const { type, by, year } = homeState;
    symYear = type === "gov" ? 9999 : year;
    const era = eraFor(al, year);
    const useAlliance = by === "alliance" && (type === "gov" || era);
    current = new Map();
    for (const s of map.states) {
      if (type === "gov") {
        const g = gov.states[s.name];
        current.set(s.name, g && g.party ? { key: useAlliance ? g.alliance || "Neither" : g.party, gov: g } : { key: null, gov: g });
        continue;
      }
      const r = seatResult(hist, type, s.name, year);
      if (!r || !r.parties.length) { current.set(s.name, { key: null }); continue; }
      const totals = useAlliance ? allianceTotals(era, r.parties) : null;
      current.set(s.name, { key: useAlliance ? totals[0][0] : r.parties[0][0], r, totals });
    }
    seatsDrawn = new Map();
    bySeat = new Set();
    const covered = new Set(); // areas whose election is drawn seat by seat, even through a neighbour's seats
    const kind = wantKind();
    if (kind && seatData && seatData.kind === kind) {
      const add = (entry, region) => {
        for (const [i, party, st, no] of entry.w) {
          const home = seatData.shapes[i].s;
          if (region && home !== region) continue;
          const x = { party, key: useAlliance ? allianceOf(era, party) || "Neither" : party, st, no, id: entry.id, name: seatData.shapes[i].n, before: null, beforeKey: null };
          // Compare only with the election just before. A longer gap than one term means that one isn't in the data.
          const lastYear = Math.max(...[...seatData.held.get(home)].filter((y) => y < entry.year));
          x.before = (entry.year - lastYear <= ASSEMBLY_LIFE + 1 && seatData.past.get(i).find((h) => h.year === lastYear)) || null;
          if (x.before) {
            const eraThen = eraFor(al, x.before.year);
            x.beforeKey = !useAlliance ? x.before.party : eraThen ? allianceOf(eraThen, x.before.party) || "Neither" : null;
          }
          x.changed = x.beforeKey ? !sameSide(x.beforeKey, x.key) : null; // null: nothing to compare with
          seatsDrawn.set(i, x);
          bySeat.add(home);
        }
      };
      if (type === "ls") {
        const lsNow = hist.lok_sabha.filter((e) => e.year <= year).pop();
        const entry = lsNow && seatData.res.get(lsNow.id);
        if (entry) add(entry, null);
      } else {
        for (const s of map.states) {
          const x = current.get(s.name);
          const entry = x && x.r && seatData.res.get(x.r.id);
          if (entry) { add(entry, s.name); covered.add(s.name); }
        }
      }
    }
    for (const n of bySeat) covered.add(n);
    coveredAreas = covered;
    return { era, useAlliance };
  }

  const seatHref = (x) => "#/e/" + enc(x.id) + "/c/" + enc(x.st) + "/" + x.no;
  function seatInfo(i) {
    const box = document.getElementById("info");
    const shape = seatData.shapes[i];
    const x = seatsDrawn.get(i);
    if (!x) {
      box.innerHTML = "<b>" + esc(shape.n) + "</b> <span class=\"small muted\">" + esc(shape.s) + "</span>" +
        '<div class="small muted">This seat\'s border couldn\'t be matched to a result for this year.</div>' +
        '<div class="small"><a href="#/s/' + enc(shape.s) + '">Elections in ' + esc(shape.s) + " →</a></div>";
      return;
    }
    const era = eraFor(al, homeState.year);
    const alli = era ? allianceOf(era, x.party) : null;
    box.innerHTML = "<b>" + esc(x.name) + "</b> <span class=\"small muted\">" + esc(x.st) + ", seat " + x.no + "</span><br>" +
      '<span class="chip">' + dot(x.party) + esc(x.party) + "</span> " + (homeState.by === "alliance" && era ? '<span class="small muted">' + esc(alli || "Neither alliance") + "</span>" : "") +
      (x.changed ? '<div class="small">Changed hands: ' + esc(x.beforeKey) + " (" + x.before.year + ") → <b>" + esc(x.key) + "</b></div>"
        : x.changed === false ? '<div class="small muted">No change since ' + x.before.year + ".</div>" : "") +
      '<div class="small"><a href="' + seatHref(x) + '">' + esc(titleOf.get(x.id) || x.id) + ": this seat's result →</a></div>" +
      '<div class="small seatpast">Winners on these borders: ' + seatData.past.get(i).map((h) =>
        '<a href="' + seatHref(h) + '"' + (h.id === x.id ? ' class="on"' : "") + ">" + h.year + " " + dot(h.party, h.year) + esc(h.party) + "</a>").join(" → ") + "</div>" +
      '<div class="small"><a href="#/s/' + enc(shape.s) + '">Elections in ' + esc(shape.s) + " →</a></div>";
  }

  function info(name) {
    const box = document.getElementById("info");
    if (!name) { box.innerHTML = '<span class="muted small">Hover over or tap a ' + (wantKind() ? "seat" : "state") + ".</span>"; return; }
    const x = current.get(name) || {};
    let html = "<b>" + esc(name) + "</b><br>";
    if (homeState.type === "gov") {
      const g = x.gov;
      html += g && g.party
        ? '<span class="chip">' + dot(g.party) + esc(g.party) + "</span> " + (g.alliance ? '<span class="small muted">' + esc(g.alliance) + "</span>" : "") +
          '<div class="small">Chief Minister ' + esc(g.cm) + (g.since ? ", since " + esc(g.since) : "") + "</div>"
        : '<div class="small muted">' + esc((g && g.note) || "No elected legislature.") + "</div>";
    } else if (x.r) {
      const r = x.r;
      html += '<div class="small"><a href="' + r.href + '">' + esc(r.title) + "</a>" + (r.via && r.via !== name ? " · " + esc(r.via) + "'s result" : "") + ", " + r.seats + " seats</div>" +
        (x.totals ? '<div class="chips">' + x.totals.map(([k, n]) => '<span class="chip">' + dot(k) + esc(k) + " " + n + "</span>").join("") + "</div>" : "") +
        '<div class="chips">' + r.parties.slice(0, 6).map(([p, n]) => '<span class="chip">' + dot(p) + esc(p) + " " + n + "</span>").join("") +
        (r.parties.length > 6 ? '<span class="chip">others ' + r.parties.slice(6).reduce((t, q) => t + q[1], 0) + "</span>" : "") + "</div>";
    } else {
      html += '<div class="small muted">' + (homeState.type === "ae" ? "No elected assembly in " + homeState.year + "." : "No Lok Sabha result for this area in " + homeState.year + ".") + "</div>";
    }
    box.innerHTML = html + '<div class="small"><a href="#/s/' + enc(name) + '">Elections in ' + esc(name) + " →</a></div>";
  }
  let lastInfo = "";

  function paint() {
    const { type, by, year } = homeState;
    const want = wantKind();
    if (want && (!seatData || seatData.kind !== want) && !failed.has(want) && loading !== want) {
      loading = want;
      ensureSeats(want).then(() => { loading = null; if (document.getElementById("gseat")) paint(); });
    }
    const { era, useAlliance } = compute();
    const seatLayer = !!(want && seatData && seatData.kind === want);
    document.querySelectorAll("#mtype button").forEach((b) => b.classList.toggle("on", b.dataset.t === type));
    document.querySelectorAll("#mode button").forEach((b) => b.classList.toggle("on", b.dataset.mode === by));
    const isGov = type === "gov";
    const seatMode = !isGov && homeState.area === "seat";
    const changes = seatMode && homeState.changes && seatLayer;
    const focus = seatMode ? homeState.focus : "";
    document.getElementById("area").hidden = isGov;
    document.getElementById("seatopts").hidden = !seatMode;
    document.querySelectorAll("#area button").forEach((b) => b.classList.toggle("on", b.dataset.area === homeState.area));
    document.getElementById("changes").classList.toggle("on", homeState.changes);
    document.getElementById("changes").setAttribute("aria-pressed", homeState.changes);
    document.getElementById("focus").value = homeState.focus;
    zoomTo(focus);
    yearInput.value = isGov ? maxYear : year;
    ["year", "yprev", "ynext", "play"].forEach((k) => (document.getElementById(k).disabled = isGov));
    document.getElementById("slider").classList.toggle("off", isGov);
    document.getElementById("ylabel").textContent = isGov ? "Now" : String(year);
    const lsNow = hist.lok_sabha.filter((e) => e.year <= year).pop();
    const unit = useAlliance ? "alliance" : "party";
    document.getElementById("maptext").textContent = isGov
      ? "Each state is coloured by the party of its Chief Minister, as listed on " + asOf + ". Grey union territories have no elected legislature. Tap a state for its elections."
      : !seatMode
        ? "Each state is coloured by the " + unit + " that won the most " + (type === "ls" ? "of its Lok Sabha seats in the general election" : "seats in its assembly election") + " in force in the chosen year." + (type === "ae" ? " Grey means no elected assembly then." : "") + " Tap a state for its elections."
        : (homeState.changes
          ? "Bright seats changed hands: each has the colour of the " + unit + " that won it from another one at the seat's previous election. Faded seats were held, and grey ones can't be compared with the election before. "
          : "Each " + (type === "ls" ? "Lok Sabha seat is coloured by the " + unit + " of the MP who won it in the general election" : "assembly seat is coloured by the " + unit + " of the MLA who won it in the state's election") + " in force in the chosen year. ") +
          "Where that election's seat borders aren't available, the whole state " + (homeState.changes ? "is left faded" : "takes the colour of the " + unit + " that won most seats") + ". Tap a seat for its winners over the years.";
    const whole = isGov ? [] : map.states.map((s) => s.name).filter((n) => !coveredAreas.has(n) && (current.get(n) || {}).key).sort();
    let seatNote = "";
    if (!isGov && !want) seatNote = "";
    else if (!isGov && !seatLayer) seatNote = failed.has(want) ? "Seat borders couldn't be loaded, so states are shown whole. Refresh the page to try again. " : "Loading seat borders… ";
    else if (!isGov && type === "ls" && !bySeat.size) seatNote = "Lok Sabha seat borders before the 2008 redraw aren't available as open data, so each state is shown whole. ";
    else if (!isGov && whole.length) seatNote = "Shown as whole states, as their seat borders for this election aren't available: " + whole.map(esc).join(", ") + ". ";
    document.getElementById("yearnote").innerHTML = isGov
      ? "The year slider works on the seat maps. Who governed each state in past years isn't in the data yet."
      : (type === "ls" && lsNow ? "Showing the Lok Sabha elected in " + lsNow.year + ". " : "") +
        (by === "alliance" && !era ? "There was no national alliance before " + firstEra + ", so this year is shown by party. " : "") +
        (useAlliance ? "Alliances as at the " + esc(era.label) + ". " : "") + seatNote +
        (changes ? "By-elections aren't included. A renamed " + (useAlliance ? "alliance (UPA, now INDIA) doesn't count as a change; a party that switched alliance does. " : "party (TRS, now BRS) doesn't count as a change; a party that split (Shiv Sena, NCP, LJP) does. ") : "") +
        "State borders are today's; a state that was part of another then shows that state's result.";
    document.getElementById("mapsrc").innerHTML = isGov
      ? 'Source: <a href="' + esc(gov.source.url) + '">' + esc(gov.source.name) + "</a>. "
      : "Seats from the Election Commission of India's results, as in the rest of this site. " + (useAlliance ? esc(al.note) + " " : "");
    document.getElementById("mapsrc").innerHTML += 'Map: <a href="' + esc(map.source.url) + '">' + esc(map.source.name) + "</a>" +
      (seatLayer && seatData.source.url !== map.source.url ? '; seat borders: <a href="' + esc(seatData.source.url) + '">' + esc(seatData.source.name) + "</a>" : seatLayer ? ", state and seat borders" : "") + ", simplified. Party colours are this site's choice.";
    document.querySelectorAll("#gst path").forEach((p) => {
      const k = (current.get(p.dataset.name) || {}).key;
      // Under drawn seats, any gap (an area the seat file leaves out) shows the state's leading party, faded.
      p.style.fill = k ? color(k) : NO_GOV;
      p.style.fillOpacity = changes ? "0.12" : coveredAreas.has(p.dataset.name) ? "0.4" : "";
      if (changes) p.style.fill = NO_GOV;
    });
    const gseat = document.getElementById("gseat");
    gseat.style.display = seatLayer ? "" : "none";
    let unmatched = 0;
    if (seatLayer) gseat.querySelectorAll("path").forEach((p) => {
      const i = +p.dataset.i;
      const x = seatsDrawn.get(i);
      const show = x || bySeat.has(seatData.shapes[i].s);
      p.style.display = show ? "" : "none";
      p.classList.toggle("pin", i === pinned);
      p.style.opacity = focus && seatData.shapes[i].s !== focus ? "0.25" : "";
      if (show && !x && (!focus || seatData.shapes[i].s === focus)) unmatched++;
      if (show) p.style.fill = x && !(changes && x.changed == null) ? color(x.key) : UNMATCHED;
      p.style.fillOpacity = !changes || (x && x.changed) ? "" : x && x.changed === false ? "0.18" : "0.4";
    });
    const none = isGov ? "No legislature" : type === "ae" ? "No assembly then" : "No result";
    const groups = {};
    for (const s of map.states) {
      if (coveredAreas.has(s.name) || (focus && s.name !== focus)) continue;
      const k = (current.get(s.name) || {}).key || none;
      (groups[k] = groups[k] || []).push(s.name);
    }
    const order = Object.keys(groups).sort((a, b) => (a === none) - (b === none) || groups[b].length - groups[a].length || a.localeCompare(b));
    let seatLegend = "";
    const inView = [...seatsDrawn].filter(([i]) => !focus || seatData.shapes[i].s === focus).map(([, x]) => x);
    if (inView.length && changes) seatLegend = changeLegend(inView, unmatched, focus) + (order.length ? '<div class="small" style="margin-top:8px"><b>States shown whole, so not compared</b></div>' : "");
    else if (inView.length) {
      const n = {};
      for (const x of inView) n[x.key] = (n[x.key] || 0) + 1;
      const keys = Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
      const top = keys.length > 14 ? keys.slice(0, 12) : keys;
      const rest = keys.slice(top.length).reduce((t, k) => t + n[k], 0);
      seatLegend = '<div class="small"><b>' + fmt(inView.length) + " seats on the map" + (focus ? " in " + esc(focus) : "") + "</b></div>" +
        '<div class="chips">' + top.map((k) => '<span class="chip">' + dot(k) + esc(k) + " " + n[k] + "</span>").join("") +
        (rest ? '<span class="chip">' + (keys.length - top.length) + " other parties " + rest + "</span>" : "") +
        (unmatched ? '<span class="chip"><i style="background:' + UNMATCHED + '"></i>Border not matched ' + unmatched + "</span>" : "") + "</div>" +
        (order.length ? '<div class="small" style="margin-top:8px"><b>States shown whole</b></div>' : "");
    }
    document.getElementById("legend").innerHTML = seatLegend + '<div class="legend">' + order.map((k) =>
      '<div class="lg"><span class="chip">' + (k === none ? '<i style="background:' + NO_GOV + '"></i>' : dot(k)) + esc(k) + " " + groups[k].length + "</span> " +
      '<span class="small">' + groups[k].sort().map((n) => '<a href="#/s/' + enc(n) + '">' + esc(n) + "</a>").join(", ") + "</span></div>").join("") + "</div>";
    document.getElementById("changelist").innerHTML = changes && focus ? changeTable(inView, focus) : "";
    if (pinned != null && seatLayer && (seatsDrawn.has(pinned) || bySeat.has(seatData.shapes[pinned].s))) seatInfo(pinned);
    else info(lastInfo);
  }

  // How many seats changed hands, and the commonest changes.
  function changeLegend(seats, unmatched, focus) {
    const flips = new Map();
    let changed = 0, held = 0;
    for (const x of seats) {
      if (x.changed === false) held++;
      if (!x.changed) continue;
      changed++;
      const k = x.beforeKey + "\n" + x.key;
      flips.set(k, (flips.get(k) || 0) + 1);
    }
    const none = seats.length - changed - held + unmatched;
    const top = [...flips].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const shown = top.slice(0, 12);
    const rest = top.slice(12).reduce((t, f) => t + f[1], 0);
    return '<div class="small"><b>' + fmt(changed) + " of " + fmt(changed + held) + " seats changed hands" + (focus ? " in " + esc(focus) : "") + "</b>" +
      (none ? '<br><span class="muted">' + fmt(none) + " more can't be compared: the election before used other borders or isn't in the data, or the seat's border wasn't matched.</span>" : "") + "</div>" +
      '<div class="flips">' + shown.map(([k, n]) => {
        const [a, b] = k.split("\n");
        return '<div><span class="chip">' + dot(a) + esc(a) + '</span> → <span class="chip">' + dot(b) + esc(b) + "</span> <b>" + fmt(n) + "</b></div>";
      }).join("") + (rest ? '<div class="small muted">Other changes: ' + fmt(rest) + "</div>" : "") + "</div>" +
      (changed && !focus ? '<div class="small muted">Zoom to a state to list its seats.</div>' : "");
  }
  function changeTable(seats, name) {
    const rows = seats.filter((x) => x.changed).sort((a, b) => a.name.localeCompare(b.name));
    if (!rows.length) return '<p class="muted small">' + (seats.some((x) => x.changed === false) ? "No seat in " + esc(name) + " changed hands at this election." : "Nothing to compare in " + esc(name) + " for this year: the election before used other seat borders or isn't in the data.") + "</p>";
    return "<h3>Seats that changed hands in " + esc(name) + '</h3><div class="changes"><table><thead><tr><th>Constituency</th><th>Before</th><th>Now</th></tr></thead><tbody>' +
      rows.map((x) => '<tr><td><a href="' + seatHref(x) + '">' + esc(x.name) + "</a></td>" +
        [[x.before.party, x.beforeKey, x.before.year], [x.party, x.key, seatData.res.get(x.id).year]].map(([p, k, y]) =>
          "<td>" + dot(p, y) + esc(p) + (k !== p ? ' <span class="small muted">' + esc(k) + "</span>" : "") + ' <span class="small muted">' + y + "</span></td>").join("") + "</tr>").join("") +
      "</tbody></table></div>";
  }
  // Zoom the map to one state, or back out to all of India; border lines get thinner to match.
  function zoomTo(name) {
    const svg = document.querySelector("#map svg");
    if (svg.dataset.zoom === name) return;
    svg.dataset.zoom = name;
    const path = name && [...document.querySelectorAll("#gst path")].find((p) => p.dataset.name === name);
    if (!path) { svg.setAttribute("viewBox", map.viewBox); svg.style.setProperty("--z", 1); return; }
    const b = path.getBBox();
    const full = map.viewBox.split(" ").map(Number);
    const w = Math.max(b.width, b.height * full[2] / full[3]) * 1.08, h = w * full[3] / full[2];
    svg.setAttribute("viewBox", [b.x + b.width / 2 - w / 2, b.y + b.height / 2 - h / 2, w, h].map((v) => v.toFixed(2)).join(" "));
    svg.style.setProperty("--z", Math.pow(w / full[2], 0.75).toFixed(4));
  }
  const setYear = (y) => { homeState.year = Math.max(minYear, Math.min(maxYear, y)); paint(); };
  const stop = () => { clearInterval(timer); timer = null; document.getElementById("play").textContent = "Play"; };
  document.querySelectorAll("#mtype button").forEach((b) => (b.onclick = () => { stop(); if (homeState.type !== b.dataset.t) pinned = null; homeState.type = b.dataset.t; failed.clear(); paint(); }));
  document.querySelectorAll("#area button").forEach((b) => (b.onclick = () => { homeState.area = b.dataset.area; pinned = null; failed.clear(); paint(); }));
  document.getElementById("changes").onclick = () => { homeState.changes = !homeState.changes; paint(); };
  document.getElementById("focus").onchange = (e) => { homeState.focus = e.target.value; lastInfo = e.target.value; pinned = null; paint(); };
  document.querySelectorAll("#mode button").forEach((b) => (b.onclick = () => { homeState.by = b.dataset.mode; paint(); }));
  yearInput.addEventListener("input", () => { stop(); setYear(+yearInput.value); });
  document.getElementById("yprev").onclick = () => { stop(); setYear(homeState.year - 1); };
  document.getElementById("ynext").onclick = () => { stop(); setYear(homeState.year + 1); };
  document.getElementById("play").onclick = () => {
    if (timer) return stop();
    if (homeState.year >= maxYear) setYear(minYear);
    document.getElementById("play").textContent = "Pause";
    timer = setInterval(() => {
      if (!document.getElementById("play")) return clearInterval(timer);
      if (homeState.year >= maxYear) return stop();
      setYear(homeState.year + 1);
    }, 700);
  };
  const gseat = document.getElementById("gseat");
  gseat.addEventListener("mouseover", (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null && seatData && pinned == null) seatInfo(+i); });
  gseat.addEventListener("click", (e) => {
    const i = e.target.dataset && e.target.dataset.i;
    if (i == null || !seatData) return;
    // Tapping the same seat again lets go of it.
    pinned = pinned === +i ? null : +i;
    gseat.querySelectorAll(".pin").forEach((p) => p.classList.remove("pin"));
    if (pinned != null) { e.target.classList.add("pin"); e.target.parentNode.append(e.target); }
    seatInfo(+i);
    document.getElementById("info").scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  document.querySelectorAll("#gst path").forEach((p) => {
    const show = () => { if (pinned != null) return; lastInfo = p.dataset.name; info(lastInfo); };
    p.addEventListener("mouseenter", show);
    p.addEventListener("focus", show);
    p.addEventListener("click", () => { location.hash = "#/s/" + enc(p.dataset.name); });
    p.addEventListener("keydown", (e) => { if (e.key === "Enter") location.hash = "#/s/" + enc(p.dataset.name); });
  });
  paint();
}

// ---------- one state ----------
async function viewState(name) {
  setNav("results");
  const [idx, gov] = await Promise.all([loadIndex(), loadGov()]);
  const names = [name].concat(FORMER[name] || []);
  const g = gov.states[name];
  const assembly = idx.elections.filter((e) => e.type === "assembly" && names.includes(e.state)).sort((a, b) => b.year - a.year);
  const local = idx.elections.filter((e) => e.type === "local" && e.state === name).sort((a, b) => b.year - a.year);
  const ls = idx.elections.filter((e) => e.type === "lok_sabha").sort((a, b) => b.year - a.year);
  $app.innerHTML =
    '<p class="small"><a href="#/">← Map</a></p><h1>' + esc(name) + "</h1>" +
    (g && g.party ? '<p>Governed by <span class="chip">' + dot(g.party) + esc(g.party) + "</span> " + (g.alliance ? '<span class="small muted">(' + esc(g.alliance) + ")</span> " : "") +
      "· Chief Minister " + esc(g.cm) + (g.since ? " since " + esc(g.since) : "") + "</p>"
      : '<p class="muted">' + esc((g && g.note) || "No elected legislature.") + "</p>") +
    '<p><a class="button" href="#/compare?s=' + enc(name) + '">Compare elections in ' + esc(name) + "</a> " +
    '<a class="button" href="#/alliance?e=' + enc(ls[0] ? ls[0].id : "") + "&s=" + enc(name) + '">Try an alliance</a></p>' +
    "<h2>Assembly elections</h2>" +
    (assembly.length ? '<div class="grid">' + assembly.map((e) => card(e)).join("") + "</div>" : '<p class="muted">No assembly elections in the data.</p>') +
    (FORMER[name] && assembly.some((e) => e.state !== name) ? '<p class="small muted">Includes elections held as ' + esc(FORMER[name].join(", ")) + ", which covered part or all of today's state.</p>" : "") +
    "<h2>Lok Sabha results in " + esc(name) + "</h2>" +
    '<p class="small muted">Each link opens that general election with ' + esc(name) + "'s seats selected; the national result is one click away.</p>" +
    '<p class="years">' + ls.map((e) => '<a href="#/e/' + enc(e.id) + "?s=" + enc(name) + '">' + e.year + "</a>").join(" · ") + "</p>" +
    "<h2>Local body elections</h2>" +
    (local.length ? '<div class="grid">' + local.map((e) => card(e)).join("") + "</div>" : '<p class="muted">Not added for ' + esc(name) + " yet.</p>");
}

// ---------- all elections list ----------
async function viewList() {
  setNav("results");
  const idx = await loadIndex();
  const states = [...new Set(idx.elections.map((e) => e.state).filter(Boolean))].sort();
  const decades = [...new Set(idx.elections.map((e) => Math.floor(e.year / 10) * 10))].sort((a, b) => b - a);
  $app.innerHTML =
    '<p class="small"><a href="#/">← Map</a></p><h1>All elections</h1>' +
    '<p class="muted">' + idx.counts.lok_sabha + " Lok Sabha, " + idx.counts.assembly + " state assembly and " + idx.counts.local + " local body elections.</p>" +
    '<div class="controls">' +
    '<input type="search" id="q" placeholder="Search a state, year or election, e.g. Kerala 2026">' +
    '<select id="type"><option value="">All types</option><option value="lok_sabha">Lok Sabha</option><option value="assembly">Assembly</option><option value="local">Local body</option></select>' +
    '<select id="state"><option value="">All states</option>' + states.map((s) => "<option>" + esc(s) + "</option>").join("") + "</select>" +
    '<select id="decade"><option value="">All years</option>' + decades.map((d) => '<option value="' + d + '">' + d + "s</option>").join("") + "</select>" +
    "</div>" +
    '<p class="small muted">To find a seat or candidate, open an election and search inside it.</p>' +
    '<div id="list"></div>';
  for (const k of ["q", "type", "state", "decade"]) {
    const el = document.getElementById(k);
    el.value = listState[k];
    el.addEventListener("input", () => { listState[k] = el.value; draw(); });
  }
  let shown = 60;
  function draw() {
    const words = listState.q.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = idx.elections.filter((e) => {
      if (listState.type && e.type !== listState.type) return false;
      if (listState.state && e.state !== listState.state && !(e.type === "lok_sabha")) return false;
      if (listState.decade && Math.floor(e.year / 10) * 10 !== +listState.decade) return false;
      const hay = (e.title + " " + (e.state || "") + " " + e.year + " " + TYPE[e.type] + " " + e.top.map((p) => p.party).join(" ")).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    document.getElementById("list").innerHTML = rows.length
      ? '<div class="grid">' + rows.slice(0, shown).map((e) =>
          card(e, "#/e/" + enc(e.id) + (listState.state && e.type === "lok_sabha" ? "?s=" + enc(listState.state) : ""))).join("") + "</div>" +
        (rows.length > shown ? '<div class="more"><button id="more">Show ' + Math.min(60, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No election matches.</p>';
    const more = document.getElementById("more");
    if (more) more.onclick = () => { shown += 60; draw(); };
  }
  draw();
}

// ---------- shared pieces for an election ----------
function partyTable(summary, parties, limit, seatHref) {
  const rows = summary.parties;
  const counting = rows.some((p) => p.leading);
  const max = Math.max(...rows.map((p) => p.vote_share || 0), 1);
  const body = rows.slice(0, limit).map((p) =>
    "<tr><td>" + dot(p.party) + (p.party === "IND" || p.party === "OTH" ? "<b>" + esc(p.party) + "</b>" : '<a href="#/p/' + enc(p.party) + '"><b>' + esc(p.party) + "</b></a>") + ' <span class="small muted hide-sm">' + esc(parties[p.party] && parties[p.party] !== p.party ? parties[p.party] : "") + "</span></td>" +
    '<td class="n">' + (seatHref && p.won ? '<a href="' + seatHref(p.party) + '" title="Show the seats ' + esc(p.party) + ' won">' + p.won + "</a>" : p.won) + "</td>" + (counting ? '<td class="n">' + (p.leading || 0) + "</td>" : "") +
    '<td class="n hide-sm">' + fmt(p.contested) + '</td><td class="n">' + fmt(p.votes) + '</td><td class="n">' + pct(p.vote_share) + "</td>" +
    '<td class="barcell hide-sm"><div class="bar" style="width:' + (100 * (p.vote_share || 0) / max) + "%;background:" + color(p.party) + '"></div></td></tr>').join("");
  return '<div class="tablewrap"><table><thead><tr><th>Party</th><th class="n">Won</th>' + (counting ? '<th class="n">Leading</th>' : "") +
    '<th class="n hide-sm">Contested</th><th class="n">Votes</th><th class="n">Vote share</th><th class="hide-sm"></th></tr></thead><tbody>' + body + "</tbody></table></div>";
}

function seatBar(parties, total) {
  total = total || 1;
  return '<div class="seatbar" title="Seats by party">' + parties.filter((p) => p.won || p.leading).map((p) =>
    '<span title="' + esc(p.party + ": " + p.won + (p.leading ? " won, " + p.leading + " leading" : "")) + '" style="width:' +
    (100 * (p.won + (p.leading || 0)) / total) + "%;background:" + color(p.party) + '"></span>').join("") + "</div>";
}

function winnerOf(con) {
  const real = con.candidates.filter((c) => c[1] !== "NOTA");
  const w = real.find((c) => c[4]) || (String(con.status || "").startsWith("counting") ? real[0] : null);
  const others = real.filter((c) => c !== w);
  const margin = w && others.length && w[2] != null && others[0][2] != null ? w[2] - others[0][2] : null;
  return { w, ru: others[0], margin, lead: w && !w[4] };
}

const realCount = (cs) => cs.reduce((n, c) => n + c.candidates.filter((k) => k[1] !== "NOTA").length, 0);

// State-wise breakdown of a Lok Sabha election.
function stateTable(el, id, top = 3) {
  const rows = Object.entries(el.by_state).sort((a, b) => b[1].seats - a[1].seats || a[0].localeCompare(b[0]));
  return '<div class="tablewrap"><table><thead><tr><th>State</th><th class="n">Seats</th><th>Seats won</th><th class="hide-sm">Largest vote share</th><th class="n hide-sm">Turnout</th></tr></thead><tbody>' +
    rows.map(([st, s]) => {
      const won = s.parties.filter((p) => p.won || p.leading);
      const byShare = s.parties.slice().sort((a, b) => (b.vote_share || 0) - (a.vote_share || 0))[0];
      return '<tr><td><a href="#/e/' + enc(id) + "?s=" + enc(st) + '">' + esc(st) + '</a></td><td class="n">' + s.seats + "</td><td>" +
        '<div class="chips">' + won.slice(0, top).map((p) => '<span class="chip">' + dot(p.party) + esc(p.party) + " " + (p.won + (p.leading || 0)) + "</span>").join("") +
        (won.length > top ? '<span class="chip">others ' + won.slice(top).reduce((n, p) => n + p.won + (p.leading || 0), 0) + "</span>" : "") + "</div></td>" +
        '<td class="hide-sm">' + (byShare ? esc(byShare.party) + " " + pct(byShare.vote_share) : "–") + '</td><td class="n hide-sm">' + (s.turnout ? s.turnout.toFixed(1) + "%" : "–") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
}

// Seats as a half-circle of dots, largest party on the left.
function hemicycle(parties, total, majority) {
  const list = parties.map((p) => [p.party, (p.won || 0) + (p.leading || 0)]).filter((x) => x[1] > 0);
  const n = list.reduce((a, x) => a + x[1], 0);
  if (!n || n > 800) return "";
  const rows = Math.max(1, Math.min(12, Math.round(Math.sqrt(n / 5))));
  const R = 100, r0 = rows === 1 ? R : R * 0.42;
  const radii = Array.from({ length: rows }, (_, i) => (rows === 1 ? R : r0 + (R - r0) * i / (rows - 1)));
  const sumR = radii.reduce((a, r) => a + r, 0);
  let left = n;
  const counts = radii.map((r, i) => { const k = i === rows - 1 ? left : Math.round(n * r / sumR); left -= k; return k; });
  const pts = [];
  radii.forEach((r, i) => {
    const k = counts[i];
    for (let m = 0; m < k; m++) {
      const a = k === 1 ? Math.PI / 2 : Math.PI - (Math.PI * m) / (k - 1);
      pts.push([a, r, 110 + r * Math.cos(a), 106 - r * Math.sin(a)]);
    }
  });
  pts.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const size = Math.min(4.2, (R - r0) / Math.max(rows - 1, 1) * 0.42 || 4.2, (Math.PI * R) / Math.max(counts[rows - 1], 1) * 0.42);
  let i = 0, dots = "";
  for (const [party, k] of list) {
    dots += '<g fill="' + color(party) + '"><title>' + esc(party + ": " + k) + "</title>";
    for (let j = 0; j < k; j++, i++) dots += '<circle cx="' + pts[i][2].toFixed(1) + '" cy="' + pts[i][3].toFixed(1) + '" r="' + size.toFixed(2) + '"/>';
    dots += "</g>";
  }
  return '<div class="hemi"><svg viewBox="0 0 220 114" role="img" aria-label="Seats by party">' + dots +
    '<text x="110" y="96" text-anchor="middle" class="hn">' + fmt(n) + "</text>" +
    (majority ? '<text x="110" y="110" text-anchor="middle" class="hs">majority ' + majority + "</text>" : "") + "</svg></div>";
}

// Closest contests and biggest wins among a set of seats.
function highlights(id, cons) {
  const rows = [];
  for (const c of cons) {
    const { w, ru, margin } = winnerOf(c);
    if (!w || !ru || margin == null || w[3] == null || ru[3] == null) continue;
    rows.push({ c, w, ru, margin, gap: w[3] - ru[3] });
  }
  if (rows.length < 6) return "";
  const li = (r) => '<li><a href="#/e/' + enc(id) + "/c/" + enc(r.c.state) + "/" + r.c.no + "/" + enc(r.c.name) + '">' + esc(r.c.name) + "</a> " +
    dot(r.w[1]) + '<span class="small">' + esc(r.w[0]) + " (" + esc(r.w[1]) + ") beat " + esc(r.ru[0]) + " (" + esc(r.ru[1]) + ") by <b>" + fmt(r.margin) + "</b> votes, " + r.gap.toFixed(r.gap < 1 ? 2 : 1) + " points of vote share</span></li>";
  const close = rows.slice().sort((a, b) => a.margin - b.margin).slice(0, 5);
  const big = rows.slice().sort((a, b) => b.gap - a.gap).slice(0, 5);
  return '<div class="hl"><div><h3>Closest contests</h3><ol>' + close.map(li).join("") + "</ol></div>" +
    "<div><h3>Biggest wins</h3><ol>" + big.map(li).join("") + "</ol></div></div>";
}

// ---------- one election ----------
async function viewElection(id, params) {
  setNav("results");
  $app.innerHTML = '<p class="muted">Loading ' + esc(id) + "…</p>";
  const el = await loadElection(id);
  symYear = el.year;
  if (el.type === "local") return viewLocal(el, params);
  const isLS = el.type === "lok_sabha";
  let party = params.get("p") || "";
  let st = isLS && params.get("s") && el.by_state[params.get("s")] ? params.get("s") : "";
  let wise = isLS && !st && params.get("view") === "states";
  let q = params.get("q") || "";
  let partyLimit = 15;
  let shown = 100;
  const cands = realCount(el.constituencies);
  const back = !isLS && el.state ? '<a href="#/s/' + enc(el.state) + '">← ' + esc(el.state) + "</a>" : '<a href="#/">← Map</a>';

  $app.innerHTML =
    '<p class="small">' + back + "</p>" +
    "<h1>" + esc(el.title) + (el.status !== "final" ? '<span class="badge counting">counting</span>' : "") + "</h1>" +
    '<p class="small muted">' + (el.status !== "final" ? "Live figures, last read " + esc((el.updated || "").replace("T", " ").replace("Z", " UTC")) + ". " : "") +
    "Source: " + (el.source && el.source.url ? '<a href="' + esc(el.source.url) + '">' + esc(el.source.name) + "</a>" : esc(el.source && el.source.name)) + "</p>" +
    (el.source && el.source.note ? '<div class="note">' + esc(el.source.note) + "</div>" : "") +
    (isLS ? '<div class="tabs" id="scope"><button data-s="">All of India</button><button data-s="*">State-wise</button>' +
      '<select id="st"><option value="">One state…</option>' + Object.keys(el.by_state).sort().map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select></div>" : "") +
    '<p class="small" id="links"></p>' +
    '<div id="summary"></div>' +
    '<div id="conswrap"><h2 id="consh">Constituencies</h2><div id="pfilter"></div>' +
    '<div class="controls"><input type="search" id="cq" placeholder="Search a seat, candidate or party"></div>' +
    '<div id="cons"></div></div>';

  const cq = document.getElementById("cq");
  cq.value = q;
  cq.addEventListener("input", () => { q = cq.value; shown = 100; drawCons(); });
  if (isLS) {
    const go = () => {
      history.replaceState(null, "", "#/e/" + enc(id) + (st ? "?s=" + enc(st) + (party ? "&p=" + enc(party) : "") : wise ? "?view=states" : party ? "?p=" + enc(party) : ""));
      partyLimit = 15; shown = 100; drawSummary(); drawCons();
    };
    document.getElementById("st").addEventListener("input", (e) => { st = e.target.value; wise = false; go(); });
    document.querySelectorAll("#scope button").forEach((b) => (b.onclick = () => {
      st = ""; wise = b.dataset.s === "*"; document.getElementById("st").value = ""; go();
    }));
  }

  function drawSummary() {
    if (isLS) document.querySelectorAll("#scope button").forEach((b) => b.classList.toggle("on", !st && (b.dataset.s === "*") === wise));
    const cmpState = st || el.state || "";
    document.getElementById("links").innerHTML =
      (cmpState ? '<a href="#/compare?s=' + enc(cmpState) + "&e=" + enc(isLS ? id + "@" + cmpState : id) + '">Compare with another election in ' + esc(cmpState) + "</a> · " : "") +
      '<a href="#/alliance?e=' + enc(id) + (st ? "&s=" + enc(st) : "") + '">Try an alliance on this result</a>';
    const s = st ? el.by_state[st] : el.summary;
    const seatsCands = st ? realCount(el.constituencies.filter((c) => c.state === st)) : cands;
    let html = '<div class="stats">' +
      "<div><b>" + fmt(s.seats) + "</b><span>seats" + (st ? " in " + esc(st) : "") + "</span></div>" +
      "<div><b>" + (s.turnout ? s.turnout.toFixed(2) + "%" : "–") + "</b><span>turnout</span></div>" +
      "<div><b>" + fmt(s.valid_votes) + "</b><span>valid votes</span></div>" +
      "<div><b>" + fmt(seatsCands) + "</b><span>candidates</span></div>" +
      (s.nota_votes ? "<div><b>" + fmt(s.nota_votes) + "</b><span>NOTA votes</span></div>" : "") +
      "</div>" + '<div class="hemirow">' + hemicycle(s.parties, s.seats, st ? null : Math.floor(s.seats / 2) + 1) +
      '<div class="hemilegend chips">' + s.parties.filter((p) => p.won || p.leading).slice(0, 12).map((p) =>
        '<span class="chip">' + dot(p.party) + esc(p.party) + " " + (p.won + (p.leading || 0)) + "</span>").join("") + "</div></div>" + seatBar(s.parties, s.seats);
    if (wise) {
      html += "<h2>Result by state</h2>" + stateTable(el, id, 5);
    } else {
      html += "<h2>Parties" + (st ? " in " + esc(st) : isLS ? ", all of India" : "") + "</h2>" + partyTable(s, el.parties || {}, partyLimit, (p) => "#/e/" + enc(id) + "?" + (st ? "s=" + enc(st) + "&" : "") + "p=" + enc(p)) +
        (s.parties.length > partyLimit ? '<div class="more"><button id="allp">Show all ' + s.parties.length + " parties</button></div>" : "");
      html += highlights(id, st ? el.constituencies.filter((c) => c.state === st) : el.constituencies);
      if (isLS && !st) html += '<h2>Result by state</h2><p class="small muted">Tap a state to see its seats and parties.</p>' + stateTable(el, id);
      if (isLS && st) html += '<p class="small"><a href="#/e/' + enc(id) + '">See the all-India result</a> · <a href="#/s/' + enc(st) + '">Other elections in ' + esc(st) + "</a></p>";
    }
    document.getElementById("summary").innerHTML = html;
    document.getElementById("conswrap").style.display = wise ? "none" : "";
    const b = document.getElementById("allp");
    if (b) b.onclick = () => { partyLimit = 1e9; drawSummary(); };
  }

  function drawCons() {
    const ql = q.trim().toLowerCase();
    const pf = document.getElementById("pfilter");
    pf.innerHTML = party ? '<p class="note">Showing the seats won by ' + dot(party) + "<b>" + esc(party) + "</b>" + (el.parties && el.parties[party] && el.parties[party] !== party ? " (" + esc(el.parties[party]) + ")" : "") +
      ' <button id="pclear" type="button">Show all seats</button> <a href="#/p/' + enc(party) + '">More about ' + esc(party) + "</a></p>" : "";
    if (party) document.getElementById("pclear").onclick = () => { party = ""; drawCons(); history.replaceState(null, "", "#/e/" + enc(id) + (st ? "?s=" + enc(st) : "")); };
    const rows = el.constituencies.filter((c) => {
      if (st && c.state !== st) return false;
      if (party) { const w = winnerOf(c).w; if (!w || w[1] !== party) return false; }
      if (!ql) return true;
      const hay = (c.no + " " + c.name + " " + c.state + " " + c.candidates.map((k) => k[0] + " " + k[1]).join(" ")).toLowerCase();
      return ql.split(/\s+/).every((w) => hay.includes(w));
    });
    const body = rows.slice(0, shown).map((c) => {
      const { w, margin, lead } = winnerOf(c);
      const matchCand = ql && !c.name.toLowerCase().includes(ql) ? c.candidates.find((k) => k[0].toLowerCase().includes(ql)) : null;
      return '<tr><td class="n">' + c.no + '</td><td><a href="#/e/' + enc(id) + "/c/" + enc(c.state) + "/" + c.no + "/" + enc(c.name) + '">' + hl(c.name, ql) + "</a>" +
        (c.reserved && c.reserved !== "GEN" ? ' <span class="small muted">(' + esc(c.reserved) + ")</span>" : "") +
        (isLS && !st ? '<div class="small muted">' + esc(c.state) + "</div>" : "") +
        (matchCand ? '<div class="small">' + hl(matchCand[0], ql) + " (" + esc(matchCand[1]) + ")</div>" : "") + "</td>" +
        "<td>" + (w ? hl(w[0], ql) + (lead ? ' <span class="small muted">leading</span>' : "") : '<span class="muted">' + esc(c.status || "–") + "</span>") + "</td>" +
        '<td><span class="chip">' + (w ? dot(w[1]) : "") + esc(w ? w[1] : "") + "</span></td>" +
        '<td class="n">' + (w ? pct(w[3]) : "–") + '</td><td class="n hide-sm">' + (margin != null ? fmt(margin) : c.status === "uncontested" ? "unopposed" : "–") + "</td>" +
        '<td class="n hide-sm">' + (c.turnout != null ? c.turnout.toFixed(1) + "%" : "–") + "</td></tr>";
    }).join("");
    document.getElementById("cons").innerHTML = rows.length
      ? '<div class="tablewrap"><table><thead><tr><th class="n">No.</th><th>Seat</th><th>Winner</th><th>Party</th><th class="n">Vote share</th><th class="n hide-sm">Margin</th><th class="n hide-sm">Turnout</th></tr></thead><tbody>' + body + "</tbody></table></div>" +
        (rows.length > shown ? '<div class="more"><button id="morec">Show ' + Math.min(100, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No seat matches.</p>';
    const m = document.getElementById("morec");
    if (m) m.onclick = () => { shown += 100; drawCons(); };
  }
  drawSummary();
  drawCons();
  if (party) setTimeout(() => document.getElementById("consh").scrollIntoView(), 0);
}

// ---------- local body election ----------
const KIND_ORDER = ["Corporation", "Municipality", "District Panchayat", "Block Panchayat", "Grama Panchayat"];

function viewLocal(el, params) {
  const fronts = el.summary.fronts.map((f) => f.party);
  const main = fronts.filter((f) => f !== "OTH");
  let kind = params.get("k") ?? "Corporation";
  let q = params.get("q") || "";
  let district = params.get("d") || "";
  let shown = 60;
  const districts = [...new Set(el.bodies.map((b) => b.district))].sort();
  const control = el.summary.control;
  $app.innerHTML =
    '<p class="small"><a href="#/s/' + enc(el.state) + '">← ' + esc(el.state) + "</a></p>" +
    "<h1>" + esc(el.title) + "</h1>" +
    '<p class="small muted">Source: <a href="' + esc(el.source.url) + '">' + esc(el.source.name) + "</a></p>" +
    '<div class="note">' + esc(el.source.note) + "</div>" +
    '<p class="small"><a href="#/compare?s=' + enc(el.state) + "&e=" + enc(el.id) + '">Compare with another election in ' + esc(el.state) + "</a></p>" +
    '<div class="stats"><div><b>' + fmt(el.summary.bodies) + "</b><span>local bodies</span></div><div><b>" + fmt(el.summary.seats) + "</b><span>wards</span></div></div>" +
    seatBar(el.summary.fronts, el.summary.seats) +
    "<h2>Wards won by front</h2>" +
    '<div class="tablewrap"><table><thead><tr><th>Front</th><th class="n">Wards won</th><th class="n">Share of wards</th></tr></thead><tbody>' +
    el.summary.fronts.map((f) => "<tr><td>" + swatch(color(f.party)) + "<b>" + esc(f.party) + '</b> <span class="small muted hide-sm">' + esc((el.fronts_info || {})[f.party] || "") + '</span></td><td class="n">' + fmt(f.won) +
      '</td><td class="n">' + pct(100 * f.won / el.summary.seats) + "</td></tr>").join("") + "</tbody></table></div>" +
    "<h2>Bodies each front controls</h2>" +
    '<div class="tablewrap"><table><thead><tr><th>Type</th>' + main.map((f) => '<th class="n">' + esc(f) + "</th>").join("") +
    '<th class="n">No majority</th><th class="n">Total</th></tr></thead><tbody>' +
    KIND_ORDER.filter((k) => control[k]).map((k) => "<tr><td>" + esc(k) + "</td>" + main.map((f) => '<td class="n">' + (control[k][f] || 0) + "</td>").join("") +
      '<td class="n">' + (control[k]["No majority"] || 0) + '</td><td class="n">' + Object.values(control[k]).reduce((a, b) => a + b, 0) + "</td></tr>").join("") +
    '</tbody></table></div><p class="small muted">A front controls a body here when it won more than half the wards. Who actually took the chair can differ, for example through post-poll support.</p>' +
    "<h2>Wards won by party</h2>" +
    '<div class="chips">' + el.summary.parties.slice(0, 16).map((p) => '<span class="chip">' + dot(p.party) + esc(p.party) + " " + fmt(p.won) + "</span>").join("") + "</div>" +
    "<h2>Local bodies</h2>" +
    '<div class="controls"><select id="kind">' + KIND_ORDER.map((k) => "<option" + (k === kind ? " selected" : "") + ">" + esc(k) + "</option>").join("") +
    '<option value=""' + (kind ? "" : " selected") + '>All types</option></select>' +
    '<select id="dist"><option value="">All districts</option>' + districts.map((d) => "<option" + (d === district ? " selected" : "") + ">" + esc(d) + "</option>").join("") + "</select>" +
    '<input type="search" id="bq" placeholder="Search a local body"></div><div id="bodies"></div>';
  const bq = document.getElementById("bq");
  bq.value = q;
  const upd = () => { shown = 60; drawBodies(); };
  bq.addEventListener("input", () => { q = bq.value; upd(); });
  document.getElementById("kind").addEventListener("input", (e) => { kind = e.target.value; upd(); });
  document.getElementById("dist").addEventListener("input", (e) => { district = e.target.value; upd(); });
  function drawBodies() {
    const ql = q.trim().toLowerCase();
    const rows = el.bodies.filter((b) => (!kind || b.kind === kind) && (!district || b.district === district) && (!ql || b.name.toLowerCase().includes(ql)));
    document.getElementById("bodies").innerHTML = rows.length
      ? '<div class="tablewrap"><table><thead><tr><th>Body</th><th class="hide-sm">District</th><th class="n">Wards</th>' + fronts.map((f) => '<th class="n">' + esc(f) + "</th>").join("") + "<th>Majority</th></tr></thead><tbody>" +
        rows.slice(0, shown).map((b) => '<tr><td><a href="#/e/' + enc(el.id) + "/b/" + enc(b.code) + '">' + hl(b.name, ql) + '</a><div class="small muted">' + esc(b.kind) + '</div></td><td class="hide-sm">' + esc(b.district) + '</td><td class="n">' + b.wards.length + "</td>" +
          fronts.map((f) => '<td class="n">' + (b.fronts[f] || 0) + "</td>").join("") +
          "<td>" + (b.majority ? '<span class="chip">' + dot(b.majority) + esc(b.majority) + "</span>" : '<span class="small muted">none</span>') + "</td></tr>").join("") +
        "</tbody></table></div>" + (rows.length > shown ? '<div class="more"><button id="moreb">Show ' + Math.min(60, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No local body matches.</p>';
    const m = document.getElementById("moreb");
    if (m) m.onclick = () => { shown += 60; drawBodies(); };
  }
  drawBodies();
}

async function viewBody(id, code) {
  setNav("results");
  const el = await loadElection(id);
  symYear = el.year;
  const b = (el.bodies || []).find((x) => x.code === code);
  if (!b) { $app.innerHTML = '<p>Local body not found. <a href="#/e/' + enc(id) + '">Back</a></p>'; return; }
  const fronts = el.summary.fronts.map((f) => f.party);
  $app.innerHTML =
    '<p class="small"><a href="#/e/' + enc(id) + "?k=" + enc(b.kind) + '">← ' + esc(el.title) + "</a></p>" +
    "<h1>" + esc(b.name) + '</h1><p class="muted">' + esc(b.kind) + ", " + esc(b.district) + " district · " + b.wards.length + " wards" +
    (b.majority ? " · " + esc(b.majority) + " has a majority" : " · no front has a majority") + "</p>" +
    seatBar(fronts.map((f) => ({ party: f, won: b.fronts[f] || 0 })), b.wards.length) +
    '<div class="chips">' + fronts.map((f) => '<span class="chip">' + dot(f) + esc(f) + " " + (b.fronts[f] || 0) + "</span>").join("") + "</div>" +
    "<h2>Ward winners</h2>" +
    '<div class="tablewrap"><table><thead><tr><th class="n">Ward</th><th>Name</th><th>Winner</th><th>Party</th><th>Front</th><th class="n">Votes</th></tr></thead><tbody>' +
    b.wards.map((w) => '<tr><td class="n">' + esc(w[0]) + "</td><td>" + esc(w[1]) + "</td><td>" + esc(w[2]) + "</td><td>" + esc(w[3]) + '</td><td><span class="chip">' + dot(w[4]) + esc(w[4]) + '</span></td><td class="n">' + fmt(w[5]) + "</td></tr>").join("") +
    "</tbody></table></div>" +
    '<p class="small muted">Winners\' names are in Malayalam as the State Election Commission published them. Votes are the winner\'s own votes.</p>';
}

// ---------- one constituency ----------
async function viewSeat(id, state, no, name) {
  setNav("results");
  const el = await loadElection(id);
  symYear = el.year;
  const con = el.constituencies.find((c) => c.state === state && c.no === no && (!name || c.name === name)) ||
    el.constituencies.find((c) => c.state === state && c.no === no);
  if (!con) { $app.innerHTML = '<p>Seat not found. <a href="#/e/' + enc(id) + '">Back to ' + esc(el.title) + "</a></p>"; return; }
  const { margin } = winnerOf(con);
  const max = Math.max(...con.candidates.map((c) => c[3] || 0), 1);
  const parties = el.parties || {};
  $app.innerHTML =
    '<p class="small"><a href="#/e/' + enc(id) + (el.type === "lok_sabha" ? "?s=" + enc(state) : "") + '">← ' + esc(el.title) + "</a></p>" +
    "<h1>" + esc(con.name) + "</h1>" +
    '<p class="muted">' + (el.type === "lok_sabha" ? "Lok Sabha seat " : "Assembly seat ") + con.no + ", " + esc(con.state) +
    (con.reserved && con.reserved !== "GEN" ? " · reserved " + esc(con.reserved) : "") + (con.poll_year ? " · polled in " + con.poll_year : "") +
    (con.status && con.status !== "declared" ? " · " + esc(con.status) : "") + "</p>" +
    '<div class="stats">' +
    "<div><b>" + fmt(con.electors) + "</b><span>electors</span></div>" +
    "<div><b>" + fmt(con.voters) + "</b><span>voted</span></div>" +
    "<div><b>" + (con.turnout != null ? con.turnout.toFixed(2) + "%" : "–") + "</b><span>turnout</span></div>" +
    "<div><b>" + (margin != null ? fmt(margin) : "–") + "</b><span>winning margin</span></div></div>" +
    '<div class="tablewrap"><table><thead><tr><th>Candidate</th><th>Party</th><th class="n">Votes</th><th class="n">Share</th><th class="hide-sm"></th></tr></thead><tbody>' +
    con.candidates.map((c) => '<tr class="' + (c[4] ? "won" : "") + '"><td>' + esc(c[0]) + (c[4] ? " ✓" : "") + "</td><td>" + (c[1] === "NOTA" ? "" : dot(c[1])) + (c[1] === "NOTA" || c[1] === "IND" ? esc(c[1]) : '<a href="#/p/' + enc(c[1]) + '">' + esc(c[1]) + "</a>") +
      (parties[c[1]] && parties[c[1]] !== c[1] ? '<div class="small muted hide-sm">' + esc(parties[c[1]]) + "</div>" : "") + "</td>" +
      '<td class="n">' + fmt(c[2]) + '</td><td class="n">' + (c[1] === "NOTA" ? "–" : pct(c[3])) + "</td>" +
      '<td class="barcell hide-sm"><div class="bar" style="width:' + (100 * (c[3] || 0) / max) + "%;background:" + color(c[1]) + '"></div></td></tr>').join("") +
    "</tbody></table></div>" +
    (con.source_url ? '<p class="small muted">Read from <a href="' + esc(con.source_url) + '">ECI\'s page for this seat</a>.</p>' : "") +
    '<h2>This seat in other elections</h2><div id="hist"><button id="loadhist">Show past results for ' + esc(con.name) + "</button></div>";
  document.getElementById("loadhist").onclick = () => seatHistory(el, con);
}

async function seatHistory(el, con) {
  const box = document.getElementById("hist");
  box.innerHTML = '<p class="muted">Loading past elections…</p>';
  const idx = await loadIndex();
  const others = idx.elections.filter((e) => e.type === el.type && (el.type === "lok_sabha" || e.state === el.state));
  const key = norm(con.name);
  const rows = [];
  for (const e of others) {
    const full = await loadElection(e.id);
    const m = full.constituencies.find((c) => c.state === con.state && norm(c.name) === key);
    if (m) rows.push({ e, c: m, ...winnerOf(m) });
  }
  rows.sort((a, b) => b.e.year - a.e.year);
  box.innerHTML = rows.length
    ? '<p class="small muted">Matched by seat name within ' + esc(con.state) + ". Boundaries were redrawn in 1976 and 2008, so a seat with the same name may not cover the same area.</p>" +
      '<div class="tablewrap"><table><thead><tr><th>Year</th><th>Winner</th><th>Party</th><th class="n">Share</th><th class="hide-sm">Runner-up</th><th class="n hide-sm">Margin</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td><a href="#/e/' + enc(r.e.id) + "/c/" + enc(r.c.state) + "/" + r.c.no + "/" + enc(r.c.name) + '">' + r.e.year + "</a></td>" +
        "<td>" + esc(r.w ? r.w[0] : "–") + '</td><td><span class="chip">' + (r.w ? dot(r.w[1]) : "") + esc(r.w ? r.w[1] : "") + "</span></td>" +
        '<td class="n">' + (r.w ? pct(r.w[3]) : "–") + '</td><td class="hide-sm">' + esc(r.ru ? r.ru[0] + " (" + r.ru[1] + ")" : "–") + '</td><td class="n hide-sm">' + fmt(r.margin) + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<p class="muted">No other election has a seat with this name.</p>';
}

// ---------- compare ----------
// A "view" is one election, or one state's part of a Lok Sabha election ("ls-2024@Kerala").
async function loadView(key) {
  const [id, st] = key.split("@");
  const el = await loadElection(id);
  if (el.type === "local") {
    return { key, el, title: el.title, kind: "local", seats: el.summary.seats, parties: el.summary.parties, fronts: el.summary.fronts,
      stats: [["Seats or wards", fmt(el.summary.seats)], ["Local bodies", fmt(el.summary.bodies)], ["Turnout", "–"], ["Valid votes", "–"]] };
  }
  const s = st ? el.by_state[st] : el.summary;
  if (!s) throw new Error(el.title + " has no results for " + st);
  const cons = st ? el.constituencies.filter((c) => c.state === st) : el.constituencies;
  return { key, el, title: el.type === "lok_sabha" && st ? el.title + ": " + st : el.title, kind: el.type, seats: s.seats, parties: s.parties, cons,
    stats: [["Seats or wards", fmt(s.seats)], ["Turnout", s.turnout ? s.turnout.toFixed(2) + "%" : "–"], ["Valid votes", fmt(s.valid_votes)], ["Candidates", fmt(realCount(cons))]] };
}

function compareOptions(idx, state) {
  if (!state) return [];
  const names = [state].concat(FORMER[state] || []);
  const out = [];
  for (const e of idx.elections.filter((x) => x.type === "assembly" && names.includes(x.state)).sort((a, b) => b.year - a.year))
    out.push({ key: e.id, label: e.title, group: "Assembly" });
  for (const e of idx.elections.filter((x) => x.type === "lok_sabha").sort((a, b) => b.year - a.year))
    out.push({ key: e.id + "@" + state, label: "Lok Sabha " + e.year + ", " + state + "'s seats", group: "Lok Sabha" });
  for (const e of idx.elections.filter((x) => x.type === "local" && x.state === state).sort((a, b) => b.year - a.year))
    out.push({ key: e.id, label: e.title, group: "Local body" });
  return out;
}
const GROUPS = ["Assembly", "Lok Sabha", "Local body"];
const defaultPicks = (o) => GROUPS.map((g) => (o.find((x) => x.group === g) || {}).key).filter(Boolean).slice(0, 3);

async function viewCompare(params) {
  setNav("compare");
  const [idx, gov] = await Promise.all([loadIndex(), loadGov()]);
  const states = Object.keys(gov.states).sort();
  let st = params.get("s") || "";
  let picks = (params.get("e") || "").split(",").filter(Boolean).slice(0, 4);
  // Alliances added in the parties table: [{ name, parties: [] }].
  let cg = (params.get("g") || "").split(";").map((g, i) => ({ name: decodeURIComponent((params.get("n") || "").split(";")[i] || ""), parties: g.split(",").filter(Boolean) })).filter((g) => g.parties.length);
  if (!st && picks.length) {
    const first = idx.elections.find((e) => e.id === picks[0].split("@")[0]);
    st = picks[0].split("@")[1] || (first && first.state) || "";
  }
  if (st && picks.length < 2) {
    for (const k of defaultPicks(compareOptions(idx, st))) if (picks.length < 3 && !picks.includes(k)) picks.push(k);
  }
  $app.innerHTML =
    "<h1>Compare elections</h1>" +
    '<p class="muted">Pick a state, then two to four of its elections: assembly, its seats in a Lok Sabha election, or local body polls. The third and fourth are optional.</p>' +
    '<div class="controls"><select id="cs"><option value="">Pick a state…</option>' + states.map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select>" +
    [0, 1, 2, 3].map((i) => '<select class="pick" data-i="' + i + '"></select>').join("") + "</div>" +
    '<div id="cmp"></div>';
  const save = () => history.replaceState(null, "", "#/compare?s=" + enc(st) + (picks.filter(Boolean).length ? "&e=" + picks.filter(Boolean).map(enc).join(",") : "") +
    (cg.length ? "&g=" + cg.map((g) => g.parties.map(enc).join(",")).join(";") + "&n=" + cg.map((g) => enc(enc(g.name))).join(";") : ""));
  function fillPicks() {
    const o = compareOptions(idx, st);
    document.querySelectorAll(".pick").forEach((sel) => {
      const i = +sel.dataset.i;
      sel.style.display = st ? "" : "none";
      sel.innerHTML = '<option value="">' + (i < 2 ? "Pick election " + (i + 1) + "…" : i === 2 ? "Optional third…" : "Optional fourth…") + "</option>" +
        GROUPS.filter((g) => o.some((x) => x.group === g)).map((g) => '<optgroup label="' + g + '">' + o.filter((x) => x.group === g).map((x) =>
          '<option value="' + esc(x.key) + '"' + (picks[i] === x.key ? " selected" : "") + ">" + esc(x.label) + "</option>").join("") + "</optgroup>").join("");
    });
  }
  document.getElementById("cs").addEventListener("input", (e) => {
    st = e.target.value; picks = defaultPicks(compareOptions(idx, st)); cg = [];
    save(); fillPicks(); draw();
  });
  document.querySelectorAll(".pick").forEach((sel) => sel.addEventListener("input", () => {
    picks = [...document.querySelectorAll(".pick")].map((s) => s.value);
    save(); draw();
  }));
  fillPicks();
  save();

  // "Add alliance" under the parties table: an alliance's row adds up its parties' seats and votes.
  function drawGroupsUI(pickable) {
    const used = new Set(cg.flatMap((g) => g.parties));
    const avail = [...pickable.entries()].filter(([p]) => !used.has(p)).sort((a, b) => b[1] - a[1]).map(([p]) => p);
    const el = document.getElementById("cgroups");
    el.innerHTML = cg.map((g, i) =>
      '<div class="group" style="border-color:' + GROUP_COLORS[i % GROUP_COLORS.length] + '">' +
      '<input class="cgname" data-i="' + i + '" value="' + esc(g.name) + '" placeholder="Alliance name" maxlength="30">' +
      '<div class="chips">' + g.parties.map((p) => '<span class="chip">' + dot(p) + esc(p) + ' <button class="x cgx" data-i="' + i + '" data-p="' + esc(p) + '" aria-label="Remove ' + esc(p) + '">×</button></span>').join("") + "</div>" +
      '<select class="cgadd" data-i="' + i + '"><option value="">Add a party…</option>' + avail.map((p) => "<option>" + esc(p) + "</option>").join("") + "</select>" +
      ' <button class="cgrm" data-i="' + i + '">Remove alliance</button></div>').join("") +
      (cg.length < 3 ? '<button id="cgnew">Add alliance</button> <span class="small muted">Group parties under one name; the table adds their votes in every seat and shows the seats the alliance would win in each election.</span>' : "");
    const redraw = () => { save(); draw(); };
    el.querySelectorAll(".cgadd").forEach((s) => s.addEventListener("input", () => { if (s.value) { cg[+s.dataset.i].parties.push(s.value); redraw(); } }));
    el.querySelectorAll(".cgx").forEach((b) => (b.onclick = () => { const g = cg[+b.dataset.i]; g.parties.splice(g.parties.indexOf(b.dataset.p), 1); redraw(); }));
    el.querySelectorAll(".cgrm").forEach((b) => (b.onclick = () => { cg.splice(+b.dataset.i, 1); redraw(); }));
    el.querySelectorAll(".cgname").forEach((inp) => inp.addEventListener("change", () => { cg[+inp.dataset.i].name = inp.value.trim(); redraw(); }));
    const nb = document.getElementById("cgnew");
    if (nb) nb.onclick = () => { cg.push({ name: "", parties: [] }); drawGroupsUI(pickable); };
  }

  async function draw() {
    const box = document.getElementById("cmp");
    const chosen = [...new Set(picks.filter(Boolean))];
    if (chosen.length < 2) { box.innerHTML = '<p class="muted">' + (st ? "Pick at least two elections." : "Pick a state to start.") + "</p>"; return; }
    box.innerHTML = '<p class="muted">Loading…</p>';
    const views = await Promise.all(chosen.map(loadView));
    const head = (first) => "<tr><th>" + first + "</th>" + views.map((v) => '<th><a href="#/e/' + enc(v.el.id) + (v.key.includes("@") ? "?s=" + enc(v.key.split("@")[1]) : "") + '">' + esc(v.title) + "</a></th>").join("") + "</tr>";
    const statNames = [...new Set(views.flatMap((v) => v.stats.map((s) => s[0])))];
    let html = '<div class="tablewrap"><table class="cmp"><thead>' + head("") + "</thead><tbody>" +
      statNames.map((n) => "<tr><td>" + esc(n) + "</td>" + views.map((v) => '<td class="n">' + ((v.stats.find((s) => s[0] === n) || [])[1] || "–") + "</td>").join("") + "</tr>").join("") +
      "<tr><td>Seat split</td>" + views.map((v) => "<td>" + seatBar(v.kind === "local" ? v.fronts : v.parties, v.seats) + "</td>").join("") + "</tr>" +
      "</tbody></table></div>";
    // Party rows: every party that won a seat, or 3% of the vote, in any chosen election.
    const keep = new Set();
    const pickable = new Map(); // party -> best vote share, for the add-an-alliance list
    for (const v of views) for (const p of v.parties) {
      const won = p.won + (p.leading || 0);
      if (won || (p.vote_share || 0) >= 3) keep.add(p.party);
      if (p.party !== "IND" && (won || (p.vote_share || 0) >= 0.5)) pickable.set(p.party, Math.max(pickable.get(p.party) || 0, won ? 100 + won : p.vote_share || 0));
    }
    const groups = cg.map((g) => ({ ...g, parties: g.parties.filter((p) => pickable.has(p)) })).filter((g) => g.parties.length);
    const inGroup = new Set(groups.flatMap((g) => g.parties));
    // With alliances, add their parties' votes in every seat, as the Alliance tab does, and count
    // who would win each seat then. Local body results have no votes, so there seats are only added up.
    const groupOf = (p) => { const i = groups.findIndex((g) => g.parties.includes(p)); return i < 0 ? null : i; };
    for (const v of views) {
      v.proj = null;
      if (!groups.length || !v.cons) continue;
      v.proj = new Map();
      for (const c of v.cons) {
        const { after } = projectSeat(c, groupOf);
        if (!after) continue;
        const k = after.g != null ? "g" + after.g : after.label;
        v.proj.set(k, (v.proj.get(k) || 0) + 1);
      }
    }
    // One cell's figures: a party, or an alliance (gi = its number) with its seats worked out seat by seat.
    const figs = (v, members, gi) => {
      const ps = members.map((m) => v.parties.find((x) => x.party === m)).filter(Boolean);
      if (!ps.length) return null;
      const actual = ps.reduce((n, p) => n + p.won + (p.leading || 0), 0);
      const vs = ps.some((p) => p.vote_share != null) ? ps.reduce((n, p) => n + (p.vote_share || 0), 0) : null;
      const allied = v.proj ? v.proj.get(gi != null ? "g" + gi : members[0]) || 0 : actual;
      return { won: gi != null ? allied : actual, actual, allied, vs };
    };
    const rows = [...keep].filter((p) => !inGroup.has(p)).map((p) => ({ label: p, members: [p], col: color(p) }))
      .concat(groups.map((g, i) => ({ label: g.name || "Alliance " + (i + 1), members: g.parties, col: GROUP_COLORS[i % GROUP_COLORS.length], group: true, gi: i })));
    // Order by seats in the first election from the left, then its vote share; rows absent there go last.
    const rank = (r) => views.map((v) => { const f = figs(v, r.members, r.gi); return f ? [f.won / v.seats, (f.vs || 0) / 100] : [-1, -1]; });
    for (const r of rows) r.rank = rank(r);
    rows.sort((x, y) => {
      for (let i = 0; i < views.length; i++) {
        const d = y.rank[i][0] - x.rank[i][0] || y.rank[i][1] - x.rank[i][1];
        if (d) return d;
      }
      return x.label.localeCompare(y.label);
    });
    const cell = (v, members, sub, gi) => {
      const f = figs(v, members, gi);
      if (!f) return '<td class="n muted">–</td>';
      // An alliance row shows its seats with votes added, and its parties' real seats beside them;
      // a party outside it shows its real seats, and what it would keep against the alliance.
      const note = gi != null
        ? '<div class="small muted">' + (v.proj ? "as voted " + f.actual : "seats added; no votes in source") + "</div>"
        : !sub && v.proj && f.allied !== f.actual ? '<div class="small muted">' + f.allied + " against the alliance</div>" : "";
      return '<td class="n">' + (sub ? f.won : "<b>" + f.won + "</b>") + ' <span class="small muted">(' + (100 * f.won / v.seats).toFixed(1) + "%)</span>" +
        (f.vs != null ? "<br>" + pct(f.vs) + ' <span class="small muted">votes</span>' : "") + note + "</td>";
    };
    html += "<h2>Parties side by side</h2>" +
      '<p class="small muted">Seats won, with their share of all seats, and vote share. Rows follow the seats in the first election from the left. Local body results have no vote share in the source.' +
      (groups.length ? " An alliance's seats add its parties' votes in every seat and count the seats where that total beats every other candidate; its parties' rows keep the seats they really won. Local body results have no votes, so there an alliance's seats are its parties' seats added up." : "") + "</p>" +
      '<div class="tablewrap"><table class="cmp"><thead>' + head("Party") + "</thead><tbody>" +
      rows.map((r) => (r.group
        ? '<tr class="alli"><td>' + swatch(r.col) + "<b>" + esc(r.label) + '</b><div class="small muted">alliance, votes added seat by seat</div></td>' + views.map((v) => cell(v, r.members, false, r.gi)).join("") + "</tr>" +
          r.members.map((m) => '<tr class="sub"><td>' + dot(m) + esc(m) + "</td>" + views.map((v) => cell(v, [m], true)).join("") + "</tr>").join("")
        : "<tr><td>" + (sym(r.label) || swatch(r.col)) + '<a href="#/p/' + enc(r.label) + '"><b>' + esc(r.label) + "</b></a></td>" + views.map((v) => cell(v, r.members)).join("") + "</tr>")).join("") +
      "</tbody></table></div>" +
      '<div class="addally" id="cgroups"></div>';
    const fronted = views.filter((v) => v.kind === "local");
    if (fronted.length) {
      html += '<h2>Fronts in local body polls</h2><div class="tablewrap"><table class="cmp"><thead><tr><th>Front</th>' + fronted.map((v) => "<th>" + esc(v.title) + "</th>").join("") + "</tr></thead><tbody>" +
        fronted[0].fronts.map((f) => "<tr><td>" + swatch(color(f.party)) + esc(f.party) + "</td>" + fronted.map((v) => {
          const x = v.fronts.find((y) => y.party === f.party) || { won: 0 };
          return '<td class="n">' + fmt(x.won) + ' <span class="small muted">(' + (100 * x.won / v.seats).toFixed(1) + "%)</span></td>";
        }).join("") + "</tr>").join("") + "</tbody></table></div>";
    }
    // Seat by seat, for elections of the same kind (assembly with assembly, Lok Sabha with Lok Sabha).
    const seatLists = [];
    for (const type of ["assembly", "lok_sabha"]) {
      const same = views.filter((v) => v.kind === type);
      if (same.length < 2) continue;
      const seats = new Map();
      same.forEach((v, i) => v.cons.forEach((c) => {
        const k = norm(c.name);
        if (!seats.has(k)) seats.set(k, { name: c.name, no: c.no, w: [] });
        seats.get(k).w[i] = winnerOf(c).w;
      }));
      const rows = [...seats.values()].filter((r) => same.every((_, i) => r.w[i]));
      const changed = rows.filter((r) => new Set(r.w.map((w) => w[1])).size > 1);
      seatLists.push({ type, same, rows, changed });
      html += "<h2>Seat by seat: " + (type === "assembly" ? "assembly" : "Lok Sabha") + "</h2>" +
        '<p class="small muted">' + rows.length + " seats appear in all of these elections under the same name, and " + changed.length + " of them changed party. " +
        "Boundaries were redrawn in 1976 and 2008, so a matching name may not mean the same area.</p>" +
        '<label class="small"><input type="checkbox" id="onlych-' + type + '" checked> Only seats that changed party</label>' +
        '<div class="tablewrap" id="sbs-' + type + '"></div>';
    }
    box.innerHTML = html;
    drawGroupsUI(pickable);
    for (const { type, same, rows, changed } of seatLists) {
      const cb = document.getElementById("onlych-" + type);
      const paint = () => {
        const list = (cb.checked ? changed : rows).slice().sort((a, b) => a.no - b.no);
        document.getElementById("sbs-" + type).innerHTML = list.length ? "<table><thead><tr><th>Seat</th>" + same.map((v) => "<th>" + esc(v.el.year) + "</th>").join("") + "</tr></thead><tbody>" +
          list.map((r) => "<tr><td>" + esc(r.name) + "</td>" + r.w.map((w) => '<td><span class="chip">' + dot(w[1]) + esc(w[1]) + '</span> <span class="small hide-sm">' + esc(w[0]) + "</span></td>").join("") + "</tr>").join("") +
          "</tbody></table>" : '<p class="muted">No seat changed party.</p>';
      };
      cb.onchange = paint;
      paint();
    }
  }
  draw();
}

// ---------- alliance addition ----------
// Adds the votes of the chosen parties in every seat, as if they had fielded one
// candidate, and finds the new winner. Every other candidate's votes stay the same.
function projectSeat(con, groupOf) {
  const real = con.candidates.filter((c) => c[1] !== "NOTA");
  const actual = real.find((c) => c[4]) || real.slice().sort((a, b) => (b[2] ?? -1) - (a[2] ?? -1))[0];
  const before = actual ? { label: actual[1], g: groupOf(actual[1]), name: actual[0], v: actual[2] } : null;
  // Uncontested seats and seats without vote counts keep their real winner.
  if (!actual || real.every((c) => c[2] == null)) return { before, after: before, flipped: false };
  const tally = new Map();
  real.forEach((c, i) => {
    const g = groupOf(c[1]);
    const key = g != null ? "g" + g : "c" + i;
    const t = tally.get(key) || { label: g != null ? null : c[1], g, v: 0, c: [] };
    t.v += c[2] || 0;
    t.c.push(c);
    tally.set(key, t);
  });
  const sorted = [...tally.values()].sort((a, b) => b.v - a.v);
  const top = sorted[0];
  const after = { label: top.label, g: top.g, v: top.v, c: top.c, margin: sorted[1] ? top.v - sorted[1].v : null };
  const same = before.g != null ? after.g === before.g : after.g == null && after.label === before.label;
  return { before, after, flipped: !same };
}

async function viewAlliance(params) {
  setNav("alliance");
  const idx = await loadIndex();
  const pickable = idx.elections.filter((e) => e.type !== "local");
  let id = params.get("e") && pickable.some((e) => e.id === params.get("e")) ? params.get("e")
    : pickable.filter((e) => e.type === "lok_sabha").sort((a, b) => b.year - a.year)[0].id;
  let st = params.get("s") || "";
  let groups = (params.get("g") || "").split(";").map((g) => g.split(",").filter(Boolean));
  let names = (params.get("n") || "").split(";");
  if (!groups.some((g) => g.length)) groups = [[]];
  $app.innerHTML =
    "<h1>Alliance addition</h1>" +
    '<div class="note"><b>A simple vote-addition projection, not a prediction.</b> It adds the votes the chosen parties really got in each seat, as if one joint candidate had received all of them, and keeps every other candidate\'s votes unchanged. ' +
    "Real alliances don't transfer votes perfectly: some voters switch to someone else or stay home, and partners split the seats between them.</div>" +
    '<div class="controls"><select id="ae">' +
    ["lok_sabha", "assembly"].map((t) => '<optgroup label="' + TYPE[t] + '">' + pickable.filter((e) => e.type === t)
      .sort((a, b) => b.year - a.year || (a.state || "").localeCompare(b.state || "")).map((e) =>
      '<option value="' + esc(e.id) + '"' + (e.id === id ? " selected" : "") + ">" + esc(e.title) + "</option>").join("") + "</optgroup>").join("") +
    '</select><select id="ast"></select></div>' +
    '<div id="actual"></div>' +
    '<h2>Form an alliance</h2><p class="small muted">Name an alliance and add its parties. You can form up to three.</p>' +
    '<div id="groups"></div><div id="ares"></div>';
  let el = await loadElection(id);
  const save = () => history.replaceState(null, "", "#/alliance?e=" + enc(id) + (st ? "&s=" + enc(st) : "") +
    (groups.some((g) => g.length) ? "&g=" + groups.map((g) => g.map(enc).join(",")).join(";") + "&n=" + groups.map((_, i) => enc(names[i] || "")).join(";") : ""));

  function fillScope() {
    const sel = document.getElementById("ast");
    if (el.type !== "lok_sabha") { sel.style.display = "none"; st = ""; return; }
    sel.style.display = "";
    if (st && !el.by_state[st]) st = "";
    sel.innerHTML = '<option value="">All of India</option>' + Object.keys(el.by_state).sort().map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("");
  }
  const scopeSummary = () => (st ? el.by_state[st] : el.summary);
  const scopeCons = () => (st ? el.constituencies.filter((c) => c.state === st) : el.constituencies);

  // The result as it really happened, before any alliance.
  function drawActual() {
    symYear = el.year;
    const s = scopeSummary();
    const won = s.parties.filter((p) => p.won || p.leading);
    const rest = s.parties.filter((p) => !(p.won || p.leading));
    const restShare = rest.reduce((n, p) => n + (p.vote_share || 0), 0);
    const where = st ? " in " + esc(st) : el.type === "lok_sabha" ? ", all of India" : "";
    document.getElementById("actual").innerHTML =
      "<h2>Result as voted" + where + "</h2>" +
      '<p class="small muted">' + esc(el.title) + ": " + fmt(s.seats) + " seats" + (st ? "" : ", majority mark " + (Math.floor(s.seats / 2) + 1)) + '. <a href="#/e/' + enc(id) + (st ? "?s=" + enc(st) : "") + '">Full result</a></p>' +
      seatBar(s.parties, s.seats) +
      '<div class="tablewrap"><table><thead><tr><th>Party</th><th class="n">Seats won</th><th class="n">Share of seats</th><th class="n">Vote share</th></tr></thead><tbody>' +
      won.map((p) => { const n = p.won + (p.leading || 0); return "<tr><td>" + swatch(color(p.party)) + "<b>" + esc(p.party) + '</b> <span class="small muted hide-sm">' + esc((el.parties || {})[p.party] && el.parties[p.party] !== p.party ? el.parties[p.party] : "") + '</span></td><td class="n">' + n +
        '</td><td class="n">' + pct(100 * n / s.seats) + '</td><td class="n">' + pct(p.vote_share) + "</td></tr>"; }).join("") +
      (rest.length ? '<tr class="sub"><td>' + rest.length + ' parties and candidates that won no seat</td><td class="n">0</td><td></td><td class="n">' + pct(restShare) + "</td></tr>" : "") +
      "</tbody></table></div>";
  }

  function drawGroups() {
    const s = scopeSummary();
    const used = new Set(groups.flat());
    const avail = s.parties.filter((p) => p.party !== "IND" && !used.has(p.party)).sort((a, b) => (b.votes || 0) - (a.votes || 0));
    document.getElementById("groups").innerHTML = groups.map((g, i) =>
      '<div class="group" style="border-color:' + GROUP_COLORS[i] + '">' +
      '<input class="gname" data-i="' + i + '" value="' + esc(names[i] || "") + '" placeholder="Alliance ' + (i + 1) + ' (type a name)" maxlength="30">' +
      '<div class="chips">' + g.map((p) => {
        const x = s.parties.find((y) => y.party === p);
        return '<span class="chip">' + dot(p) + esc(p) + " " + (x ? pct(x.vote_share) : "not in this area") + ' <button class="x" data-i="' + i + '" data-p="' + esc(p) + '" aria-label="Remove ' + esc(p) + '">×</button></span>';
      }).join("") + "</div>" +
      '<select class="add" data-i="' + i + '"><option value="">Add a party…</option>' + avail.map((p) =>
        '<option value="' + esc(p.party) + '">' + esc(p.party) + " · " + pct(p.vote_share) + " · " + p.won + " won</option>").join("") + "</select>" +
      (groups.length > 1 ? ' <button class="rm" data-i="' + i + '">Remove</button>' : "") + "</div>").join("") +
      (groups.length < 3 ? '<p><button id="addg">Add another alliance</button></p>' : "");
    document.querySelectorAll(".add").forEach((sel) => sel.addEventListener("input", () => {
      if (sel.value) { groups[+sel.dataset.i].push(sel.value); changed(); }
    }));
    document.querySelectorAll(".x").forEach((b) => (b.onclick = () => {
      const g = groups[+b.dataset.i]; g.splice(g.indexOf(b.dataset.p), 1); changed();
    }));
    document.querySelectorAll(".rm").forEach((b) => (b.onclick = () => { groups.splice(+b.dataset.i, 1); names.splice(+b.dataset.i, 1); changed(); }));
    document.querySelectorAll(".gname").forEach((inp) => inp.addEventListener("change", () => { names[+inp.dataset.i] = inp.value.trim(); save(); drawResult(); }));
    const ag = document.getElementById("addg");
    if (ag) ag.onclick = () => { groups.push([]); changed(); };
  }
  function changed() { save(); drawGroups(); drawResult(); }

  function drawResult() {
    const box = document.getElementById("ares");
    const active = groups.map((g, i) => ({ i, parties: g })).filter((g) => g.parties.length >= 2);
    if (!active.length) { box.innerHTML = '<p class="muted">Add at least two parties to an alliance to see the result.</p>'; return; }
    const gname = (i) => names[i] || "Alliance " + (i + 1);
    const groupOf = (p) => { for (const g of active) if (g.parties.includes(p)) return g.i; return null; };
    const label = (x) => (x.g != null ? gname(x.g) : x.label);
    const colorOf = (x) => (x.g != null ? GROUP_COLORS[x.g] : color(x.label));
    const cons = scopeCons();
    const results = cons.map((c) => ({ c, ...projectSeat(c, groupOf) }));
    const s = scopeSummary();
    const groupShare = (g) => g.parties.reduce((n, p) => n + ((s.parties.find((x) => x.party === p) || {}).vote_share || 0), 0);
    const shareOf = (p) => (s.parties.find((x) => x.party === p) || {}).vote_share;
    function table(list) {
      const m = new Map();
      for (const r of list) for (const side of ["before", "after"]) {
        if (!r[side]) continue;
        const k = label(r[side]);
        const t = m.get(k) || { k, g: r[side].g, b: 0, a: 0, col: colorOf(r[side]) };
        t[side === "before" ? "b" : "a"]++;
        m.set(k, t);
      }
      for (const g of active) if (!m.has(gname(g.i))) m.set(gname(g.i), { k: gname(g.i), g: g.i, b: 0, a: 0, col: GROUP_COLORS[g.i] });
      const rows = [...m.values()].sort((x, y) => y.a - x.a || y.b - x.b);
      const won = (p) => list.filter((r) => r.before && r.before.label === p).length;
      return '<div class="tablewrap"><table><thead><tr><th>Party or alliance</th><th class="n">Vote share</th><th class="n">Seats as voted</th><th class="n">With the alliance</th><th class="n">Change</th></tr></thead><tbody>' +
        rows.map((r) => {
          const g = r.g != null ? active.find((x) => x.i === r.g) : null;
          let html = "<tr" + (g ? ' class="alli"' : "") + "><td>" + swatch(r.col) + "<b>" + esc(r.k) + "</b>" + (g ? ' <span class="small muted">alliance</span>' : "") + "</td>" +
            '<td class="n">' + pct(g ? groupShare(g) : shareOf(r.k)) + '</td><td class="n">' + r.b + '</td><td class="n"><b>' + r.a +
            '</b></td><td class="n">' + (r.a > r.b ? "+" : "") + (r.a - r.b || "") + "</td></tr>";
          if (g) html += g.parties.map((p) => '<tr class="sub"><td>' + dot(p) + esc(p) + '</td><td class="n">' + pct(shareOf(p)) + '</td><td class="n">' + won(p) +
            '</td><td class="n">–</td><td></td></tr>').join("");
          return html;
        }).join("") +
        '<tr><td class="muted">Total</td><td></td><td class="n muted">' + list.length + '</td><td class="n muted">' + list.length + "</td><td></td></tr></tbody></table></div>";
    }
    const flipped = results.filter((r) => r.flipped);
    const majority = Math.floor(cons.length / 2) + 1;
    let html = "<h2>With the alliance" + (st ? " in " + esc(st) : el.type === "lok_sabha" ? ", all of India" : "") + "</h2>" +
      '<p class="small">' + active.map((g) => "<b>" + esc(gname(g.i)) + "</b> (" + g.parties.map(esc).join(" + ") + ") had " + groupShare(g).toFixed(2) + "% of the vote together").join("; ") +
      ". " + flipped.length + " of " + cons.length + " seats change hands. " + (st ? "" : "Majority mark: " + majority + ".") + "</p>" +
      '<p class="small muted">"Seats as voted" is what each party really won; an alliance\'s figure adds up its parties, listed under it. "With the alliance" is the projection, so the change shows only what adding votes does.</p>' +
      table(results);
    if (el.type === "lok_sabha" && !st) {
      const byState = new Map();
      for (const r of results) { const a = byState.get(r.c.state) || []; a.push(r); byState.set(r.c.state, a); }
      const keepQs = "&g=" + groups.map((g) => g.map(enc).join(",")).join(";") + "&n=" + groups.map((_, i) => enc(names[i] || "")).join(";");
      html += "<h2>State by state</h2>" +
        '<div class="tablewrap"><table><thead><tr><th>State</th><th class="n">Seats</th>' + active.map((g) => '<th class="n">' + esc(gname(g.i)) + '<br><span class="small">as voted → with alliance</span></th>').join("") +
        '<th class="n">Seats that change</th></tr></thead><tbody>' +
        [...byState.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([state, list]) => {
          const cells = active.map((g) => {
            const b = list.filter((r) => r.before && r.before.g === g.i).length, a = list.filter((r) => r.after && r.after.g === g.i).length;
            return '<td class="n">' + b + " → " + (a !== b ? "<b>" + a + "</b>" : a) + "</td>";
          }).join("");
          const f = list.filter((r) => r.flipped).length;
          return '<tr><td><a href="#/alliance?e=' + enc(id) + "&s=" + enc(state) + keepQs + '">' + esc(state) + '</a></td><td class="n">' + list.length + "</td>" + cells + '<td class="n">' + (f || "") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    } else if (el.type === "lok_sabha") {
      html += '<p class="small"><a href="#/alliance?e=' + enc(id) + "&g=" + groups.map((g) => g.map(enc).join(",")).join(";") + "&n=" + groups.map((_, i) => enc(names[i] || "")).join(";") + '">See this alliance across all of India</a></p>';
    }
    html += "<h2>Seats that change hands (" + flipped.length + ")</h2>" +
      (flipped.length ? '<div class="tablewrap"><table><thead><tr><th>Seat</th><th>Won as voted</th><th>With the alliance</th><th class="n">New margin</th></tr></thead><tbody>' +
        flipped.sort((a, b) => a.c.state.localeCompare(b.c.state) || a.c.no - b.c.no).map((r) =>
          '<tr><td><a href="#/e/' + enc(id) + "/c/" + enc(r.c.state) + "/" + r.c.no + "/" + enc(r.c.name) + '">' + esc(r.c.name) + "</a>" +
          (el.type === "lok_sabha" && !st ? '<div class="small muted">' + esc(r.c.state) + "</div>" : "") + "</td>" +
          '<td><span class="chip">' + dot(r.before.label) + esc(r.before.label) + "</span>" +
          '<div class="small">' + esc(r.before.name) + (r.before.v != null ? ', <span class="muted">' + fmt(r.before.v) + " votes</span>" : "") + "</div></td>" +
          '<td><span class="chip"><i style="background:' + colorOf(r.after) + '"></i>' + esc(label(r.after)) + "</span>" +
          '<div class="small">' + (r.after.c || []).map((k) => dot(k[1]) + esc(k[0]) + ' <span class="muted">' + fmt(k[2]) + "</span>").join("<br>") +
          ((r.after.c || []).length > 1 ? '<br><span class="muted">together ' + fmt(r.after.v) + " votes</span>" : "") + "</div></td>" +
          '<td class="n">' + fmt(r.after.margin) + "</td></tr>").join("") +
        "</tbody></table></div>" : '<p class="muted">No seat changes hands.</p>');
    box.innerHTML = html;
  }

  document.getElementById("ae").addEventListener("input", async (e) => {
    id = e.target.value; el = await loadElection(id); groups = [[]]; names = [];
    fillScope(); save(); drawActual(); drawGroups(); drawResult();
  });
  document.getElementById("ast").addEventListener("input", (e) => {
    st = e.target.value; save(); drawActual(); drawGroups(); drawResult();
  });
  fillScope();
  groups = groups.map((g) => g.filter((p) => el.summary.parties.some((x) => x.party === p)));
  if (!groups.some((g) => g.length)) groups = [[]];
  drawActual();
  drawGroups();
  drawResult();
}

// ---------- upcoming ----------
async function viewUpcoming() {
  setNav("upcoming");
  const up = await getJSON("data/upcoming.json");
  const rows = up.elections.slice().sort((a, b) => a.sort.localeCompare(b.sort));
  $app.innerHTML = "<h1>Upcoming and pending polls</h1><p class=\"small muted\">" + esc(up.note) + "</p>" +
    '<div class="tablewrap"><table><thead><tr><th>When</th><th>Election</th><th class="hide-sm">Type</th><th>Notes</th></tr></thead><tbody>' +
    rows.map((r) => "<tr><td>" + esc(String(r.date).split("|")[0]) + "</td><td><b>" + esc(r.title) + '</b><div class="small muted">' + esc(r.state) + " · " + esc(r.status) + '</div></td><td class="hide-sm">' + esc(r.type) + '</td><td class="small">' + esc(r.note) + "</td></tr>").join("") +
    "</tbody></table></div>";
}

async function viewAbout() {
  setNav("about");
  const [idx, gov, map] = await Promise.all([loadIndex(), loadGov(), loadMap()]);
  $app.innerHTML = "<h1>About the data</h1>" +
    "<p>Past results (Lok Sabha 1951 to 2024 and state assemblies 1951 to 2026) come from the Election Commission of India's statistical reports, " +
    'restructured in the open dataset <a href="https://github.com/sameerumralkar/india-lok-sabha-results">sameerumralkar/india-lok-sabha-results</a> (MIT licence). ' +
    "New results are read from ECI's counting-day pages at results.eci.gov.in by a scheduled scraper.</p>" +
    "<p><b>Local body elections</b> are covered for Kerala only, for 2015, 2020 and 2025: every grama, block and district panchayat, municipality and corporation. " +
    'They come from the Kerala State Election Commission\'s results portal, as collected in <a href="https://github.com/Farzzn/ElectionDataScapping">Farzzn/ElectionDataScapping</a> ' +
    'and archived with checksums in <a href="https://github.com/in-rolls/local_elections_kerala">in-rolls/local_elections_kerala</a> (MIT licence). They list each ward\'s winner, so they show seats but not vote share. ' +
    "Other states' local polls are run by each State Election Commission on its own site and in its own format, and are not added yet.</p>" +
    '<p><b>The maps.</b> "Who governs now" colours each state by the party of its Chief Minister, from <a href="' + esc(gov.source.url) + '">' + esc(gov.source.name) + "</a>, with the NDA and INDIA groupings on the same list. " +
    "Who governed in past years isn't in the data yet, so the year slider works on the seat maps. They show the Lok Sabha elected in or before the chosen year, and each state's latest assembly election up to five years before it. " +
    "Each MP's and MLA's seat is drawn and coloured by the party, or alliance, that won it, where open seat borders for that election exist. Those are the borders drawn in 2008, used from the 2008 and 2009 elections on (Lok Sabha 2009 to 2024, apart from Assam and Jammu & Kashmir, which were redrawn in 2023 and 2022), " +
    "plus the older borders still in use in Assam (1978 to 2021), Jammu & Kashmir (1996 to 2014), Arunachal Pradesh, Manipur, Nagaland and Jharkhand. Borders from before 2008 elsewhere aren't available as open data, so for those years each state is coloured whole by the party that won most of its seats. " +
    "Seat borders are matched to results by name and number; a few, shown in grey, couldn't be matched, and the boundary file lacks about 20 of Gujarat's seats. " +
    "State borders are today's; where a state was part of another, such as Telangana of Andhra Pradesh before 2014, its area shows that state's result. " +
    "Alliance colours from 1998 use a list of the main national alliances at each general election (NDA, UPA, INDIA) written for this site. It is approximate: tie-ups differed by state, and parties switched between elections. " +
    'State and seat boundaries are from <a href="' + esc(map.source.url) + '">' + esc(map.source.name) + "</a>, simplified for the web.</p>" +
    "<p><b>Party symbols</b> are simple icons drawn for this site to stand for each party's election symbol, shown from the year the party started using it. They are not the Election Commission's artwork. Parties without one show a coloured dot.</p>" +
    "<p><b>Search</b> works from a list of every Lok Sabha and assembly seat with its winner and runner-up in each election, so it finds candidates who won or came second. Short party names were sometimes reused by different parties over the years; a party page uses the full name under which the short name won the most seats.</p>" +
    "<p><b>Vote share</b> is each party's votes over valid votes as ECI defines them, which leaves out NOTA. Newspapers often include NOTA in the base, so their figures run slightly lower.</p>" +
    "<p><b>Alliance addition</b> adds up the votes parties really got in each seat. It shows what simple arithmetic gives, not what a real alliance would have won. An alliance added in Compare works the same way in each election it compares; in local body polls, which have no votes in the source, it adds up the seats its parties won.</p>" +
    "<p><b>Counting-day figures</b> are what Returning Officers enter while counting. ECI's final figures come later in Form-20 and its statistical report.</p>" +
    "<p><b>Not covered yet:</b> local body elections outside Kerala, and seven assembly elections whose ECI reports are scanned images: Arunachal Pradesh 2014, Bihar 2005, Gujarat 2007 and 2012, Haryana 2005, Himachal Pradesh 2007 and Jharkhand 2005.</p>" +
    '<p class="small muted">Data last rebuilt ' + esc(idx.generated.replace("T", " ").replace("Z", " UTC")) + ".</p>";
}

// ---------- light and dark theme ----------
function setupTheme() {
  const btn = document.getElementById("theme");
  if (!btn) return;
  const dark = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t === "dark" : window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  const label = () => {
    btn.textContent = dark() ? "☀ Light" : "☾ Dark";
    btn.title = dark() ? "Switch to the light theme" : "Switch to the dark theme";
  };
  btn.onclick = () => {
    const t = dark() ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch (e) { /* private mode: the choice lasts for this visit */ }
    label();
  };
  label();
}
setupTheme();
// The search box in the header.
(function () {
  const input = document.getElementById("gq"), box = document.getElementById("gsugg");
  if (input && box) attachSearch(input, box);
})();

// ---------- router ----------
async function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  symYear = 9999;
  const [path, qs] = hash.split("?");
  const params = new URLSearchParams(qs || "");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  try {
    if (parts[0] === "e" && parts[2] === "c") await viewSeat(parts[1], parts[3], +parts[4], parts[5]);
    else if (parts[0] === "e" && parts[2] === "b") await viewBody(parts[1], parts[3]);
    else if (parts[0] === "e") await viewElection(parts[1], params);
    else if (parts[0] === "s") await viewState(parts[1]);
    else if (parts[0] === "all") await viewList();
    else if (parts[0] === "compare") await viewCompare(params);
    else if (parts[0] === "alliance") await viewAlliance(params);
    else if (parts[0] === "upcoming") await viewUpcoming();
    else if (parts[0] === "about") await viewAbout();
    else if (parts[0] === "search") await viewSearch(params);
    else if (parts[0] === "p" && parts[1]) await viewParty(parts[1]);
    else await viewHome();
  } catch (e) {
    $app.innerHTML = '<p>Something went wrong loading this page: ' + esc(e.message) + '</p><p><a href="#/">Back to the map</a></p>' +
      (location.protocol === "file:" ? '<p class="note">Browsers block data files on pages opened straight from disk. Run <code>python -m http.server -d site</code> and open http://localhost:8000.</p>' : "");
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
