export class TtsCache {
  constructor({ maxEntries = 32, maxTextLength = 160 } = {}) {
    this.maxEntries = maxEntries;
    this.maxTextLength = maxTextLength;
    this.cache = new Map();
  }

  _key(languageCode, speaker, text) {
    return `${languageCode}:${speaker}:${text}`;
  }

  get(languageCode, speaker, text) {
    if (!text || text.length > this.maxTextLength) return null;
    const key = this._key(languageCode, speaker, text);
    if (!this.cache.has(key)) return null;
    const value = this.cache.get(key);
    // Refresh recency
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  set(languageCode, speaker, text, audio) {
    if (!audio || !text || text.length > this.maxTextLength) return;
    const key = this._key(languageCode, speaker, text);
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, audio);
  }
}
