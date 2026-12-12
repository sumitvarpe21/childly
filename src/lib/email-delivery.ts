import crypto from "crypto";

export type AuthTokenPurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

function getTokenSecret(): string {
  return process.env.CHILDLY_SESSION_SECRET || "childly-local-dev-secret";
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

/**
 * Generates a cryptographically random 6-digit numeric verification code.
 */
export function generateVerificationCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashVerificationToken(
  email: string,
  purpose: AuthTokenPurpose,
  code: string
): string {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  return crypto
    .createHmac("sha256", getTokenSecret())
    .update(`${purpose}::${normalizedEmail}::${normalizedCode}`)
    .digest("hex");
}

export function verifyVerificationTokenHash(
  email: string,
  purpose: AuthTokenPurpose,
  code: string,
  expectedHash: string
): boolean {
  const actualHash = hashVerificationToken(email, purpose, code);
  try {
    const a = Buffer.from(actualHash, "hex");
    const b = Buffer.from(expectedHash, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "Email delivery (RESEND_API_KEY) is not configured.",
    };
  }

  const from =
    process.env.CHILDLY_EMAIL_FROM?.trim() || "childly <noreply@childly.in>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("[email-delivery] Resend error:", res.status, errBody);
      return {
        ok: false,
        error: "Could not send email right now. Please try again shortly.",
      };
    }

    return { ok: true };
  } catch (err) {
    console.error("[email-delivery] Network error:", err);
    return {
      ok: false,
      error: "Email service unreachable right now. Please try again.",
    };
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return ch;
    }
  });
}

export async function sendVerificationCodeEmail(params: {
  to: string;
  name: string;
  code: string;
}): Promise<{ ok: boolean; error?: string }> {
  const safeName = escapeHtml(params.name || "Parent");
  return sendTransactionalEmail({
    to: params.to,
    subject: `${params.code} is your childly email verification code`,
    text: `Hi ${safeName},\n\nUse this 6-digit code to verify your childly Parent email address: ${params.code}\n\nThis code expires in 15 minutes.\n\nIf you did not create a childly account, you can ignore this email.`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#FFFBF2;border:1px solid #FDE68A;border-radius:16px;color:#1C1917;">
        <h2 style="margin:0 0 8px;font-size:20px;">Verify your childly Parent email</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#57534E;">Hi ${safeName}, enter this 6-digit code to confirm your Parent account email:</p>
        <div style="font-size:32px;font-weight:800;letter-spacing:8px;text-align:center;padding:16px;background:#FFFFFF;border:1px solid #FCD34D;border-radius:12px;color:#B45309;">${params.code}</div>
        <p style="margin:16px 0 0;font-size:12px;color:#78716C;">This code expires in 15 minutes. If you did not sign up for childly, please ignore this email.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetCodeEmail(params: {
  to: string;
  name: string;
  code: string;
}): Promise<{ ok: boolean; error?: string }> {
  const safeName = escapeHtml(params.name || "Parent");
  return sendTransactionalEmail({
    to: params.to,
    subject: `${params.code} is your childly password reset code`,
    text: `Hi ${safeName},\n\nUse this 6-digit code to reset your childly Parent password: ${params.code}\n\nThis code expires in 15 minutes.\n\nIf you did not request a password reset, you can safely ignore this email.`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#FFFBF2;border:1px solid #FDE68A;border-radius:16px;color:#1C1917;">
        <h2 style="margin:0 0 8px;font-size:20px;">Reset your childly Parent password</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#57534E;">Hi ${safeName}, enter this 6-digit code on childly.in/parent to set a new password:</p>
        <div style="font-size:32px;font-weight:800;letter-spacing:8px;text-align:center;padding:16px;background:#FFFFFF;border:1px solid #FCD34D;border-radius:12px;color:#B45309;">${params.code}</div>
        <p style="margin:16px 0 0;font-size:12px;color:#78716C;">This code expires in 15 minutes. If you did not request a reset, ignore this email.</p>
      </div>
    `,
  });
}

export async function sendContactSupportEmail(params: {
  topic: string;
  name: string;
  fromEmail: string;
  details?: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supportTo = process.env.CHILDLY_SUPPORT_TO?.trim();
  if (!supportTo || !isEmailDeliveryConfigured()) {
    return { ok: false, error: "Support inbox forwarding not configured." };
  }

  const safeTopic = escapeHtml(params.topic);
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.fromEmail);
  const safeDetails = escapeHtml(params.details || "");
  const safeMsg = escapeHtml(params.message).replace(/\n/g, "<br/>");

  return sendTransactionalEmail({
    to: supportTo,
    subject: `[childly ${params.topic}] Message from ${params.name}`,
    text: `Topic: ${params.topic}\nName: ${params.name}\nEmail: ${params.fromEmail}\n${params.details ? `Details: ${params.details}\n` : ""}\nMessage:\n${params.message}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FFFBF2;border:1px solid #FDE68A;border-radius:16px;color:#1C1917;">
        <h2 style="margin:0 0 12px;font-size:18px;">New ${safeTopic} message on childly</h2>
        <p style="margin:0 0 6px;font-size:13px;"><strong>From:</strong> ${safeName} (${safeEmail})</p>
        ${safeDetails ? `<p style="margin:0 0 6px;font-size:13px;"><strong>Role/City:</strong> ${safeDetails}</p>` : ""}
        <div style="margin-top:12px;padding:14px;background:#FFFFFF;border:1px solid #E7E5E4;border-radius:12px;font-size:14px;line-height:1.5;">${safeMsg}</div>
      </div>
    `,
  });
}
