// Firebase Realtime Database backend with anonymous auth (one identity per browser).
import { firebaseConfig } from "./config.js";
import { newId } from "./id.js";

const V = "13.5.1";
const [{ initializeApp }, A, D] = await Promise.all([
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`),
]);

const app = initializeApp(firebaseConfig);
const auth = A.getAuth(app);
const db = D.getDatabase(app);

export const mode = "live";

export async function init() {
  await auth.authStateReady();
  if (!auth.currentUser) await A.signInAnonymously(auth);
  return auth.currentUser.uid;
}

export async function createPoll(uid, q, opts) {
  for (let i = 0; i < 5; i++) {
    const id = newId();
    try {
      // Rules only allow creating a poll id that doesn't exist yet, so a collision just fails and we retry.
      await D.set(D.ref(db, `polls/${id}`), { q, opts, n: opts.length, owner: uid, at: D.serverTimestamp() });
      return id;
    } catch (e) { if (i === 4) throw e; }
  }
}

function watch(path, cb, map) {
  return D.onValue(D.ref(db, path), s => cb(map(s.val())), () => cb(map(null)));
}
export const watchPoll = (id, cb) => watch(`polls/${id}`, cb, v => v);
export const watchVotes = (id, cb) => watch(`votes/${id}`, cb, v => v || {});

export const vote = (uid, id, idx) => D.set(D.ref(db, `votes/${id}/${uid}`), idx);

export const deletePoll = (uid, id) =>
  D.update(D.ref(db), { [`votes/${id}`]: null, [`polls/${id}`]: null });
