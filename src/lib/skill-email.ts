import { readFile } from "node:fs/promises";
import nodemailer from "nodemailer";

function skillSmtpConfig() {
  const host = process.env.SKILL_SMTP_HOST?.trim();
  const port = Number(process.env.SKILL_SMTP_PORT || 1587);
  const user = process.env.SKILL_SMTP_USER?.trim();
  const passwordFile = process.env.SKILL_SMTP_PASSWORD_FILE?.trim();
  const tlsServerName = process.env.SKILL_SMTP_TLS_SERVER_NAME?.trim();
  const caFile = process.env.SKILL_SMTP_CA_FILE?.trim();
  if (!host || !user || !passwordFile || !tlsServerName || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port, user, passwordFile, tlsServerName, caFile };
}

export function skillEmailEnabled() {
  return Boolean(skillSmtpConfig());
}

export async function sendSkillEmail(to: string, message: { subject: string; text: string; html: string }) {
  const config = skillSmtpConfig();
  if (!config) throw new Error("Skills SMTP 未配置");
  const [password, ca] = await Promise.all([
    readFile(config.passwordFile, "utf8"),
    config.caFile ? readFile(config.caFile, "utf8") : undefined,
  ]);
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    auth: { user: config.user, pass: password.trim() },
    secure: false,
    requireTLS: true,
    tls: { servername: config.tlsServerName, ca, minVersion: "TLSv1.2" },
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 8_000,
  });
  try {
    await transport.sendMail({
      from: { name: "ObjectX 垂类 Skills", address: config.user },
      to: { address: to, name: "" },
      ...message,
      headers: { "Auto-Submitted": "auto-generated" },
    });
  } finally {
    transport.close();
  }
}
