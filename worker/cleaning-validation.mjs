const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ZIP_PATTERN = /^\d{5}(?:-\d{4})?$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_SERVICES = new Set(["Recurring cleaning", "Deep cleaning", "Move-in / move-out", "Other"]);
const ALLOWED_FREQUENCIES = new Set(["", "One-time", "Weekly", "Every two weeks", "Monthly"]);
const ALLOWED_HOME_SIZES = new Set(["", "Studio / 1 bedroom", "2\u20133 bedrooms", "4+ bedrooms"]);

const clean = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export function validateLead(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Please submit a valid quote request." };
  }

  // Honeypot: real visitors never fill this hidden field.
  if (clean(input.website, 200)) return { bot: true };

  const requestId = clean(input.request_id, 36);
  if (!UUID_PATTERN.test(requestId)) {
    return { error: "Your request could not be verified. Please refresh the page and try again." };
  }

  const lead = {
    request_id: requestId.toLowerCase(),
    name: clean(input.name, 120),
    email: clean(input.email, 254).toLowerCase(),
    phone: clean(input.phone, 40),
    zip: clean(input.zip, 10),
    service: clean(input.service, 80),
    frequency: clean(input.frequency, 80),
    home_size: clean(input.home_size, 80),
    preferred_date: clean(input.preferred_date, 10),
    details: clean(input.details, 2000),
    consent: input.contact_consent === "yes"
  };

  if (!lead.name || !lead.email || !lead.zip || !lead.service || !lead.consent) {
    return { error: "Please complete the required fields and agree that the business may contact you about this request." };
  }
  if (lead.name.length < 2) return { error: "Please enter your full name." };
  if (!EMAIL_PATTERN.test(lead.email)) return { error: "Please enter a valid email address." };
  if (!ZIP_PATTERN.test(lead.zip)) return { error: "Please enter a valid 5-digit US ZIP code (or ZIP+4)." };
  if (lead.phone && !/^[+()\d.\s-]{7,40}$/.test(lead.phone)) {
    return { error: "Please check the phone number and try again." };
  }
  if (!ALLOWED_SERVICES.has(lead.service)) return { error: "Please choose one of the listed cleaning services." };
  if (!ALLOWED_FREQUENCIES.has(lead.frequency) || !ALLOWED_HOME_SIZES.has(lead.home_size)) {
    return { error: "Please choose a valid cleaning frequency and home size." };
  }
  if (lead.preferred_date) {
    const date = new Date(`${lead.preferred_date}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(lead.preferred_date) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== lead.preferred_date
    ) {
      return { error: "Please choose a valid preferred date." };
    }
  }

  return { lead };
}
