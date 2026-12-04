import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { Db } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { skillLoginEmail } from "@/lib/skill-email-templates";
import { sendSkillEmail, skillEmailEnabled } from "@/lib/skill-email";

export type SkillAccount = { id: string; email: string };
type EmailChallenge = { _id: string; digest: string; challengeId: string; tries: number; resendAt: Date; expiresAt: Date };
type BuyerSession = { _id: string; account: SkillAccount; expiresAt: Date };
type RequestLimit = { _id: string; count: number; expiresAt: Date };

const sessionCookie = "skill_session";
const codeMinutes = 5;
const sessionSeconds = 30 * 24 * 60 * 60;
const tokenPattern = /^[a-f0-9]{64}$/;
let authIndexes: Promise<unknown> | undefined;

function codeSecret() {
  const secret = process.env.SKILL_EMAIL_CODE_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : null;
}

export function skillEmailLoginEnabled() {
  return Boolean(codeSecret()) && skillEmailEnabled();
}

export function normalizeSkillBuyerEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  const [local, domain, extra] = email.split("@");
  if (!domain || extra !== undefined || email.length > 254 || local.length > 64) return null;
  const atom = /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+$/;
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  const labels = domain.split(".");
  return local.split(".").every((part) => atom.test(part)) && labels.length > 1 && labels.every((part) => label.test(part))
    ? email : null;
}

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function digest(secret: string, ...fields: string[]) {
  return createHmac("sha256", secret).update(JSON.stringify(fields)).digest("hex");
}

async function authDb() {
  const db = await getDb();
  authIndexes ??= Promise.all(["skillEmailChallenges", "skillBuyerSessions", "skillEmailRequestLimits"].map(
    (collection) => db.collection(collection).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  )).catch((error) => {
    authIndexes = undefined;
    throw error;
  });
  await authIndexes;
  return db;
}

function sessionToken() {
  const token = cookies().get(sessionCookie)?.value;
  return token && tokenPattern.test(token) ? token : null;
}

export async function currentSkillAccount(): Promise<SkillAccount | null> {
  const token = sessionToken();
  if (!token) return null;
  const session = await (await getDb()).collection<BuyerSession>("skillBuyerSessions").findOne({
    _id: hash(token), expiresAt: { $gt: new Date() },
  });
  return session?.account ?? null;
}

export async function revokeSkillSession() {
  const token = sessionToken();
  if (token) await (await getDb()).collection<BuyerSession>("skillBuyerSessions").deleteOne({ _id: hash(token) });
}

export function setSkillSession(response: NextResponse, token: string, request: Request) {
  response.cookies.set(sessionCookie, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" || request.url.startsWith("https:"),
    path: "/", maxAge: token ? sessionSeconds : 0,
  });
}

async function allowCodeRequest(db: Db, scope: string, key: string, maximum: number, windowMs: number, now: number) {
  const window = Math.floor(now / windowMs);
  const limit = db.collection<RequestLimit>("skillEmailRequestLimits");
  try {
    await limit.updateOne({ _id: hash(JSON.stringify([scope, key, window])), count: { $lt: maximum } }, {
      $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) },
    }, { upsert: true });
    return true;
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return false;
  }
}

export async function requestSkillEmailCode(email: string, clientIp: string) {
  const secret = codeSecret();
  if (!secret || !skillEmailEnabled()) return "unavailable";

  const db = await authDb();
  const now = Date.now();
  if (!await allowCodeRequest(db, "ip", clientIp, 10, 10 * 60_000, now)
      || !await allowCodeRequest(db, "email", email, 6, 60 * 60_000, now)
      || !await allowCodeRequest(db, "store", "", 120, 10 * 60_000, now)) return "limited";

  const code = randomInt(1_000_000).toString().padStart(6, "0");
  const id = randomBytes(32).toString("hex");
  const challenges = db.collection<EmailChallenge>("skillEmailChallenges");
  let previous: EmailChallenge | null;
  try {
    previous = await challenges.findOneAndUpdate({ _id: hash(email), resendAt: { $lte: new Date(now) } }, {
      $set: { challengeId: id, digest: digest(secret, email, id, code), tries: 6, resendAt: new Date(now + 60_000), expiresAt: new Date(now + codeMinutes * 60_000) },
    }, { upsert: true, returnDocument: "before" });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return "limited";
    throw error;
  }
  try {
    await sendSkillEmail(email, skillLoginEmail(code, codeMinutes));
  } catch (error) {
    // Preserve the previous code if SMTP fails, without overwriting a newer request.
    const current = { _id: hash(email), challengeId: id };
    if (previous) await challenges.replaceOne(current, previous);
    else await challenges.deleteOne(current);
    throw error;
  }
  return id;
}

export async function verifySkillEmailCode(email: string, challenge: unknown, code: unknown) {
  const secret = codeSecret();
  if (!secret || typeof challenge !== "string" || !tokenPattern.test(challenge)
      || typeof code !== "string" || !/^\d{6}$/.test(code)) return null;

  const db = await authDb();
  const challenges = db.collection<EmailChallenge>("skillEmailChallenges");
  const filter = { _id: hash(email), expiresAt: { $gt: new Date() }, tries: { $gt: 0 } };
  const expected = digest(secret, email, challenge, code);
  // Match the challenge identifier separately so stale submissions cannot spend the new code's attempts.
  const challengeFilter = { ...filter, challengeId: challenge };
  const used = await challenges.updateOne({ ...challengeFilter, digest: expected }, { $set: { tries: 0 } });
  if (!used.modifiedCount) {
    await challenges.updateOne({ ...challengeFilter, digest: { $ne: expected } }, { $inc: { tries: -1 } });
    return null;
  }

  const token = randomBytes(32).toString("hex");
  await db.collection<BuyerSession>("skillBuyerSessions").insertOne({
    _id: hash(token),
    account: { id: hash(`skill-account:${email}`), email },
    expiresAt: new Date(Date.now() + sessionSeconds * 1000),
  });
  return token;
}
