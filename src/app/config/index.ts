import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

export default {
  port: process.env.PORT || 5005,
  mongo_username:
    process.env.MONGO_USERNAME ||
    process.env.mongdbUserName ||
    "ashifulislam2002",
  mongo_password:
    process.env.MONGO_PASSWORD || process.env.mongodbPass || "4wTd91BPeL5qXCiw",
  smtp: {
    user: process.env.EMAIL_SENDER_SMTP_USER || "",
    pass: process.env.EMAIL_SENDER_SMTP_PASS || "",
    host: process.env.EMAIL_SENDER_SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.EMAIL_SENDER_SMTP_PORT || 465),
    from:
      process.env.EMAIL_SENDER_SMTP_FROM ||
      process.env.EMAIL_SENDER_SMTP_USER ||
      "noreply@rswaa.vercel.com",
  },
  cron_secret: process.env.CRON_SECRET || "",
};
