import store from "./store.js";
import { ID_RE } from "./id.js";

const MAX_OPTS = 10, MAX_Q = 200, MAX_OPT = 80;
const $view = document.getElementById("view");
let uid, cleanup = [];

// ---------- tiny helpers ----------
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : String(c));
  return el;
}
function render(...nodes) { $view.replaceChildren(...nodes.flat().filter(n => n != null)); }
function toast(msg) {
  const t = h("div", { class: "toast", role: "status" }, msg);
  document.body.append(t); setTimeout(() => t.remove(), 2200);
}
const pollUrl = id => `${location.origin}${location.pathname}#${id}`;

// "My polls": ids this device created or voted on, so they can be found again.
const MINE = "rcsplus.mine";
const myPolls = () => JSON.parse(localStorage.getItem(MINE) || "[]");
function remember(id, q, role) {
  const list = myPolls().filter(p => p.id !== id);
  list.unshift({ id, q, role: role === "owner" || myPolls().find(p => p.id === id)?.role === "owner" ? "owner" : role });
  localStorage.setItem(MINE, JSON.stringify(list.slice(0, 30)));
}
const forget = id => localStorage.setItem(MINE, JSON.stringify(myPolls().filter(p => p.id !== id)));

async function share(id, q) {
  const url = pollUrl(id);
  const text = `📊 ${q}`;
  try {
    if (navigator.share) return await navigator.share({ title: "RCS+ poll", text, url });
  } catch (e) { if (e.name === "AbortError") return; }
  await navigator.clipboard.writeText(`${text}\n${url}`);
  toast("Link copied. Paste it in the group chat.");
}

// ---------- views ----------
function homeView() {
  const optsBox = h("div");
  const qIn = h("input", { type: "text", id: "q", maxlength: MAX_Q, placeholder: "Where should we eat Friday?",
    autocomplete: "off", enterkeyhint: "next", required: true });
  const create = h("button", { class: "primary", type: "submit" }, "Create poll");

  function addOpt(val = "") {
    if (optsBox.children.length >= MAX_OPTS) return;
    const inp = h("input", { type: "text", maxlength: MAX_OPT, placeholder: `Option ${optsBox.children.length + 1}`,
      autocomplete: "off", enterkeyhint: "next", value: val,
      oninput: () => { // keep one empty slot at the end
        const ins = [...optsBox.querySelectorAll("input")];
        if (ins.at(-1).value.trim()) addOpt();
      } });
    const row = h("div", { class: "opt-row" }, inp,
      h("button", { type: "button", class: "icon-btn", "aria-label": "Remove option", onclick: () => {
        if (optsBox.children.length > 2) row.remove();
        else inp.value = "";
      } }, "×"));
    optsBox.append(row);
  }
  addOpt(); addOpt();

  const form = h("form", { class: "card", onsubmit: async e => {
    e.preventDefault();
    const q = qIn.value.trim();
    const opts = [...new Set([...optsBox.querySelectorAll("input")].map(i => i.value.trim()).filter(Boolean))];
    if (!q) return qIn.focus();
    if (opts.length < 2) return toast("Add at least two options.");
    create.disabled = true; create.textContent = "Creating…";
    try {
      const id = await store.createPoll(uid, q, opts);
      remember(id, q, "owner");
      location.hash = id;
      setTimeout(() => share(id, q).catch(() => {}), 50);
    } catch (err) {
      console.error(err); toast("Couldn't create the poll. Try again.");
      create.disabled = false; create.textContent = "Create poll";
    }
  } },
    h("label", { for: "q" }, "Question"), qIn,
    h("label", { style: "margin-top:16px" }, "Options"), optsBox,
    create);

  const mine = myPolls();
  render(
    h("h1", {}, "New poll"),
    form,
    mine.length ? [h("h2", {}, "Your polls"),
      h("div", { class: "list" }, mine.map(p => h("a", { href: `#${p.id}` }, p.q,
        p.role === "owner" ? h("div", { class: "muted small" }, "You made this") : null)))] : null,
  );
}

function pollView(id) {
  let poll, votes = {}, showResults = false, gotPoll = false, gotVotes = false;

  const draw = () => {
    if (!gotPoll || !gotVotes) return;
    if (!poll) {
      forget(id);
      return render(h("h1", {}, "Poll not found"),
        h("p", { class: "muted" }, "It may have been deleted by whoever made it."),
        h("a", { class: "btn primary", href: "#" }, "Make a new poll"));
    }
    const isOwner = poll.owner === uid;
    const mine = votes[uid];
    const voted = mine !== undefined;
    remember(id, poll.q, isOwner ? "owner" : "voter");

    const counts = poll.opts.map(() => 0);
    for (const v of Object.values(votes)) if (counts[v] !== undefined) counts[v]++;
    const total = counts.reduce((a, b) => a + b, 0);
    const top = Math.max(...counts);

    const body = (voted || showResults)
      ? h("div", { class: "choices" }, poll.opts.map((o, i) => {
          const pct = total ? Math.round(counts[i] / total * 100) : 0;
          return h("button", { class: `result${mine === i ? " mine" : ""}`, "aria-label": `${o}: ${counts[i]} votes`,
              onclick: () => cast(i) },
            h("span", { class: "fill", style: `width:${pct}%` }),
            h("span", { class: "label" }, o, mine === i ? " ✓" : ""),
            h("span", { class: "count" }, counts[i] === top && top > 0 ? "★ " : "", `${pct}%`));
        }))
      : h("div", { class: "choices" }, poll.opts.map((o, i) =>
          h("button", { class: "choice", onclick: () => cast(i) }, o)));

    render(
      h("h1", {}, poll.q),
      body,
      h("div", { class: "row", style: "margin-top:12px" },
        h("span", { class: "muted small" }, `${total} vote${total === 1 ? "" : "s"}`,
          voted ? " · tap another option to change your vote" : ""),
        !voted ? h("button", { class: "ghost small", onclick: () => { showResults = !showResults; draw(); } },
          showResults ? "Vote" : "Results") : null),
      h("button", { class: "primary", onclick: () => share(id, poll.q) }, "Share to chat"),
      isOwner ? h("button", { class: "danger", onclick: del }, "Delete poll") : null,
    );
  };

  async function cast(i) {
    if (votes[uid] === i) return;
    try { await store.vote(uid, id, i); }
    catch (e) { console.error(e); toast("Vote didn't go through. Try again."); }
  }
  async function del() {
    if (!confirm("Delete this poll and all its votes for everyone?")) return;
    try { await store.deletePoll(uid, id); forget(id); location.hash = ""; toast("Poll deleted."); }
    catch (e) { console.error(e); toast("Couldn't delete the poll."); }
  }

  cleanup.push(
    store.watchPoll(id, p => { poll = p; gotPoll = true; draw(); }),
    store.watchVotes(id, v => { votes = v; gotVotes = true; draw(); }),
  );
}

// ---------- router ----------
function route() {
  cleanup.forEach(f => f && f()); cleanup = [];
  const id = location.hash.slice(1);
  if (ID_RE.test(id)) pollView(id); else homeView();
  scrollTo(0, 0);
}

try {
  uid = await store.init();
  document.getElementById("mode").hidden = store.mode !== "demo";
  addEventListener("hashchange", route);
  route();
} catch (e) {
  console.error(e);
  render(h("h1", {}, "Can't connect"), h("p", { class: "muted" }, "Check your connection and reload."));
}
