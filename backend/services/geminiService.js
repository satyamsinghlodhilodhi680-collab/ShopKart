function integrationError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function generateGeminiJson(prompt, image) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (!apiKey) {
    throw integrationError(
      "AI features are unavailable. Configure GEMINI_API_KEY on the backend.",
      503
    );
  }

  if (!/^[\w.-]+$/.test(model)) {
    throw integrationError("GEMINI_MODEL is invalid.", 503);
  }

  const parts = [{ text: prompt }];
  if (image) {
    parts.push({
      inline_data: {
        mime_type: image.mimeType,
        data: image.data,
      },
    });
  }

  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(20000),
      }
    );
  } catch {
    throw integrationError("The configured AI provider could not be reached.", 502);
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw integrationError(
        "The configured AI provider rate limit has been reached.",
        429
      );
    }
    throw integrationError("The configured AI provider rejected the request.", 502);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw integrationError("The AI provider returned an invalid response.", 502);
  }

  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw integrationError("The AI provider returned no usable result.", 502);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw integrationError("The AI provider returned malformed JSON.", 502);
  }
}

module.exports = { generateGeminiJson };
