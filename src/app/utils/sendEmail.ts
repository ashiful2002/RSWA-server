import nodemailer from "nodemailer";
import config from "../config";

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

const createTransporter = () => {
  if (!config.smtp.user || !config.smtp.pass) {
    throw new Error("SMTP credentials are not configured");
  }

  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });
};

export const sendEmail = async ({ to, subject, html, text }: SendEmailOptions) => {
  const transporter = createTransporter();
  return await transporter.sendMail({
    from: `"RSWA Blood Bank" <${config.smtp.from}>`,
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
