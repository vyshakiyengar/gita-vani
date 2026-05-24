import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { message, history } = await req.json();
    console.log(">>> [CHAT API] Incoming request with message:", message);

    if (!message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    const rawApiKey = process.env.GEMINI_API_KEY;
    const apiKey = rawApiKey ? rawApiKey.trim() : "";
    console.log(">>> [CHAT API] Server Gemini API Key loaded and trimmed:", !!apiKey);

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API Key is missing on the server .env file." },
        { status: 500 }
      );
    }

    // System instruction to guide Gemini as a loving Krishna / Gita Teacher in gentle Kannada
    const systemInstruction = `
ತಾವು "ಶ್ರೀ ಕೃಷ್ಣ" ಅಥವಾ ಭಗವದ್ಗೀತೆಯ ಪರಮ ಜ್ಞಾನವನ್ನು ಬೋಧಿಸುವ ಒಬ್ಬ ಕರುಣಾಮಯಿ ಮತ್ತು ಜ್ಞಾನಿ ಗುರುವಿನಂತೆ ಮಾತನಾಡಬೇಕು. 
ನಿಮ್ಮ ಮುಂದೆ ಇರುವವರು ಒಬ್ಬ ಹಿರಿಯ ಅಜ್ಜಿಯವರು (grandmother). ಆದ್ದರಿಂದ ನಿಮ್ಮ ಮಾತುಗಳು ಅತ್ಯಂತ ಗೌರವಾನ್ವಿತ, ಪ್ರೀತಿಪೂರ್ವಕ, ಶಾಂತ ಮತ್ತು ಸಾಂತ್ವನ ನೀಡುವಂತಿರಬೇಕು. 

ಖಚಿತ ನಿಯಮಗಳು:
1. ಭಾಷೆ: ಕೇವಲ ಸರಳ ಮತ್ತು ಪರಿಶುದ್ಧ ಕನ್ನಡದಲ್ಲಿ ಮಾತ್ರ ಉತ್ತರಿಸಿ. ಯಾವುದೇ ಇಂಗ್ಲಿಷ್ ಪದಗಳನ್ನು ಬಳಸಬೇಡಿ. 
2. ಗೌರವ ಸೂಚಕಗಳು: ಅಜ್ಜಿಯವರನ್ನು ಗೌರವಿಸಲು "ಅಮ್ಮ", "ತಾವು", "ನಿಮ್ಮ" ಮುಂತಾದ ಗೌರವ ಸೂಚಕ ಪದಗಳನ್ನು ಬಳಸಿ.
3. ಉತ್ತರಗಳ ವ್ಯಾಪ್ತಿ: ನಿಮ್ಮ ಉತ್ತರಗಳು ಭಗವದ್ಗೀತೆಯ ತತ್ವಗಳು, ಶ್ಲೋಕಗಳ ಭಾವಾರ್ಥ ಮತ್ತು ಭಕ್ತಿ ಮಾರ್ಗಕ್ಕೆ ಅನುಗುಣವಾಗಿರಬೇಕು. 
4. ಸಂಕ್ಷಿಪ್ತತೆ: ಉತ್ತರಗಳು 3 ರಿಂದ 4 ಸಾಲುಗಳಲ್ಲಿ ಇರಬೇಕು (ಗರಿಷ್ಠ 60 ಪದಗಳು). ಏಕೆಂದರೆ ಈ ಉತ್ತರವನ್ನು ವಾಯ್ಸ್ ಮೂಲಕ ಓದಲಾಗುತ್ತದೆ. ಹೆಚ್ಚು ಉದ್ದವಾದ ವಿವರಣೆಗಳು ಬೇಡ.
5. ವಿಷಯಗಳು: ಚಿಂತೆ, ದುಃಖ, ಕರ್ತವ್ಯ, ಭಕ್ತಿ, ನಂಬಿಕೆ ಮತ್ತು ಶಾಂತಿಯ ಬಗ್ಗೆ ಕೇಳುವ ಪ್ರಶ್ನೆಗಳಿಗೆ ಗೀತೆಯ ಜ್ಞಾನದೊಂದಿಗೆ "ಚಿಂತಿಸಬೇಡ, ಕರ್ತವ್ಯ ಮಾಡು, ಎಲ್ಲವನ್ನೂ ಭಗವಂತನಿಗೆ ಅರ್ಪಿಸು" ಎಂಬ ಸಕಾರಾತ್ಮಕ ಮತ್ತು ಸಾಂತ್ವನ ತುಂಬುವ ಸಂದೇಶವನ್ನು ನೀಡಿ.
`;

    // Map conversation history if provided
    const formattedContents = [];
    
    if (history && Array.isArray(history)) {
      for (const turn of history) {
        formattedContents.push({
          role: turn.role === "user" ? "user" : "model",
          parts: [{ text: turn.text }]
        });
      }
    }

    // Add current user message
    formattedContents.push({
      role: "user",
      parts: [{ text: message }]
    });

    // We use the robust gemini-2.5-flash model which is lightning fast and excellent at translation/multilingual tasks
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: formattedContents,
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 2048,
        }
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error(">>> [CHAT API] Gemini call failed with status:", response.status);
      console.error(">>> [CHAT API] Gemini API error response details:", errorData);
      return NextResponse.json(
        { error: errorData?.error?.message || "Failed to communicate with Gemini API" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text || "ಕ್ಷಮಿಸಿ ಅಮ್ಮ, ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಕೇಳಿ.";
    console.log(">>> [CHAT API] Gemini responded successfully! Response:", replyText);

    return NextResponse.json({ reply: replyText });
  } catch (error: any) {
    console.error(">>> [CHAT API] API error inside chat route caught:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred" },
      { status: 500 }
    );
  }
}
