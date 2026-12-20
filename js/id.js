const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz"; // no 0/1/i/l/o: easy to read aloud
export function newId(len = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join("");
}
export const ID_RE = /^[23456789a-hjkmnp-z]{4,12}$/;
