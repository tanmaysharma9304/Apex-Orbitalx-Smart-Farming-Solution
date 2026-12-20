// The farm assistant. Our server asks Google Gemini and checks the answer
// (backend/assistant.py); the key never reaches the browser.
import { API_URL, ApiError, apiRequest } from "../api.js";

const LIMITS = { facts: 9000, turns: 6, text: 1500 };

// messages: the chat so far, [{ role: "farmer" | "assistant", text }].
export function assistantRequest(question, { lang, facts, messages }) {
  const history = messages.slice(-LIMITS.turns).map(({ role, text }) => ({ role, text: text.slice(0, LIMITS.text) }));
  // Start with the farmer, as a chat does.
  while (history[0]?.role === "assistant") history.shift();
  return { question, language: lang, facts: facts.slice(0, LIMITS.facts), history };
}

export const askAssistant = (question, { token, signal, ...rest }) =>
  apiRequest("/api/assistant", { method: "POST", body: assistantRequest(question, rest), token, signal });

// An answer read aloud by the server, as a sound file.
export async function fetchSpeech(text, { token, signal }) {
  const response = await fetch(`${API_URL}/api/assistant/speech`, {
    method: "POST", signal, body: JSON.stringify({ text: text.slice(0, 1200) }),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new ApiError("Speech is not available", response.status);
  return response.blob();
}
