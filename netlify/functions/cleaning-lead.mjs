import { randomUUID } from "node:crypto";

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const webhookUrl = Netlify.env.get("CLEANING_MAKE_WEBHOOK_URL");
  if (!webhookUrl) {
    return Response.json({ error: "Lead intake is not configured" }, { status: 503 });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const name = String(input.name || "").trim();
  const email = String(input.email || "").trim();
  const phone = String(input.phone || "").trim();
  const zip = String(input.zip || "").trim();
  const service = String(input.service || "").trim();
  const consent = input.contact_consent === "yes";

  if (!name || !email || !zip || !service || !consent) {
    return Response.json({ error: "Please complete the required fields and consent." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{5}(?:-\d{4})?$/.test(zip)) {
    return Response.json({ error: "Please enter a valid email and US ZIP code." }, { status: 400 });
  }

  const uidPrefix = (Netlify.env.get("LEAD_UID_PREFIX") || "CLN").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "CLN";
  const receivedDate = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const lead = {
    lead_uid: `${uidPrefix}-${receivedDate}-${randomUUID().slice(0, 8).toUpperCase()}`,
    name: name.slice(0, 120),
    email: email.slice(0, 254),
    phone: phone.slice(0, 40),
    zip,
    service: service.slice(0, 80),
    frequency: String(input.frequency || "").slice(0, 80),
    home_size: String(input.home_size || "").slice(0, 80),
    preferred_date: String(input.preferred_date || "").slice(0, 40),
    details: String(input.details || "").slice(0, 2000),
    consent
  };

  try {
    const upstream = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead)
    });
    if (!upstream.ok) {
      return Response.json({ error: "Lead delivery failed. Please try again." }, { status: 502 });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Lead delivery failed. Please try again." }, { status: 502 });
  }
};
