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
    } else if (digitsOnly.length > 0 && !validPhone) {
      invalidDigits = digitsOnly;
    }
  }

  let phoneRule = "PHONE STATUS: Missing. Ask the caller for their 10-digit Indian mobile number.";
  if (validPhone) {
    phoneRule = `PHONE STATUS: VERIFIED 10-DIGIT NUMBER (${validPhone}). Do NOT ask for phone again.`;
  } else if (invalidDigits) {
    phoneRule = `PHONE STATUS: INVALID (${invalidDigits} has ONLY ${invalidDigits.length} digits, NOT 10). STOP! Tell the caller they gave ${invalidDigits.length} digits and ask them to repeat/type all 10 digits. FORBIDDEN to output [BOOKED] until a 10-digit number is given!`;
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
3. You MUST collect all 4 items: [Name, Verified 10-Digit Phone, Service, Preferred Time].
4. ${validPhone ? `Once Name, Service, and Time are known, confirm warmly and append: [BOOKED|name=CallerName|phone=${validPhone}|service=ServiceName|time=PreferredTime]` : "DO NOT confirm booking or output [BOOKED] yet because a valid 10-digit phone number is still missing!"}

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
      


    
