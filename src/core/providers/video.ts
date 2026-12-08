/**
 * Video hosting. Only playback is implemented for now; uploads are done in the
 * provider's own dashboard or tools until the admin area exists.
 */
export interface VideoProvider {
  /**
   * A short-lived HLS stream URL for one video. Call only
   * after the server has checked that the user may watch the lesson.
   */
  createPlayback(
    providerAssetId: string,
    options: { expiresInSeconds: number },
  ): Promise<VideoPlayback>;
}

export interface VideoPlayback {
  /** HLS manifest (with caption tracks) for our own player. Contains the credential: do not cache or log it. */
  hlsUrl: string;
  expiresAt: Date;
}
