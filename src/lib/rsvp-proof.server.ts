// Signed proof that the caller is the browser that just submitted an RSVP.
const enc = new TextEncoder();

async function key() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Missing server secret");
  return crypto.subtle.importKey("raw", enc.encode(`rsvp-proof:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

const b64 = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function rsvpProof(rsvpId: string) {
  return b64(await crypto.subtle.sign("HMAC", await key(), enc.encode(rsvpId)));
}

export async function requireRsvpProof(rsvpId: string, proof: string) {
  const expected = await rsvpProof(rsvpId);
  let diff = expected.length ^ proof.length;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ (proof.charCodeAt(i) || 0);
  if (diff !== 0) throw new Error("Veprimi nuk lejohet.");
}
