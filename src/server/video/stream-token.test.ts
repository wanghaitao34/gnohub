import { createPublicKey, createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signStreamToken } from "./stream-token";

describe("signStreamToken", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
  const expiresAt = new Date("2030-01-01T00:00:00Z");
  const token = signStreamToken({
    videoId: "video123",
    keyId: "key456",
    keyPemBase64: Buffer.from(pem).toString("base64"),
    expiresAt,
  });
  const [header, payload, signature] = token.split(".");
  const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());

  it("names the video, the key and the expiry", () => {
    expect(decode(header)).toEqual({ alg: "RS256", kid: "key456" });
    expect(decode(payload)).toEqual({ sub: "video123", kid: "key456", exp: expiresAt.getTime() / 1000 });
  });

  it("is signed with the private key (RS256)", () => {
    const ok = createVerify("RSA-SHA256")
      .update(`${header}.${payload}`)
      .verify(createPublicKey(privateKey), Buffer.from(signature, "base64url"));
    expect(ok).toBe(true);
  });
});
