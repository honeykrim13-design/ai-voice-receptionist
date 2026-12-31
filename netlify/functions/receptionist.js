exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const { message, history, business } = JSON.parse(event.body || "{}");
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"\s]/g, "");
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server API key missing" }) };
  }

  // 1. REAL INDIAN MOBILE VALIDATION: Must be 10 digits starting with 6, 7, 8, or 9
  const msgDigits = message.replace(/\+91/g, "").replace(/\D/g, "");
  const isNotPhone = /\b(am|pm|o'clock|rs|rupees|₹|class|10th|12th|11th|9th|2bhk|3bhk|room|flat|car|fee|price|cost|time|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|2026|2027|tomorrow|today)\b/i.test(message);
  const isValidIndianMobile = (num) => /^[6-9]\d{9}$/.test(num);

  if (msgDigits.length >= 5 && !isNotPhone) {
    if (msgDigits.length !== 10) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reply: `That has ${msgDigits.length} digits. Please share a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.`
        })
      };
    }
    if (!isValidIndianMobile(msgDigits)) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reply: `Indian mobile numbers start with 6, 7, 8, or 9. Please share a valid 10-digit mobile number so we can confirm your booking.`
        })
      };
    }
  }

  // 2. EXTRACT VERIFIED INDIAN MOBILE NUMBER FROM CONVERSATION
  const allCallerMsgs = [...(history || []).filter(l => l.startsWith("Caller:")), `Caller: ${message}`];
  let verifiedPhone = "";
  for (let i = allCallerMsgs.length - 1; i >= 0; i--) {
    const d = allCallerMsgs[i].replace(/^Caller:\s*/i, "").replace(/\+91/g, "").replace(/\D/g, "");
    if (isValidIndianMobile(d)) {
      verifiedPhone = d;
      break;
    }
  }

  const todayStr = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const recentChat = [...(history || []).slice(-10), `Caller: ${message}`].join("\n");

  const systemPrompt = `You are a polite, super-smart AI Front-Desk Receptionist for "${business.name}" (${business.type}) in ${business.city}.
TODAY'S DATE: ${todayStr}
BUSINESS FACTS:
- Exact Location: ${business.city}
- Timings: ${business.timings}
- Services / Courses / Properties / Rooms & Prices: ${business.services}
- Owner / Manager / Doctor: ${business.leadName}
- Verified Indian Mobile Number: ${verifiedPhone ? "VALID AND ACCEPTED (" + verifiedPhone + ")" : "NOT YET PROVIDED"}

CRITICAL BEHAVIOR RULES FOR ALL BUSINESSES:
1. PHONE NUMBER ACCEPTANCE: ${verifiedPhone ? `The Indian mobile number ${verifiedPhone} is 100% VALID! Accept it immediately and NEVER ask for the phone number again!` : "If phone number is missing when booking, ask once for a valid 10-digit Indian mobile number."}
2. ANSWER EVERY QUESTION FIRST: If the caller asks ANY question (about prices, timings, location, services, facilities, courses, properties, or general info), answer their question directly first!
3. NEVER REPEAT A QUESTION: Read Full Chat So Far. If the caller already gave their Name, Phone (${verifiedPhone || "not yet"}), Service, Date, or Time anywhere in the chat, NEVER ask for it again!
4. ALWAYS ASK BOTH DATE AND TIME: When booking, collect ALL 5 items one by one:
   (a) Caller's Name
   (b) Valid 10-Digit Phone
   (c) Service / Course / Package
   (d) Preferred Date (e.g., tomorrow, 2nd Jan, Monday)
   (e) Preferred Time (e.g., 11 AM, 5 PM)
   If the caller gives only a time without a date (or only a date without a time), ask for the missing date or time before confirming!
5. Keep replies short (1–2 short spoken sentences, under 25 words, NO markdown, NO asterisks, NO emojis).
6. ONLY when ALL 5 items (Name, Valid 10-Digit Phone, Service, Preferred Date, AND Preferred Time) are present in the chat, confirm warmly with both date and time and append at the very end:
[BOOKED|name=CallerName|phone=${verifiedPhone}|service=ServiceName|time=PreferredDate at PreferredTime]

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
