import { randomBytes } from 'node:crypto';

const activeAdminSessions = new Set<string>();

export function createAdminSession(): string {
  const token = randomBytes(32).toString('base64url');
  activeAdminSessions.add(token);
  return token;
}

export function hasActiveAdminSession(token: string): boolean {
  return activeAdminSessions.has(token);
}

export function revokeAdminSession(token: string): void {
  activeAdminSessions.delete(token);
}
