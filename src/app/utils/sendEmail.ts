import nodemailer from "nodemailer";
import config from "../config";
import EmailLog from "../modules/emailLog/emailLog.model";
import { EmailEventType } from "../modules/emailLog/emailLog.interface";

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
}

const createTransporter = (pooled = false) => {
  if (!config.smtp.user || !config.smtp.pass) {
    throw new Error("SMTP credentials are not configured");
  }

  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    pool: pooled,
    ...(pooled ? { maxConnections: 3, maxMessages: 100 } : {}),
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });
};

export const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const renderTemplate = (
  template: string,
  variables: Record<string, unknown>,
  options: { escapeValues?: boolean } = {}
): string => {
  const { escapeValues = false } = options;
  return String(template ?? "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const raw = variables[key] ?? "";
    const str = String(raw);
    return escapeValues ? escapeHtml(str) : str;
  });
};

export const wrapRswaEmailTemplate = ({
  title,
  subtitle,
  bodyHtml,
  footerNote = "Rowmari Students Welfare Association (RSWA)",
}: {
  title: string;
  subtitle?: string;
  bodyHtml: string;
  footerNote?: string;
}): string => `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
    <div style="border-bottom: 2px solid #10b981; padding-bottom: 16px; margin-bottom: 20px;">
      <h2 style="margin: 0; color: #059669; font-size: 20px;">${escapeHtml(title)}</h2>
      ${
        subtitle
          ? `<p style="margin: 4px 0 0; font-size: 13px; color: #64748b;">${escapeHtml(subtitle)}</p>`
          : ""
      }
    </div>
    <div style="font-size: 15px; line-height: 1.65; color: #1e293b;">
      ${bodyHtml}
    </div>
    <div style="font-size: 13px; color: #64748b; margin-top: 28px; border-top: 1px solid #e2e8f0; padding-top: 16px;">
      Warm regards,<br/>
      <strong>${escapeHtml(footerNote)}</strong>
    </div>
  </div>
`;

const textToHtmlParagraphs = (text: string): string =>
  text
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin: 0 0 14px; line-height: 1.65;">${block.replace(/\n/g, "<br/>")}</p>`
    )
    .join("");

