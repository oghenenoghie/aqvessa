import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

const ISSUER = "https://token.actions.githubusercontent.com";
export const AUDIENCE = "aqvessa-monitor";
export const REPOSITORY = "oghenenoghie/aqvessa";
const WORKFLOW = `${REPOSITORY}/.github/workflows/monitor.yml@refs/heads/main`;

const githubKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));

/**
 * True only for a token GitHub signed for monitor.yml on this repository's main branch.
 * GitHub issues a new one for each run and it expires within minutes, so there is no key to store.
 */
export async function fromMonitorWorkflow(token: string | null, keys: JWTVerifyGetKey = githubKeys): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"], requiredClaims: ["exp"] });
    return payload.repository === REPOSITORY && payload.workflow_ref === WORKFLOW && payload.ref === "refs/heads/main";
  } catch {
    return false;
  }
}
