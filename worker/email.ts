/// <reference types="@cloudflare/workers-types" />

import type { Env } from "./shared";

// Transactional email for the website forms, sent through Resend.
// Each submission is saved to the database first, so a mail outage never loses a message.

const ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM = "Emmanuel Farm Baptist Church <info@efbcusa.com>";
const DEFAULT_TO = "chinley10@gmail.com";

type Mail = { to: string; subject: string; text: string; replyTo?: string };

function staffInbox(env: Env): string {
  return env.MAIL_TO || DEFAULT_TO;
}

function line(value: string | null | undefined, fallback = "Not given"): string {
  const text = (value ?? "").trim();
  return text || fallback;
}

function cleanSubject(value: string): string {
  return value.replace(/[\r\n]+/g, " ").slice(0, 160);
}

async function send(env: Env, mail: Mail): Promise<void> {
  if (!env.RESEND_API_KEY) return;
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: env.MAIL_FROM || DEFAULT_FROM,
        to: [mail.to],
        subject: cleanSubject(mail.subject),
        text: mail.text,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    if (!response.ok) console.error("Email delivery failed", response.status, await response.text());
  } catch (err) {
    console.error("Email delivery failed", err);
  }
}

export async function notifyContact(
  env: Env,
  message: { name: string; email: string; phone: string | null; text: string; submittedAt: string },
): Promise<void> {
  await send(env, {
    to: staffInbox(env),
    replyTo: message.email,
    subject: `Website message from ${message.name}`,
    text: [
      `Name: ${message.name}`,
      `Email: ${message.email}`,
      `Phone: ${line(message.phone)}`,
      `Received: ${message.submittedAt}`,
      "",
      message.text,
      "",
      "Reply to this email to answer them directly.",
    ].join("\n"),
  });
}

export async function acknowledgeContact(env: Env, message: { name: string; email: string }): Promise<void> {
  await send(env, {
    to: message.email,
    subject: "We received your message",
    text: [
      `Dear ${message.name},`,
      "",
      "Thank you for writing to Emmanuel Farm Baptist Church. Your message has reached us and someone from the church will reply soon.",
      "",
      "If your message is urgent, you can call the church office at (317) 853-0356.",
      "",
      "In Christ,",
      "Emmanuel Farm Baptist Church",
    ].join("\n"),
  });
}

export async function notifyMembership(
  env: Env,
  application: {
    fullName: string;
    email: string | null;
    homePhone: string;
    cellPhone: string | null;
    address: string;
    city: string;
    postalCode: string;
    dateOfBirth: string;
    maritalStatus: string;
    occupation: string;
    baptismDate: string | null;
    wishToBeBaptized: string | null;
    serveInterests: string;
    testimony: string;
    submittedAt: string;
  },
): Promise<void> {
  await send(env, {
    to: staffInbox(env),
    ...(application.email ? { replyTo: application.email } : {}),
    subject: `Membership application from ${application.fullName}`,
    text: [
      `Name: ${application.fullName}`,
      `Born: ${application.dateOfBirth}`,
      `Address: ${application.address}, ${application.city} ${application.postalCode}`,
      `Home phone: ${application.homePhone}`,
      `Cell phone: ${line(application.cellPhone)}`,
      `Email: ${line(application.email)}`,
      `Occupation: ${application.occupation}`,
      `Marital status: ${application.maritalStatus}`,
      `Baptized: ${line(application.baptismDate, application.wishToBeBaptized === "yes" ? "Wishes to be baptized" : "Not given")}`,
      `Ways to serve: ${application.serveInterests}`,
      `Submitted: ${application.submittedAt}`,
      "",
      "Testimony:",
      application.testimony,
      "",
      "The signed application is in the admin dashboard.",
    ].join("\n"),
  });
}

export async function acknowledgeMembership(env: Env, application: { fullName: string; email: string }): Promise<void> {
  await send(env, {
    to: application.email,
    subject: "We received your membership application",
    text: [
      `Dear ${application.fullName},`,
      "",
      "Thank you for asking to join the Emmanuel Farm Baptist Church family. Your application has been received, and a church leader will follow up with you soon.",
      "",
      "If you have not heard from us within a week, please call (317) 853-0356.",
      "",
      "In Christ,",
      "Emmanuel Farm Baptist Church",
    ].join("\n"),
  });
}

export async function notifyPrayerRequest(
  env: Env,
  request: { topic: string; text: string; name: string | null; submittedAt: string },
): Promise<void> {
  await send(env, {
    to: staffInbox(env),
    subject: `New prayer request — ${request.topic}`,
    text: [
      `Topic: ${request.topic}`,
      `From: ${line(request.name, "Anonymous")}`,
      `Received: ${request.submittedAt}`,
      "",
      request.text,
      "",
      "Review it in the admin dashboard to publish it on the prayer page.",
    ].join("\n"),
  });
}
