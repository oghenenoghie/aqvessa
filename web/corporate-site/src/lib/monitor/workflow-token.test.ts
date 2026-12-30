import { generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { AUDIENCE, fromWorkflow, REPOSITORY } from "@/lib/monitor/workflow-token";

type Pair = Awaited<ReturnType<typeof generateKeyPair>>;
let github: Pair;
let stranger: Pair;
const keys: JWTVerifyGetKey = async () => github.publicKey;
const good = { repository: REPOSITORY, ref: "refs/heads/main", workflow_ref: `${REPOSITORY}/.github/workflows/monitor.yml@refs/heads/main` };

const token = (claims: Record<string, string> = {}, { pair = github, audience = AUDIENCE, issuer = "https://token.actions.githubusercontent.com", expires = "5m" } = {}) =>
  new SignJWT({ ...good, ...claims }).setProtectedHeader({ alg: "RS256" }).setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime(expires).sign(pair.privateKey);

beforeAll(async () => {
  [github, stranger] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256")]);
});

describe("the token that starts the checks", () => {
  it("accepts the monitor workflow on main", async () => {
    expect(await fromWorkflow("monitor.yml", await token(), keys)).toBe(true);
  });
  it("keeps the two workflows apart", async () => {
    const security = await token({ workflow_ref: `${REPOSITORY}/.github/workflows/security.yml@refs/heads/main` });
    expect(await fromWorkflow("security.yml", security, keys)).toBe(true);
    expect(await fromWorkflow("monitor.yml", security, keys)).toBe(false);
    expect(await fromWorkflow("security.yml", await token(), keys)).toBe(false);
  });
  it("refuses everything else", async () => {
    const refused = [
      await token({ repository: "someone/aqvessa" }),
      await token({ ref: "refs/pull/1/merge" }),
      await token({ workflow_ref: `${REPOSITORY}/.github/workflows/other.yml@refs/heads/main` }),
      await token({}, { audience: "another-site" }),
      await token({}, { issuer: "https://example.org" }),
      await token({}, { expires: "-5m" }),
      await token({}, { pair: stranger }),
      "not-a-token",
      null,
    ];
    for (const t of refused) expect(await fromWorkflow("monitor.yml", t, keys)).toBe(false);
  });
});
