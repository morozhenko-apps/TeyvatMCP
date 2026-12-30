// Protocol compatibility only; MD5 must never be used for OAuth.
export type Digest = (input: Uint8Array) => Promise<ArrayBuffer>;
const SALT = "6s25p5ox5y14umn1p61aqyyvbvvl3lrt";
const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export async function overseasDS(
  digest: Digest,
  timestamp = Math.floor(Date.now() / 1000),
  nonce?: string,
): Promise<string> {
  if (nonce === undefined) {
    nonce = "";
    while (nonce.length < 6) {
      const byte = crypto.getRandomValues(new Uint8Array(1))[0];
      if (byte < 208) nonce += LETTERS[byte % 52];
    }
  }
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0 || !/^[A-Za-z]{6}$/.test(nonce))
    throw new Error("INVALID_DS_INPUT");
  const bytes = new Uint8Array(await digest(new TextEncoder().encode(
    `salt=${SALT}&t=${timestamp}&r=${nonce}`,
  )));
  if (bytes.length !== 16) throw new Error("INVALID_DS_DIGEST");
  return `${timestamp},${nonce},${Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("")}`;
}
