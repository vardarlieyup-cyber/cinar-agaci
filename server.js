
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/chat", async (req, res) => {
  try {
    const messages = req.body?.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Bir soru yazmalısın." });
    }

    const question = messages[messages.length - 1]?.content?.trim();

    if (!question || typeof question !== "string") {
      return res.status(400).json({ error: "Geçerli bir konu yaz." });
    }

    // 1. Türkçe Vikipedi'de ara
    const searchUrl = new URL("https://tr.wikipedia.org/w/api.php");
    searchUrl.search = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: question.slice(0, 200),
      srlimit: "1",
      format: "json",
      formatversion: "2"
    });

    const searchResponse = await fetch(searchUrl, {
      headers: { "User-Agent": "CinarAgaci/1.0 (Wikipedia research chatbot)" },
      signal: AbortSignal.timeout(15000)
    });

    if (!searchResponse.ok) throw new Error("Vikipedi aramasına ulaşılamadı.");

    const searchData = await searchResponse.json();
    const result = searchData.query?.search?.[0];

    if (!result) {
      return res.json({
        reply: "🌳 Vikipedi'de bu konuyla ilgili bir makale bulamadım."
      });
    }

    // 2. Bulunan makalenin metnini al
    const articleUrl = new URL("https://tr.wikipedia.org/w/api.php");
    articleUrl.search = new URLSearchParams({
      action: "query",
      prop: "extracts",
      titles: result.title,
      explaintext: "1",
      format: "json",
      formatversion: "2"
    });

    const articleResponse = await fetch(articleUrl, {
      headers: { "User-Agent": "CinarAgaci/1.0 (Wikipedia research chatbot)" },
      signal: AbortSignal.timeout(15000)
    });

    if (!articleResponse.ok) throw new Error("Makale alınamadı.");

    const articleData = await articleResponse.json();
    const page = articleData.query?.pages?.[0];
    const extract = page?.extract;

    if (!extract) {
      return res.json({
        reply: "Makale bulundu ama metni alınamadı."
      });
    }

    const link = "https://tr.wikipedia.org/wiki/" +
      encodeURIComponent(result.title.replace(/ /g, "_"));

    res.json({
      reply:
        "🌳 ÇINAR AĞACI\n\n" +
        "Aradığın konu: " + question + "\n\n" +
        "📚 Vikipedi'de bulduğum makale:\n" +
        result.title + "\n\n" +
        extract + "\n\n" +
        "🔗 Kaynak: " + link + "\n\n" +
        "Not: Bu bilgiler Türkçe Vikipedi makalesinden alınmıştır."
    });

  } catch (error) {
    console.error("Hata:", error);
    res.status(500).json({
      error: "Vikipedi'ye şu anda ulaşılamıyor. Tekrar dene."
    });
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`🌳 Çınar Ağacı hazır: http://localhost:${port}`);
});