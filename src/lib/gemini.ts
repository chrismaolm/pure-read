export type Suggestion = {
  quote: string;
  suggestion: string;
  rewrite: string;
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data as T;
}

export async function generateInitialDraft(
  prompt: string,
  files: { data: string; mimeType: string }[]
): Promise<string> {
  const data = await postJson<{ text: string }>("/api/generate-draft", {
    prompt,
    files,
  });
  return data.text || "";
}

export async function rewriteSelection(
  selectedText: string,
  instruction: string,
  fullContext: string
): Promise<string> {
  const data = await postJson<{ text: string }>("/api/rewrite", {
    selectedText,
    instruction,
    fullContext,
  });
  return data.text || selectedText;
}

export async function getProactiveSuggestions(
  documentText: string
): Promise<Suggestion[]> {
  if (documentText.trim().length < 50) return [];
  try {
    const data = await postJson<{ suggestions: Suggestion[] }>("/api/suggestions", {
      documentText,
    });
    return data.suggestions || [];
  } catch (e) {
    console.error("Failed to fetch proactive suggestions", e);
    return [];
  }
}
