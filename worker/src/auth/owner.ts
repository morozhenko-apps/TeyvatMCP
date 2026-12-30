// Resource authorization boundary. A trusted OAuth verifier must run first.
export interface VerifiedGrant {
  subject: string;
  resource: string;
  scopes: readonly string[];
  expiresAt: number;
}
export interface OwnerPolicy {
  subject: string;
  resource: string;
}
export function permitsRead(grant: VerifiedGrant | null, policy: OwnerPolicy, now = Date.now() / 1000): boolean {
  return !!grant && !!policy.subject && !!policy.resource &&
    grant.subject === policy.subject && grant.resource === policy.resource &&
    Array.isArray(grant.scopes) && grant.scopes.includes("teyvat:read") &&
    Number.isFinite(grant.expiresAt) && grant.expiresAt > now;
}
