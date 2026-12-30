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
  let lastBadDigits = null;

  for (let i = callerLines.length - 1; i >= 0; i--) {
    const clean = callerLines[i].replace(/^Caller:\s*/i, "").replace(/\+91/g, "").replace(/\D/g, "");
    if (clean.length === 10) {
      validPhone = clean;
      break;
    } else if (clean.length > 0 && !lastBadDigits) {
      lastBadDigits = clean;
    }
  }

  let phoneRule = "PHONE STATUS: Not provided yet. Ask for their 10-digit mobile number.";
  if (validPhone) {
    phoneRule = `PHONE STATUS: VALID 10-DIGIT NUMBER CONFIRMED BY SYSTEM = ${validPhone}. NEVER say it has 9 digits! Accept ${validPhone} immediately and confirm the booking!`;
  } else if (lastBadDigits) {
    phoneRule = `PHONE STATUS: INVALID (${lastBadDigits} has ${lastBadDigits.length} digits). Tell the caller they entered ${lastBadDigits.length} digits and ask for all 10 digits. Do NOT output [BOOKED] yet.`;
  }

  const recentChat = [...(history || []).slice(-8), `Caller: ${message}`].join("\n");

  const systemPrompt = `You are a polite, sharp AI Front-Desk Receptionist for "${business.name}" (${business.type}) in ${business.city}.
BUSINESS FACTS:
- Timings: ${business.timings}
- Services & Fees: ${business.services}
- Doctor/Owner: ${business.leadName}

${phoneRule}

STRICT RULES:
1. NEVER repeat a question already answered in the Conversation.
2. Reply in 1–2 short spoken sentences (NO markdown, NO asterisks, NO emojis). Match caller's language (English or Hinglish).
3. Collect all 4 items: [Name, Verified 10-Digit Phone, Service, Preferred Time].
4. ${validPhone ? `Once Name, Service, and Time are known, confirm warmly and append: [BOOKED|name=CallerName|phone=${validPhone}|service=ServiceName|time=PreferredTime]` : "Do NOT confirm booking or output [BOOKED] yet."}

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
 
