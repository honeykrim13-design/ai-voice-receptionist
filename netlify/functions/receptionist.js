exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const { message, history, business } = JSON.parse(event.body || "{}");
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"\s]/g, "");
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server API key missing" }) };
  }

  // 1. PURE JS CHECK: If user typed/spoke digits that aren't 10 digits (and aren't time/price/class)
  const msgDigits = message.replace(/\+91/g, "").replace(/\D/g, "");
  const isTimeOrClass = /\b(am|pm|o'clock|rs|rupees|₹|class|10th|12th|11th|9th|2bhk|3bhk)\b/i.test(message);
  if (msgDigits.length >= 4 && msgDigits.length !== 10 && !isTimeOrClass) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reply: `That has ${msgDigits.length} digits. Please share your exact 10-digit mobile number to continue.`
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

  // 3. EXTRACT THE LAST QUESTION THE RECEPTIONIST ASKED SO IT NEVER REPEATS IT
  const aiMsgs = (history || []).filter(l => l.startsWith("Receptionist:"));
  const lastAiQuestion = aiMsgs.length ? aiMsgs[aiMsgs.length - 1] : "Receptionist: How can I help you?";
  const recentChat = [...(history || []).slice(-10), `Caller: ${message}`].join("\n");

  const systemPrompt = `You are a smart, friendly AI Front-Desk Receptionist for "${business.name}" (${business.type}) in ${business.city}.
BUSINESS FACTS:
- Timings: ${business.timings}
- Services / Courses / Offers & Fees: ${business.services}
- Owner / Manager / Doctor: ${business.leadName}
- Verified 10-Digit Mobile Number: ${verifiedPhone || "MISSING"}

CONTEXT:
- Your previous message was: "${lastAiQuestion}"
- The caller just replied: "${message}"

STRICT ANTI-REPEAT & BOOKING RULES:
1. Acknowledge what the caller just answered in 3–5 words, then IMMEDIATELY move to the NEXT step. NEVER ask the same question twice!
2. Keep your whole reply under 20 words (1–2 short spoken sentences, NO markdown, NO asterisks, NO emojis).
3. To book an appointment/demo/visit, collect these 4 items one by one:
   Step A: Service / Course / Package they want
   Step B: Preferred Day & Time
   Step C: Caller's Full Name
   Step D: Verified 10-Digit Mobile Number (${verifiedPhone ? "ALREADY COLLECTED: " + verifiedPhone + " - DO NOT ASK AGAIN!" : "STILL MISSING - ASK NOW!"})
4. ONLY when ALL 4 items (Service/Course, Day & Time, Name, AND Verified 10-Digit Phone) are present in the chat below, confirm the booking warmly and append at the very end:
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
