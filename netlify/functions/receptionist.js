<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI Desk 24/7 — AI Voice & Chat Receptionist</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; padding-bottom: 40px; }
    .topbar { background: #1e293b; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; }
    .topbar h1 { margin: 0; font-size: 16px; color: #38bdf8; }
    .nav-btns button { background: #334155; color: #fff; border: none; padding: 7px 11px; border-radius: 8px; font-size: 12px; font-weight: 700; cursor: pointer; margin-left: 5px; }
    .nav-btns button.active { background: #16a34a; }
    .container { max-width: 560px; margin: 18px auto; padding: 0 14px; }
    .view { display: none; }
    .view.active { display: block; }
    .phone-card { background: linear-gradient(180deg, #1e293b, #0f172a); border: 1px solid #334155; border-radius: 24px; padding: 22px; text-align: center; box-shadow: 0 12px 32px rgba(0,0,0,0.4); }
    .badge { display: inline-block; background: rgba(22,163,74,0.2); color: #4ade80; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .avatar { width: 72px; height: 72px; border-radius: 50%; background: linear-gradient(135deg, #16a34a, #0ea5e9); margin: 12px auto; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 800; box-shadow: 0 0 0 8px rgba(22,163,74,0.15); }
    .timer { font-size: 13px; color: #94a3b8; font-weight: 700; margin: 6px 0 12px; }
    .call-btn { background: #16a34a; color: #fff; border: none; padding: 13px 22px; border-radius: 999px; font-size: 15px; font-weight: 800; cursor: pointer; width: 100%; box-shadow: 0 6px 20px rgba(22,163,74,0.35); }
    .call-btn.end { background: #dc2626; box-shadow: 0 6px 20px rgba(220,38,38,0.35); }
    .call-btn.blue { background: #0284c7; box-shadow: none; border-radius: 12px; margin-top: 10px; }
    .transcript { background: #020617; border: 1px solid #1e293b; border-radius: 16px; height: 220px; overflow-y: auto; padding: 12px; margin-top: 14px; text-align: left; display: flex; flex-direction: column; gap: 8px; }
    .bubble { padding: 9px 13px; border-radius: 12px; font-size: 13px; line-height: 1.45; max-width: 85%; }
    .bubble.ai { background: #1e293b; color: #e2e8f0; align-self: flex-start; }
    .bubble.user { background: #0284c7; color: #fff; align-self: flex-end; }
    .chat-row { display: flex; gap: 8px; margin-top: 10px; }
    .chat-row input, .form-box input, .form-box textarea { width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #334155; background: #1e293b; color: #fff; font-size: 14px; }
    .chat-row button { background: #0ea5e9; color: #fff; border: none; padding: 10px 16px; border-radius: 10px; font-weight: 700; cursor: pointer; }
    .preset-grid { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
    .preset-btn { background: #334155; color: #e2e8f0; border: 1px solid #475569; padding: 7px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .lead-card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 14px; margin-top: 10px; }
    .report-box { background: linear-gradient(135deg, #1e293b, #0f172a); border: 1px solid #0284c7; border-radius: 14px; padding: 14px; margin-bottom: 14px; }
    .wa-btn { display: inline-block; background: #16a34a; color: #fff; padding: 7px 11px; border-radius: 8px; font-size: 12px; font-weight: 700; margin-top: 8px; margin-right: 6px; cursor: pointer; border: none; }
    .wa-btn.followup { background: #0284c7; }
    label { display: block; font-size: 12px; color: #94a3b8; margin: 10px 0 4px; font-weight: 700; }
  </style>
</head>
<body>

<div class="topbar">
  <h1 id="brandHeader">AI Desk 24/7</h1>
  <div class="nav-btns">
    <button id="btnCaller" class="active" onclick="showView('caller')">Call AI</button>
    <button id="btnDash" onclick="showView('dash')">Leads (<span id="leadCount">0</span>)</button>
    <button id="btnSetup" onclick="showView('setup')">Client Setup</button>
  </div>
</div>

<div class="container">
  <div id="view-caller" class="view active">
    <div class="phone-card">
      <span class="badge" id="dispCategory">HOSPITAL & CLINIC</span>
      <div class="avatar">AI</div>
      <h2 id="dispBizName" style="margin:4px 0;">Doon Care Clinic</h2>
      <p id="dispBizSub" style="margin:0; font-size:13px; color:#94a3b8;">Doiwala, Dehradun • Mon–Sat 9 AM – 8 PM</p>
      <div class="timer" id="callStatus">Ready for Free Internet Voice Call</div>
      <button id="callToggleBtn" class="call-btn" onclick="toggleCall()">Tap to Call AI Receptionist</button>
      <div class="transcript" id="transcript"></div>
      <div class="chat-row">
        <input type="text" id="textInput" placeholder="Or type enquiry / book slot..." onkeydown="if(event.key==='Enter') sendChat()" />
        <button onclick="sendChat()">Send</button>
      </div>
    </div>
  </div>

  <div id="view-dash" class="view">
    <div class="report-box">
      <div style="font-size:12px; color:#38bdf8; font-weight:800;">TODAY'S SALES & ENQUIRY REPORT</div>
      <div id="dailyStats" style="font-size:15px; font-weight:700; margin:6px 0;">0 Enquiries • 0 Confirmed Bookings</div>
      <button class="wa-btn" onclick="sendDailyReport()">Send Daily Report on WhatsApp</button>
    </div>
    <h2 style="margin:0 0 6px;">Booked Appointments & Follow-Ups</h2>
    <div id="leadsList"></div>
  </div>

  <div id="view-setup" class="view form-box">
    <h2 style="margin:0 0 6px;">Create Custom Link for Paying Client</h2>
    <p style="margin:0 0 10px; font-size:13px; color:#94a3b8;">Pick a preset or enter the paying doctor/owner's exact details, then copy their personal Magic Link!</p>
    <div class="preset-grid">
      <button class="preset-btn" onclick="applyPreset('clinic')">Hospital / Clinic</button>
      <button class="preset-btn" onclick="applyPreset('coaching')">Coaching</button>
      <button class="preset-btn" onclick="applyPreset('salon')">Salon & Spa</button>
      <button class="preset-btn" onclick="applyPreset('realestate')">Real Estate</button>
      <button class="preset-btn" onclick="applyPreset('hotel')">Hotel</button>
      <button class="preset-btn" onclick="applyPreset('car')">Car Showroom</button>
    </div>

    <label>Business / Clinic Name</label>
    <input id="inName" />
    <label>Business Category</label>
    <input id="inType" />
    <label>City / Address</label>
    <input id="inCity" />
    <label>Paying Doctor / Owner Name</label>
    <input id="inLead" />
    <label>Opening Timings</label>
    <input id="inTimings" />
    <label>Services, Courses & Fees</label>
    <textarea id="inServices" rows="3"></textarea>
    <button class="call-btn" style="margin-top:14px;" onclick="saveBusiness()">Save & Preview Now</button>
    <button class="call-btn blue" onclick="copyClientLink()">Copy Permanent Client Link for This Owner</button>
    <div id="linkMsg" style="font-size:12px; color:#4ade80; margin-top:8px; word-break:break-all;"></div>
  </div>
</div>

<script>
  const PRESETS = {
    clinic: { name: "Doon Care Clinic", type: "Hospital & Clinic", city: "Doiwala, Dehradun", leadName: "Dr. Sharma", timings: "Mon to Sat, 9 AM to 8 PM", services: "General OPD ₹300, Dental Checkup ₹300, Blood Test ₹999" },
    coaching: { name: "Apex Scholars Coaching", type: "Coaching Institute", city: "Dehradun", leadName: "Mr. Rawat", timings: "Mon to Sat, 8 AM to 7 PM", services: "Class 10 Crash Course ₹1,999/mo, Class 12 PCM/PCB ₹2,499/mo, Free Demo Class" },
    salon: { name: "GlowStudio Salon & Spa", type: "Salon & Beauty Studio", city: "Rajpur Road, Dehradun", leadName: "Riya", timings: "All Days, 10 AM to 8:30 PM", services: "Haircut ₹399, Facial ₹999, Keratin ₹2,999, Bridal Makeup ₹8,999" },
    realestate: { name: "Himalaya Heights Properties", type: "Real Estate Agency", city: "Doiwala & Dehradun", leadName: "Mr. Joshi", timings: "All Days, 9:30 AM to 7 PM", services: "2BHK Flats ₹38 Lakh+, Residential Plots ₹22,000/sq yd, Free Site Visit" },
    hotel: { name: "PineView Boutique Hotel", type: "Hotel & Stay", city: "Dehradun–Rishikesh Road", leadName: "Front Desk", timings: "24 Hours Check-in", services: "Deluxe Room ₹2,499/night, Family Suite ₹4,299/night" },
    car: { name: "Uttarakhand Auto Hub", type: "Car Dealership", city: "Haridwar Road, Dehradun", leadName: "Sales Team", timings: "Mon to Sun, 9:30 AM to 7 PM", services: "Free Home Test Drive, New Car Booking, Periodic Service ₹2,999" }
  };

  const params = new URLSearchParams(window.location.search);
  let business = JSON.parse(localStorage.getItem("ai_desk_biz") || "null") || PRESETS.clinic;

  if (params.get("name")) {
    business = {
      name: params.get("name"),
      type: params.get("type") || "Business",
      city: params.get("city") || "India",
      leadName: params.get("doctor") || "Owner",
      timings: params.get("timings") || "Mon to Sat, 9 AM to 8 PM",
      services: params.get("services") || "Standard Consultation & Services"
    };
    document.getElementById("btnSetup").style.display = "none";
  }

  let leads = JSON.parse(localStorage.getItem("ai_desk_leads") || "[]");
  let history = [];
  let enquiriesCount = 0;
  let inCall = false;
  let seconds = 0;
  let timerInt = null;

  function applyPreset(key) {
    business = { ...PRESETS[key] };
    localStorage.setItem("ai_desk_biz", JSON.stringify(business));
    history = [];
    document.getElementById("transcript").innerHTML = "";
    renderBusiness();
  }

  function renderBusiness() {
    document.getElementById("brandHeader").textContent = business.name;
    document.getElementById("dispCategory").textContent = business.type.toUpperCase();
