import { validateLead } from "../shared/cleaning-validation.mjs";

const json = (body, status = 200) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store" }
});

const readBodyLimited = async (request, maxBytes) => {
  const reader = request.body?.getReader();
  if (!reader) return { text: "" };

  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { tooLarge: true };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(bytes) };
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname !== "/api/cleaning-lead") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const contentType = request.headers.get("content-type") || "";
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      return json({ error: "Please submit your request using the website form." }, 415);
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 16384) {
      return json({ error: "Your request is too large. Please shorten the additional details." }, 413);
    }

    let input;
    try {
      const body = await readBodyLimited(request, 16384);
      if (body.tooLarge) {
        return json({ error: "Your request is too large. Please shorten the additional details." }, 413);
      }
      input = JSON.parse(body.text);
    } catch {
      return json({ error: "We couldn't read your request. Please refresh the page and try again." }, 400);
    }

    const result = validateLead(input);
    if (result.bot) return json({ ok: true });
    if (result.error) return json({ error: result.error }, 400);

    // Intake is opt-in per environment. Preview and production stay closed
    // until the matching Make webhook is active and acceptance-tested.
    if (env.LEAD_INTAKE_ENABLED !== "true") {
      return json({
        error: "Online requests are temporarily unavailable. Please contact the business directly."
      }, 503);
    }

    const webhookUrl = env.CLEANING_MAKE_WEBHOOK_URL;
    if (!webhookUrl) {
      return json({ error: "Lead intake is not configured. Please contact the business directly." }, 503);
    }

    if (!env.LEAD_RATE_LIMITER || typeof env.LEAD_RATE_LIMITER.limit !== "function") {
      console.error("Cleaning lead rate limiter binding is missing");
      return json({ error: "Online requests are temporarily unavailable. Please contact the business directly." }, 503);
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    try {
      const { success } = await env.LEAD_RATE_LIMITER.limit({ key: ip });
      if (!success) {
        return Response.json(
          { error: "Too many requests. Please wait a minute and try again." },
          { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }
        );
      }
    } catch (error) {
      console.error("Cleaning lead rate limiter unavailable", error?.name || "UnknownError");
      return json({ error: "Online requests are temporarily unavailable. Please contact the business directly." }, 503);
    }

    const prefix = (env.LEAD_UID_PREFIX || "CLN")
      .toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "CLN";
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const lead = {
      lead_uid: `${prefix}-${date}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      ...result.lead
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
        return json({ error: "We couldn't send your request right now. Please try again in a moment or contact the business directly." }, 502);
      }

      let acknowledgement;
      try {
        acknowledgement = await upstream.json();
      } catch {
        acknowledgement = null;
      }

      // A generic Make "Accepted" response only confirms queueing. Require an
      // explicit response from the completed Make path before telling the
      // customer the lead was saved.
      if (
        !acknowledgement ||
        acknowledgement.ok !== true ||
        (acknowledgement.created !== true &&
          acknowledgement.duplicate !== true &&
          acknowledgement.completed !== true)
      ) {
        console.error("Cleaning lead webhook did not confirm processing completion");
        return json({
          error: "We couldn't confirm your request was saved. Please retry; your request ID is preserved."
        }, 502);
      }

      if (acknowledgement.duplicate === true) {
        return json({ ok: true, duplicate: true });
      }
      return json({ ok: true, lead_uid: lead.lead_uid });
    } catch (error) {
      console.error("Cleaning lead delivery failed", error?.name || "UnknownError");
      return json({
        error: error?.name === "AbortError"
          ? "The request timed out. Please try again."
          : "We couldn't send your request right now. Please try again in a moment or contact the business directly."
      }, 502);
    } finally {
      clearTimeout(timeout);
    }
  }
};
