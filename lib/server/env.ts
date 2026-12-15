import { randomBytes } from 'node:crypto';

let generatedSecret: string | undefined;

export class ConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
    this.name = 'ConfigError';
  }
}

export function required(name: 'PLOTWEAVER_API_KEY' | 'ANTHROPIC_API_KEY'): string {
  const value = process.env[name];
  if (!value) throw new ConfigError(name);
  return value;
}

/** Without SCAN_SECRET, tokens last until the server restarts. Fine on a laptop. */
export function scanSecret(): string {
  const value = process.env.SCAN_SECRET;
  if (value) return value;
  generatedSecret ??= randomBytes(32).toString('base64url');
  return generatedSecret;
}
