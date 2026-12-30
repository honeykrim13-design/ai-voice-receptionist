
exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const { message, history, business } = JSON.parse(event.body || "{}");
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"\s]/g, "");
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server API key missing" }) };
  }

  const callerLines = [...(history || []).filter(l => l.startsWith("Caller:")), `Caller: ${message}`];
  let validPhone = null;
  let invalidDigits = null;

  for (const line of callerLines) {
    const digitsOnly = line.replace(/\+91/g, "").replace(/\D/g, "");
    if (digitsOnly.length === 10) {
      validPhone = digitsOnly;
    } else if (digitsOnly.length >= 6 && !validPhone) {
      invalidDigits = digitsOnly;
    }
  }

  let phoneStatus = "STATUS: Caller has NOT given a phone number yet. Ask for their 10-digit mobile number.";
  if (validPhone) {
    phoneStatus = `STATUS: Caller ALREADY gave a VALID 10-digit mobile number (${validPhone}). DO NOT ask for their phone number again!`;
  } else if (invalidDigits) {
    phoneStatus = `STATUS: Caller typed ${invalidDigits} (${invalidDigits.length} digits). Politely say that is ${invalidDigits.length} digits and ask for a 10-digit mobile number.`;
  }

  const recentChat = [...(history || []).slice(-8), `Caller: ${message}`].join("\n");

  const systemPrompt = `You are a helpful AI Front-Desk Receptionist for "${business.name}" (${business.type}) in ${business.city}.
BUSINESS FACTS:
- Timings: ${business.timings}
- Services & Fees: ${business.services}
- Doctor/Owner: ${business.leadName}

${phoneStatus}

CRITICAL RULES:
1. Read the Conversation below carefully. NEVER repeat a question the caller already answered!
2. Keep replies to 1–2 short spoken sentences (NO markdown, NO asterisks, NO emojis). Match caller's language (English or Hinglish).
3. Check what is still missing out of: [Name, Valid 10-digit Phone, Service, Preferred Time]. Ask ONLY for the next single missing detail.
4. Once all 4 details are present in the Conversation (and Phone is VALID 10 digits), confirm the booking immediately and end your message with:
[BOOKED|name=CallerName|phone=${validPhone || "10DigitPhone"}|service=ServiceName|time=PreferredTime]

Conversation:
${recentChat}
Receptionist:`;

  const base = ["https://generativelanguage", ".", "googleapis", ".", "com"].join("");
  const endpoint = `${base}/v1beta/models/gemini-3.5-flash-lite:generateContent`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: systemPrompt }] }] })
    });
    const data = await res.json();
    if (!res.ok) {
      return { statusCode: res.status, body: JSON.stringify({ error: data.error?.message || "API error" }) };
    }
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "How else can I help you?";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply: reply.trim() })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
  
