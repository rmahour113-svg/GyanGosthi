import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import nodemailer from "nodemailer";
import twilio from "twilio";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for sending OTP
  app.post("/api/send-otp", async (req, res) => {
    const { to, otp, type } = req.body; // type: 'email' or 'phone'

    if (!to || !otp) {
      return res.status(400).json({ error: "Missing recipient or OTP" });
    }

    try {
      if (type === 'email' || to.includes('@')) {
        // Email OTP via Nodemailer
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
          console.warn("SMTP credentials missing. Logging OTP to console for testing.");
          console.log(`[TESTING] OTP for ${to}: ${otp}`);
          return res.json({ success: true, testing: true, message: "SMTP credentials missing. OTP logged to console." });
        }

        await transporter.sendMail({
          from: `"Gyan Gosthi" <${process.env.SMTP_USER}>`,
          to: to,
          subject: "Your Gyan Gosthi OTP",
          text: `Your OTP for Gyan Gosthi is: ${otp}. Please do not share this with anyone.`,
          html: `
            <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px; max-width: 500px; margin: auto;">
              <h2 style="color: #4f46e5; text-align: center;">Gyan Gosthi</h2>
              <p>Hi there,</p>
              <p>Your One-Time Password (OTP) for account verification is:</p>
              <div style="background: #f3f4f6; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #111827; border-radius: 8px; margin: 20px 0;">
                ${otp}
              </div>
              <p style="color: #6b7280; font-size: 14px;">This OTP is valid for 10 minutes. Please do not share it with anyone.</p>
              <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
              <p style="color: #9ca3af; font-size: 12px; text-align: center;">&copy; 2026 Gyan Gosthi. All rights reserved.</p>
            </div>
          `,
        });

        res.json({ success: true, message: "Email sent successfully" });
      } else {
        // Phone OTP via Twilio
        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const twilioNumber = process.env.TWILIO_PHONE_NUMBER;

        if (!accountSid || !authToken || !twilioNumber) {
          console.warn("Twilio credentials missing. Logging OTP to console for testing.");
          console.log(`[TESTING] OTP for ${to}: ${otp}`);
          return res.json({ success: true, testing: true, message: "Twilio credentials missing. OTP logged to console." });
        }

        const client = twilio(accountSid, authToken);

        await client.messages.create({
          body: `Your Gyan Gosthi OTP is: ${otp}`,
          from: twilioNumber,
          to: to.startsWith('+') ? to : `+91${to}`, // Default to India if no prefix
        });

        res.json({ success: true, message: "SMS sent successfully" });
      }
    } catch (error: any) {
      console.error("Error sending OTP:", error);
      res.status(500).json({ error: "Failed to send OTP", details: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
