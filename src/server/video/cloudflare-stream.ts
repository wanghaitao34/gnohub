import "server-only";
import type { VideoProvider } from "@/core/providers/video";
import { signStreamToken } from "./stream-token";

/**
 * Cloudflare Stream for gnohub.com. Every video is set to require signed URLs,
 * so it plays only through the token issued here.
 *
 * Environment:
 * - CLOUDFLARE_STREAM_CUSTOMER_CODE: the account's player subdomain, customer-<code>.cloudflarestream.com.
 * - CLOUDFLARE_STREAM_KEY_ID: id of a Stream signing key.
 * - CLOUDFLARE_STREAM_KEY_PEM: that key's `pem` value (base64), as Cloudflare returns it.
 */
function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export const cloudflareStream: VideoProvider = {
  async createPlayback(providerAssetId, { expiresInSeconds, captionLanguage, startAtSeconds }) {
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
    const token = signStreamToken({
      videoId: providerAssetId,
      keyId: requireEnv("CLOUDFLARE_STREAM_KEY_ID"),
      keyPemBase64: requireEnv("CLOUDFLARE_STREAM_KEY_PEM"),
      expiresAt,
    });
    const code = requireEnv("CLOUDFLARE_STREAM_CUSTOMER_CODE");
    const url = new URL(`https://customer-${code}.cloudflarestream.com/${token}/iframe`);
    // Turns the caption track on at start; ignored when the video has no track in that language.
    if (captionLanguage) url.searchParams.set("defaultTextTrack", captionLanguage);
    if (startAtSeconds) url.searchParams.set("startTime", String(Math.floor(startAtSeconds)));
    return { embedUrl: url.toString(), expiresAt };
  },
};
