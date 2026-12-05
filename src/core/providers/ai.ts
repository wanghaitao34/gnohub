/**
 * Reserved boundary for AI features. Not used by the MVP; no implementation is
 * provided until a feature needs one (YAGNI).
 */
export interface AIProvider {
  generateText(input: { prompt: string; maxTokens?: number }): Promise<string>;
}
