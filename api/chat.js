module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "API Key missing in Vercel" });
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
      return res.status(200).json({ status: "WikiBook API Active" });
    }

    // পুরনো বন্ধ হয়ে যাওয়া মডেল নামগুলোকে অটোমেটিক সক্রিয় ফ্রি মডেলে রূপান্তর করা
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

    const text = await response.text();
    res.setHeader("Content-Type", "application/json");
    return res.status(response.status).send(text);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
        
