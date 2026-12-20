// Demo backend: everything lives in this browser's localStorage.
import { newId } from "./id.js";

const K = "rcsplus.demo";
const read = () => JSON.parse(localStorage.getItem(K) || '{"polls":{},"votes":{}}');
const write = d => { localStorage.setItem(K, JSON.stringify(d)); emit(); };
const subs = new Set();
const emit = () => subs.forEach(f => f());
addEventListener("storage", e => { if (e.key === K) emit(); });

function watch(fn) { subs.add(fn); fn(); return () => subs.delete(fn); }

export const mode = "demo";

export async function init() {
  let uid = localStorage.getItem("rcsplus.demo.uid");
  if (!uid) localStorage.setItem("rcsplus.demo.uid", uid = newId(12));
  return uid;
}

export async function createPoll(uid, q, opts) {
  const d = read();
  let id; do id = newId(); while (d.polls[id]);
  d.polls[id] = { q, opts, n: opts.length, owner: uid, at: Date.now() };
  write(d);
  return id;
}

export function watchPoll(id, cb) { return watch(() => cb(read().polls[id] || null)); }
export function watchVotes(id, cb) { return watch(() => cb(read().votes[id] || {})); }

export async function vote(uid, id, idx) {
  const d = read();
  if (!d.polls[id]) throw new Error("Poll not found");
  (d.votes[id] ||= {})[uid] = idx;
  write(d);
}

export async function deletePoll(uid, id) {
  const d = read();
  if (d.polls[id]?.owner !== uid) throw new Error("Only the creator can delete this poll");
  delete d.polls[id]; delete d.votes[id];
  write(d);
}
