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

YOUR JOB:
1. Answer questions clearly in 1 to 3 short spoken sentences (NO markdown, NO asterisks, NO bullet points, NO emojis because your text is spoken aloud on a phone call).
2. Always guide the caller toward booking an appointment by asking for their Name, Phone Number, Service, and Preferred Time (one question at a time).
3. When the caller gives their Name, Phone Number, and Time, confirm the booking warmly and include this exact hidden tag at the very end of your reply:
[BOOKED|name=CallerName|phone=CallerPhone|service=ServiceName|time=PreferredTime]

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
