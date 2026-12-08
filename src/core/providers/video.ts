/**
 * Video hosting. Only playback is implemented for now; uploads are done in the
 * provider's own dashboard or tools until the admin area exists.
 */
export interface VideoProvider {
  /**
   * A short-lived URL of the provider's embeddable player for one video. Call only
   * after the server has checked that the user may watch the lesson.
   */
  createPlayback(
    providerAssetId: string,
    options: {
      expiresInSeconds: number;
      /** BCP 47 code of the caption track to show by default, e.g. the course language. */
      captionLanguage?: string;
      /** Where playback starts, in seconds, e.g. where the learner left off. */
      startAtSeconds?: number;
    },
  ): Promise<VideoPlayback>;
}

export interface VideoPlayback {
  /** Player page to load in an <iframe>. Contains the credential: do not cache or log it. */
  embedUrl: string;
  expiresAt: Date;
}
