import { randomUUID } from "node:crypto";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const zipPattern = /^\d{5}(?:-\d{4})?$/;
const allowedServices = new Set(["Recurring cleaning", "Deep cleaning", "Move-in / move-out", "Other"]);
const allowedFrequencies = new Set(["", "One-time", "Weekly", "Every two weeks", "Monthly"]);
const allowedHomeSizes = new Set(["", "Studio / 1 bedroom", "2–3 bedrooms", "4+ bedrooms"]);

function clean(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export default async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  const webhookUrl = Netlify.env.get("CLEANING_MAKE_WEBHOOK_URL");
  if (!webhookUrl) return Response.json({ error: "Lead intake is not configured. Please contact the business directly." }, { status: 503 });

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 16384) return Response.json({ error: "Your request is too large. Please shorten the additional details." }, { status: 413 });

  let input;
  try { input = await request.json(); }
  catch { return Response.json({ error: "We couldn't read your request. Please refresh the page and try again." }, { status: 400 }); }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return Response.json({ error: "Please submit a valid quote request." }, { status: 400 });
  }
  if (clean(input.website, 200)) return Response.json({ ok: true });

  const name = clean(input.name, 120);
  const email = clean(input.email, 254).toLowerCase();
  const phone = clean(input.phone, 40);
  const zip = clean(input.zip, 10);
  const service = clean(input.service, 80);
  const frequency = clean(input.frequency, 80);
  const homeSize = clean(input.home_size, 80);
  const preferredDate = clean(input.preferred_date, 10);
  const details = clean(input.details, 2000);
  const consent = input.contact_consent === "yes";

  if (!name || !email || !zip || !service || !consent) {
    return Response.json({ error: "Please complete the required fields and agree that the business may contact you about this request." }, { status: 400 });
  }
  if (name.length < 2) return Response.json({ error: "Please enter your full name." }, { status: 400 });
  if (!emailPattern.test(email)) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (!zipPattern.test(zip)) return Response.json({ error: "Please enter a valid 5-digit US ZIP code (or ZIP+4)." }, { status: 400 });
  if (phone && !/^[+()\d.\s-]{7,40}$/.test(phone)) return Response.json({ error: "Please check the phone number and try again." }, { status: 400 });
  if (!allowedServices.has(service)) return Response.json({ error: "Please choose one of the listed cleaning services." }, { status: 400 });
  if (!allowedFrequencies.has(frequency) || !allowedHomeSizes.has(homeSize)) {
    return Response.json({ error: "Please choose a valid cleaning frequency and home size." }, { status: 400 });
  }
  if (preferredDate && (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || Number.isNaN(Date.parse(preferredDate)))) {
    return Response.json({ error: "Please choose a valid preferred date." }, { status: 400 });
  }

  const uidPrefix = (Netlify.env.get("LEAD_UID_PREFIX") || "CLN").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "CLN";
  const receivedDate = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const lead = {
    lead_uid: `${uidPrefix}-${receivedDate}-${randomUUID().slice(0, 8).toUpperCase()}`,
    name, email, phone, zip, service, frequency,
    home_size: homeSize, preferred_date: preferredDate, details, consent
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const upstream = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead),
      signal: controller.signal
    });
    if (!upstream.ok) {
      console.error("Cleaning lead webhook returned non-success status", upstream.status);
      return Response.json({ error: "We couldn't send your request right now. Please try again in a moment or contact the business directly." }, { status: 502 });
    }
    return Response.json({ ok: true, lead_uid: lead.lead_uid });
  } catch (error) {
    console.error("Cleaning lead delivery failed", error?.name || "UnknownError");
    return Response.json({ error: error?.name === "AbortError" ? "The request timed out. Please try again." : "We couldn't send your request right now. Please try again in a moment or contact the business directly." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
};

export const config = {
  path: "/.netlify/functions/cleaning-lead",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip"], windowSize: 60, windowLimit: 10 }
};
