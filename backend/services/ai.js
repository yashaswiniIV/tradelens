// Calls the Gemini API and returns JSON. Needs Node 18+ (built-in fetch).
exports.askJSON = async (system, userText, maxOutputTokens = 1024) => {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${process.env.AI_MODEL}:generateContent`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.AI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0,
          maxOutputTokens,
        },
      }),
    });
    if (!r.ok) throw new Error('AI error ' + r.status);
    const data = await r.json();
    const text = data.candidates[0].content.parts[0].text;
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch (e) {
    console.error('AI problem:', e.message);
    e.isAI = true;
    throw e;
  }
};
