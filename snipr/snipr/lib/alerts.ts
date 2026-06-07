// lib/alerts.ts
import { Resend } from "resend";
import twilio from "twilio";
import { prisma } from "./db";

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US")}`;

type AlertPayload = {
  huntId: string;
  listingId: string;
  title: string;
  url: string;
  price: number;
  projResale: number;
  projProfit: number;
  projRoi: number;
  source: string;
  isAuction: boolean;
  email: boolean;
  sms: boolean;
};

// Sends at most once per (listing, channel) thanks to the Alert table check.
export async function fireAlert(p: AlertPayload) {
  const already = await prisma.alert.findFirst({
    where: { huntId: p.huntId, listingId: p.listingId },
  });
  if (already) return;

  const subject = `🎯 Snipe: ${p.title} — ${usd(p.projProfit)} projected profit`;
  const body =
    `${p.title}\n` +
    `${p.isAuction ? "Current bid" : "Price"}: ${usd(p.price)}  (${p.source})\n` +
    `Projected resale: ${usd(p.projResale)}\n` +
    `Projected profit: ${usd(p.projProfit)}  (${Math.round(p.projRoi * 100)}% ROI)\n` +
    `${p.url}`;

  if (p.email && process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: "Snipr <alerts@snipr.app>",
        to: process.env.ALERT_EMAIL!,
        subject,
        text: body,
      });
      await prisma.alert.create({
        data: { huntId: p.huntId, listingId: p.listingId, channel: "email" },
      });
    } catch (e) {
      console.error("email alert failed", e);
    }
  }

  if (p.sms && process.env.TWILIO_ACCOUNT_SID) {
    try {
      const client = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
      await client.messages.create({
        from: process.env.TWILIO_FROM,
        to: process.env.ALERT_PHONE!,
        body: `Snipe: ${p.title} ${usd(p.price)} → ${usd(p.projProfit)} profit\n${p.url}`,
      });
      await prisma.alert.create({
        data: { huntId: p.huntId, listingId: p.listingId, channel: "sms" },
      });
    } catch (e) {
      console.error("sms alert failed", e);
    }
  }

  await prisma.listing.update({
    where: { id: p.listingId },
    data: { alerted: true },
  });
}
