export interface VideoAssetStatus {
  providerAssetId: string;
  state: "uploading" | "processing" | "ready" | "failed";
  durationSeconds?: number;
}

export interface VideoProvider {
  /** A one-time URL the admin uploads a video file to directly. */
  createUpload(): Promise<{ providerAssetId: string; uploadUrl: string }>;
  getStatus(providerAssetId: string): Promise<VideoAssetStatus>;
  /**
   * A short-lived playback credential. Call only after the server has checked that
   * the user may watch the lesson.
   */
  createPlaybackToken(
    providerAssetId: string,
    options: { expiresInSeconds: number },
  ): Promise<{ playbackUrl: string; expiresAt: Date }>;
  deleteAsset(providerAssetId: string): Promise<void>;
}
