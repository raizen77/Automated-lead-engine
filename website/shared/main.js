(() => {
  const config = window.LEAD_ENGINE_CONFIG || {};
  const pendingRequestKey = "lead-engine:cleaning:pending-request-id";
  let volatileRequestId = null;

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element && value) element.textContent = value;
  };

  setText("business-name", config.name);
  setText("footer-name", config.name);
  setText("business-phone", config.phone);
  setText("business-email", config.email);

  const phoneLink = document.getElementById("phone-link");
  if (phoneLink && config.phone) {
    phoneLink.href = `tel:${config.phone.replace(/[^+\\d]/g, "")}`;
  }

  const emailLink = document.getElementById("email-link");
  if (emailLink && config.email) emailLink.href = `mailto:${config.email}`;

  const form = document.getElementById("lead-form");
  if (!form) return;

  const getRequestId = () => {
    try {
      let requestId = localStorage.getItem(pendingRequestKey);
      if (!requestId) {
        requestId = volatileRequestId || crypto.randomUUID();
        volatileRequestId = requestId;
        localStorage.setItem(pendingRequestKey, requestId);
      }
      return requestId;
    } catch {
      volatileRequestId ||= crypto.randomUUID();
      return volatileRequestId;
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const notice = document.getElementById("form-notice");
    const submitButton = form.querySelector('button[type="submit"]');

    if (!config.formEndpoint) {
      notice.textContent = "Demo only: no information was sent or stored. Connect an approved form endpoint before publishing.";
      return;
    }

    const data = Object.fromEntries(new FormData(form).entries());
    data.request_id = getRequestId();

    submitButton.disabled = true;
    submitButton.setAttribute("aria-busy", "true");
    notice.textContent = "Sending your request…";

    try {
      const response = await fetch(config.formEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        let message = "We couldn’t send your request. Please check your details and try again.";
        try {
          const result = await response.json();
          if (result?.error) message = result.error;
        } catch {
          // Keep the safe fallback message when the response is not JSON.
        }
        throw new Error(message);
      }

      form.reset();
      volatileRequestId = null;
      try {
        localStorage.removeItem(pendingRequestKey);
      } catch {
        // Storage may be unavailable; the form still succeeded.
      }
      notice.textContent = config.successMessage ||
        "Thanks. Your request has been received; the business will follow up to confirm details.";
    } catch (error) {
      notice.textContent = error.message ||
        "We couldn’t send your request. Please contact the business using the details on this page.";
    } finally {
      submitButton.disabled = false;
      submitButton.removeAttribute("aria-busy");
    }
  });
})();
