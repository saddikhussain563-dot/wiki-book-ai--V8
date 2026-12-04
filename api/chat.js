module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: { message: "API Key missing in Vercel" } });
  }

  try {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
    }

    if (!raw) {
      return res.status(200).json({ status: "OK" });
    }

    const body = JSON.parse(raw);
    if (Array.isArray(body.messages)) {
      const sys = body.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
      const usr = body.messages.filter((m) => m.role !== "system");
      if (sys && usr.length > 0) {
        usr[0].content = sys + "\n\n" + usr[0].content;
      }
      body.messages = usr;
    }

    body.model = "google/gemma-3-27b-it:free";
    body.max_tokens = 1500;

    const r = await fetch("https://openrouter.ai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + apiKey,
      },
      body: JSON.stringify(body),
    });

    const data = await r.json();
    return res.status(r.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: { message: err.message } });
  }
};
      
