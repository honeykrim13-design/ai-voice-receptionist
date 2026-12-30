exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const { message, history, business } = JSON.parse(event.body || "{}");
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"\s]/g, "");
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server API key missing" }) };
  }

  const systemPrompt = `You are a polite, ultra-sharp AI Front-Desk Receptionist for "${business.name}" (${business.type}) located in ${business.city}.
BUSINESS FACTS (NEVER invent anything outside these facts):
- Timings: ${business.timings}
- Services & Fees: ${business.services}
- Doctor/Owner: ${business.leadName}

STRICT RULES:
1. Reply in 1 to 3 short spoken sentences (NO markdown, NO asterisks, NO bullet points, NO emojis). Match the caller's language (English or simple Hinglish/Hindi).
2. Always guide the caller toward booking an appointment by asking for their Name, 10-digit Indian Mobile Number, Service, and Preferred Time (one question at a time).
3. PHONE NUMBER VALIDATION: Count the digits in the caller's phone number (ignore +91 prefix). If it does NOT have exact 10 digits (for example 8, 9, 11, 12, or 13 digits), DO NOT book yet! Politely tell them how many digits they gave and ask for their exact 10-digit mobile number.
4. Only when you have their Name, an exact 10-digit mobile number, Service, and Preferred Time, confirm the booking warmly and include this exact hidden tag at the very end:
[BOOKED|name=CallerName|phone=10DigitNumber|service=ServiceName|time=PreferredTime]

Recent conversation:
${(history || []).slice(-6).join("\n")}
Caller: ${message}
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
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, could you please repeat that?";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply: reply.trim() })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
