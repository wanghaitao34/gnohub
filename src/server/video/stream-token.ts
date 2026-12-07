import { createPrivateKey, createSign } from "node:crypto";

/**
 * Cloudflare Stream signed-URL token, signed locally with a Stream signing key
 * (RS256), so watching a video costs no API call. The token replaces the video id
 * in player and manifest URLs. Cloudflare rejects tokens that expire more than
 * 24 hours after signing.
 * https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/
 */
export function signStreamToken(input: {
  videoId: string;
  keyId: string;
  /** The signing key's `pem` as Cloudflare returns it: a base64-encoded PEM. */
  keyPemBase64: string;
  expiresAt: Date;
}): string {
  const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = b64url({ alg: "RS256", kid: input.keyId });
  const payload = b64url({
    sub: input.videoId,
    kid: input.keyId,
    exp: Math.floor(input.expiresAt.getTime() / 1000),
  });
  const key = createPrivateKey(Buffer.from(input.keyPemBase64, "base64").toString("utf8"));
  const signature = createSign("RSA-SHA256").update(`${header}.${payload}`).sign(key).toString("base64url");
  return `${header}.${payload}.${signature}`;
}
