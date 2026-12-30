exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const { message, history, business } = JSON.parse(event.body || "{}");
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"\s]/g, "");
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server API key missing" }) };
  }

  // 1. PURE JAVASCRIPT DIGIT CHECK ON CURRENT MESSAGE
  const msgDigits = message.replace(/\+91/g, "").replace(/\D/g, "");
  if (msgDigits.length > 0 && msgDigits.length !== 10 && !/am|pm|o'clock|rs|rupees|₹|class|10th|12th|2bhk|3bhk/i.test(message)) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reply: `That looks like ${msgDigits.length} digits (${msgDigits}). Please share your exact 10-digit Indian mobile number so I can confirm your booking.`
      })
    };
  }

  // 2. FIND VERIFIED 10-DIGIT NUMBER IN CONVERSATION
  const allCallerMsgs = [...(history || []).filter(l => l.startsWith("Caller:")), `Caller: ${message}`];
  let verifiedPhone = "";
  for (let i = allCallerMsgs.length - 1; i >= 0; i--) {
    const d = allCallerMsgs[i].replace(/^Caller:\s*/i, "").replace(/\+91/g, "").replace(/\D/g, "");
    if (d.length === 10) {
      verifiedPhone = d;
      break;
    }
  }

  const recentChat = [...(history || []).slice(-8), `Caller: ${message}`].join("\n");

  const systemPrompt = `You are a polite AI Front-Desk Receptionist for "${business.name}" (${business.type}) in ${business.city}.
FACTS:
- Timings: ${business.timings}
- Services & Fees: ${business.services}
- Doctor/Owner: ${business.leadName}
- Verified 10-Digit Phone: ${verifiedPhone || "NOT YET PROVIDED"}

RULES:
1. Keep replies VERY SHORT (max 15 to 20 words, 1–2 short sentences, NO markdown, NO emojis) so voice audio never cuts off.
2. NEVER repeat a question already answered in Conversation.
3. Ask ONLY for the next missing item from: [Name, Verified 10-Digit Phone, Service, Preferred Time].
4. ${verifiedPhone ? `Once Name, Service, and Time are known, confirm briefly and append: [BOOKED|name=CallerName|phone=${verifiedPhone}|service=ServiceName|time=PreferredTime]` : "Ask for their 10-digit mobile number. Do NOT output [BOOKED] yet."}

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
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "How can I help you?";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply: reply.trim() })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
