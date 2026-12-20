import { firebaseConfig } from "./config.js";
const forceDemo = new URLSearchParams(location.search).has("demo");
export default await (firebaseConfig && !forceDemo ? import("./store-firebase.js") : import("./store-local.js"));
