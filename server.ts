import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_NAME = "gemini-4-hydrogen";

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === "object") {
    const anyErr = err as { status?: number; message?: string };
    const status = typeof anyErr.status === "number" && anyErr.status >= 400 ? anyErr.status : 500;
    const message = anyErr.message || "An unexpected error occurred while calling Gemini API.";
    return { status, message };
  }
  return { status: 500, message: "An unexpected error occurred while calling Gemini API." };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  app.post("/api/generate-draft", async (req, res) => {
    try {
      const { prompt, files } = req.body as {
        prompt?: string;
        files?: { data: string; mimeType: string }[];
      };

      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Prompt text is required." });
        return;
      }

      const ai = getAiClient();
      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
        { text: prompt },
      ];

      if (Array.isArray(files)) {
        for (const file of files) {
          if (file?.data && file?.mimeType) {
            parts.push({
              inlineData: {
                data: file.data.includes(",") ? file.data.split(",")[1] : file.data,
                mimeType: file.mimeType,
              },
            });
          }
        }
      }

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            "You are an expert text processing assistant. Your task is to process the text provided by the user. You MUST: 1. Remove all hyperlink formatting (keep the text but remove the link URL), 2. Remove extra, messy, or unnecessary symbols, 3. Intelligently divide the text into well-structured, readable paragraphs separated by blank lines. Do not include any introductory filler, explanations, or quotes. Output ONLY the perfectly formatted text.",
        },
      });

      res.json({ text: response.text || "" });
    } catch (err) {
      console.error("Error in /api/generate-draft:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/rewrite", async (req, res) => {
    try {
      const { selectedText, instruction, fullContext } = req.body as {
        selectedText?: string;
        instruction?: string;
        fullContext?: string;
      };

      if (!selectedText || !instruction) {
        res.status(400).json({ error: "selectedText and instruction are required." });
        return;
      }

      const ai = getAiClient();
      const prompt = `
Context of the whole document:
---
${fullContext || ""}
---

The user has selected the following specific text to rewrite:
---
${selectedText}
---

User Instruction for rewrite:
"${instruction}"

Provide ONLY the rewritten text as your output. Do not include comments, quotes, or markdown code blocks around the text, unless the requested text requires markdown formatting. It should perfectly slot into the document replacing the original text.
`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
      });

      res.json({ text: response.text?.trim() || selectedText });
    } catch (err) {
      console.error("Error in /api/rewrite:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/suggestions", async (req, res) => {
    try {
      const { documentText } = req.body as { documentText?: string };
      if (!documentText || documentText.trim().length < 50) {
        res.json({ suggestions: [] });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: documentText,
        config: {
          systemInstruction:
            "You are an AI editor silently reviewing a document. If you have 1 or 2 highly specific, actionable suggestions for improvement (like a clunky sentence, repetitive phrasing, or better word choice), provide them. Only suggest if there's a strong improvement to be made. Return an empty array if the text is fine. The 'quote' MUST be an exact substring from the document. The 'rewrite' should be a drop-in replacement for the quote.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                quote: {
                  type: Type.STRING,
                  description: "The exact substring from the document to improve.",
                },
                suggestion: {
                  type: Type.STRING,
                  description: "Explanation of why it should be changed and how.",
                },
                rewrite: {
                  type: Type.STRING,
                  description: "The improved text replacing the quote.",
                },
              },
              required: ["quote", "suggestion", "rewrite"],
            },
          },
        },
      });

      const text = (response.text ?? "[]").trim();
      const suggestions = JSON.parse(text);
      res.json({ suggestions: Array.isArray(suggestions) ? suggestions : [] });
    } catch (err) {
      console.error("Error in /api/suggestions:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