export interface PersonalizedRecipient {
  recipientId: string;
  email: string;
  variables: Record<string, unknown>;
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export interface SendPersonalizedBatchOptions {
  eventType: EmailEventType;
  campaignKey: string;
  recipients: PersonalizedRecipient[];
  subjectTemplate: string;
  messageTemplate: string;
  headerTitle?: string;
  headerSubtitle?: string;
  skipAlreadySent?: boolean;
  sentBy?: string;
  concurrency?: number;
  buildAttachments?: (
    recipient: PersonalizedRecipient
  ) => Promise<EmailAttachment[]>;
}

export interface SendPersonalizedBatchResult {
  totalMatched: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  failedRecipients: Array<{ email: string; error: string }>;
}

export const sendPersonalizedBatch = async ({
  eventType,
  campaignKey,
  recipients,
  subjectTemplate,
  messageTemplate,
  headerTitle = "Rowmari Students Welfare Association (RSWA)",
  headerSubtitle,
  skipAlreadySent = true,
  sentBy,
  concurrency = 5,
  buildAttachments,
}: SendPersonalizedBatchOptions): Promise<SendPersonalizedBatchResult> => {
  const validRecipients = recipients.filter(
    (r) => typeof r.email === "string" && r.email.trim().length > 0
  );
  const totalMatched = validRecipients.length;

  if (totalMatched === 0) {
    return {
      totalMatched: 0,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
      failedRecipients: [],
    };
  }

  let alreadySentSet = new Set<string>();
  if (skipAlreadySent && campaignKey) {
    const existingLogs = await EmailLog.find({
      eventType,
      campaignKey,
      status: "sent",
    })
      .select("recipientEmail")
      .lean();
    alreadySentSet = new Set(
      existingLogs.map((log) => log.recipientEmail.toLowerCase().trim())
    );
  }

  const queue: PersonalizedRecipient[] = [];
  let skippedCount = 0;

  for (const recipient of validRecipients) {
    const normalizedEmail = recipient.email.toLowerCase().trim();
    if (alreadySentSet.has(normalizedEmail)) {
      skippedCount += 1;
    } else {
      queue.push({ ...recipient, email: normalizedEmail });
    }
  }

  if (queue.length === 0) {
    return {
      totalMatched,
      sentCount: 0,
      failedCount: 0,
      skippedCount,
      failedRecipients: [],
    };
  }

  const transporter = createTransporter(true);
  let sentCount = 0;
  let failedCount = 0;
  const failedRecipients: Array<{ email: string; error: string }> = [];
  const logEntries: Array<Record<string, unknown>> = [];

  try {
    for (let i = 0; i < queue.length; i += concurrency) {
      const chunk = queue.slice(i, i + concurrency);
      const results = await Promise.allSettled(
        chunk.map(async (recipient) => {
          const renderedSubject = renderTemplate(
            subjectTemplate,
            recipient.variables,
            { escapeValues: false }
          ).trim();

          const renderedText = renderTemplate(
            messageTemplate,
            recipient.variables,
            { escapeValues: false }
          );

          const escapedMessage = renderTemplate(
            escapeHtml(messageTemplate),
            recipient.variables,
            { escapeValues: true }
          );

          const html = wrapRswaEmailTemplate({
            title: headerTitle,
            subtitle: headerSubtitle,
            bodyHtml: textToHtmlParagraphs(escapedMessage),
          });

          const attachments = buildAttachments
            ? await buildAttachments(recipient)
            : undefined;

          await transporter.sendMail({
            from: `"RSWA" <${config.smtp.from}>`,
            to: recipient.email,
            subject: renderedSubject,
            text: renderedText,
            html,
            ...(attachments && attachments.length > 0 ? { attachments } : {}),
          });

          return { recipient, renderedSubject };
        })
      );

      results.forEach((res, idx) => {
        const recipient = chunk[idx];
        const fallbackSubject = renderTemplate(
          subjectTemplate,
          recipient.variables,
          { escapeValues: false }
        ).trim();

        if (res.status === "fulfilled") {
          sentCount += 1;
          logEntries.push({
            eventType,
            recipientId: recipient.recipientId,
            recipientEmail: recipient.email,
            subject: res.value.renderedSubject,
            campaignKey,
            status: "sent",
            sentBy,
          });
        } else {
          failedCount += 1;
          const errMsg =
            res.reason instanceof Error
              ? res.reason.message
              : String(res.reason || "Unknown SMTP error");
          failedRecipients.push({ email: recipient.email, error: errMsg });
          logEntries.push({
            eventType,
            recipientId: recipient.recipientId,
            recipientEmail: recipient.email,
            subject: fallbackSubject || "RSWA Event Update",
            campaignKey,
            status: "failed",
            error: errMsg,
            sentBy,
          });
        }
      });
    }
  } finally {
    transporter.close();
    if (logEntries.length > 0) {
      await EmailLog.insertMany(logEntries, { ordered: false }).catch((err) => {
        console.error("[EmailLog] Failed to persist delivery logs:", err);
      });
    }
  }

  return {
    totalMatched,
    sentCount,
    failedCount,
    skippedCount,
    failedRecipients,
  };
};

export const sendEmail = async ({
  to,
  subject,
  html,
  text,
  fromName = "RSWA Blood Bank",
}: SendEmailOptions) => {
  const transporter = createTransporter(false);
  return await transporter.sendMail({
    from: `"${fromName}" <${config.smtp.from}>`,
    to,
    subject,
    text,
    html,
  });
};

export const sendDonationEligibilityEmail = async ({
  to,
  name,
  lastDonationDate,
  bloodGroup,
}: {
  to: string;
  name: string;
  lastDonationDate: string;
  bloodGroup?: string;
}) => {
  const formattedDate = new Date(lastDonationDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const subject = "You Are Eligible to Donate Blood Again — RSWA";
  const text = `Hi ${name},\n\nIt has been 4 months since your last blood donation on ${formattedDate}. You are now eligible to donate blood again whenever you are ready!\n\nAfter your next donation, please update your donation record in your RSWA profile.\n\nThank you for saving lives,\nRowmari Student Welfare Association (RSWA)`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
      <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px;">
        <h2 style="margin: 0; color: #059669; font-size: 20px;">RSWA Blood Bank</h2>
        <p style="margin: 4px 0 0; font-size: 13px; color: #64748b;">4-Month Blood Donation Eligibility Reminder</p>
      </div>
      <p style="font-size: 15px; line-height: 1.6;">Hi <strong>${name}</strong>,</p>
      <p style="font-size: 15px; line-height: 1.6;">
        It has been <strong>4 months</strong> since your last recorded blood donation on
        <strong>${formattedDate}</strong>${bloodGroup ? ` (${bloodGroup})` : ""}.
      </p>
      <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 14px 16px; margin: 18px 0; color: #065f46; font-size: 14px;">
        <strong>Good news:</strong> You are now eligible to donate blood again whenever you are ready.
      </div>
      <p style="font-size: 14px; line-height: 1.6; color: #475569;">
        There is no fixed appointment — whenever you donate next, simply log it in your private RSWA profile so we can keep track of your recovery period.
      </p>
      <p style="font-size: 13px; color: #64748b; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 16px;">
        Thank you for being a lifesaver,<br/>
        <strong>Rowmari Student Welfare Association (RSWA)</strong>
      </p>
    </div>
  `;

  return await sendEmail({ to, subject, html, text });
};
