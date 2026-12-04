async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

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
    if (payload.model && payload.model.includes(":free")) {
      payload.model = "openrouter/free";
    }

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
    return res.status(response.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: { message: err.message } });
  }
}

module.exports = handler;
module.exports.default = handler;
    
