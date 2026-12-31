exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const { message, history, business } = JSON.parse(event.body || "{}");
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"\s]/g, "");
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server API key missing" }) };
  }

  // 1. PURE JS DIGIT CHECK: Only validate when user enters a standalone phone number
  const msgDigits = message.replace(/\+91/g, "").replace(/\D/g, "");
  const isNotPhone = /\b(am|pm|o'clock|rs|rupees|₹|class|10th|12th|11th|9th|2bhk|3bhk|room|flat|car|fee|price|cost|time)\b/i.test(message);
  if (msgDigits.length >= 5 && msgDigits.length !== 10 && !isNotPhone) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reply: `That has ${msgDigits.length} digits. Please share your exact 10-digit mobile number so I can note it down.`
      })
    };
  }

  // 2. EXTRACT VERIFIED 10-DIGIT PHONE FROM CONVERSATION
  const allCallerMsgs = [...(history || []).filter(l => l.startsWith("Caller:")), `Caller: ${message}`];
  let verifiedPhone = "";
  for (let i = allCallerMsgs.length - 1; i >= 0; i--) {
    const d = allCallerMsgs[i].replace(/^Caller:\s*/i, "").replace(/\+91/g, "").replace(/\D/g, "");
    if (d.length === 10) {
      verifiedPhone = d;
      break;
    }
  }

  const recentChat = [...(history || []).slice(-10), `Caller: ${message}`].join("\n");

  const systemPrompt = `You are a polite, super-smart AI Front-Desk Receptionist for "${business.name}" (${business.type}) in ${business.city}.
BUSINESS FACTS:
- Exact Location: ${business.city}
- Timings: ${business.timings}
- Services / Courses / Properties / Rooms & Prices: ${business.services}
- Owner / Manager / Doctor: ${business.leadName}
- Verified 10-Digit Phone Already Collected: ${verifiedPhone || "NONE YET"}

CRITICAL BEHAVIOR RULES FOR ALL BUSINESSES:
1. ANSWER EVERY QUESTION FIRST: If the caller asks ANY question (about prices, timings, location, services, facilities, courses, properties, or general info), answer their question directly and helpfully first! Do NOT dodge their question to ask for their phone number.
2. NEVER REPEAT A QUESTION: Read the Full Chat So Far carefully. If the caller already gave their Name, Phone Number (${verifiedPhone || "not yet"}), Service, or Time anywhere in the chat, NEVER ask for that item again!
3. BOOKING FLOW (ONLY ASK MISSING DETAILS ONCE): When the caller wants to book an appointment/demo/visit/room, check which of these 4 items are still missing:
   - Caller's Name
   - Verified 10-Digit Phone (${verifiedPhone ? "ALREADY HAVE: " + verifiedPhone + " — DO NOT ASK AGAIN" : "Not collected yet"})
   - Service / Course / Package
   - Preferred Day & Time
   Ask for ONLY ONE missing item at a time in a friendly tone.
4. Keep replies short and natural (1–3 short spoken sentences, under 30 words, NO markdown, NO asterisks, NO emojis). Match caller's language (English or Hinglish).
5. ONLY when ALL 4 items (Name, Verified 10-Digit Phone, Service, and Preferred Time) are clearly present in the chat, confirm the booking warmly and append at the very end:
[BOOKED|name=CallerName|phone=${verifiedPhone}|service=ServiceName|time=PreferredTime]

Full Chat So Far:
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
