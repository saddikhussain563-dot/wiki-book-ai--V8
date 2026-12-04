async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: { message: "Vercel-এ OPENROUTER_API_KEY সেভ করা নেই!" } });
  }

  try {
    let rawBody = "";
    if (req.body && typeof req.body === "object" && Object.keys(req.body).length > 0) {
      rawBody = JSON.stringify(req.body);
    } else if (typeof req.body === "string" && req.body.length > 0) {
      rawBody = req.body;
    } else {
      for await (const chunk of req) {
        rawBody += chunk;
      }
    }

    if (!rawBody) {
      return res.status(200).json({ status: "WikiBook API 100% Active" });
    }

    let payload = JSON.parse(rawBody);
    
    // সব system মেসেজকে user মেসেজে রূপান্তর (ফ্রি মডেলের জন্য জরুরি)
    if (Array.isArray(payload.messages)) {
      const sys = payload.messages.filter(m => m.role === "system").map(m => m.content).join("\n");
      const others = payload.messages.filter(m => m.role !== "system");
      if (sys && others.length > 0) {
        others[0].content = `Instructions:\n${sys}\n\nTask:\n${others[0].content}`;
      }
      payload.messages = others;
    }

    payload.model = "openrouter/free";
    delete payload.reasoning;
    payload.max_tokens = 2500;

    const response = await fetch("https://openrouter.ai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": "https://vercel.app",
        "X-Title": "WikiBook AI V8 Pro",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    const msg = data?.choices?.[0]?.message;

    // যদি content খালি থাকে, তবে আসল রেসপন্সটি এরর হিসেবে দেখানো যাতে কারণ বোঝা যায়
    if (!msg || !msg.content) {
      const rawDebug = JSON.stringify(data).slice(0, 250);
      return res.status(502).json({ error: { message: "OpenRouter Raw: " + rawDebug } });
    }

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: { message: err.message } });
  }
}

module.exports = handler;
module.exports.default = handler;
      
