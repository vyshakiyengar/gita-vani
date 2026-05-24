import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    console.log(">>> [TTS API] Incoming voice request. Text length:", text?.length);

    if (!text) {
      return NextResponse.json(
        { error: "Text is required" },
        { status: 400 }
      );
    }

    const rawApiKey = process.env.ELEVENLABS_API_KEY;
    const apiKey = rawApiKey ? rawApiKey.trim() : "";
    console.log(">>> [TTS API] Server ElevenLabs Key loaded and trimmed:", !!apiKey);
    
    // Default to George (JBFqnCBsd6RMkjVDRZzb) which is pre-made and free, if not specified in env
    const activeVoiceId = (process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb").trim(); 
    console.log(">>> [TTS API] Active Voice ID on server:", activeVoiceId);

    if (!apiKey) {
      return NextResponse.json(
        { error: "ElevenLabs API Key is missing on the server .env file." },
        { status: 500 }
      );
    }

    const elevenLabsUrl = `https://api.elevenlabs.io/v1/text-to-speech/${activeVoiceId}`;

    const response = await fetch(elevenLabsUrl, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        "accept": "audio/mpeg",
      },
      body: JSON.stringify({
        text: text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.8,
          style: 0.0,
          use_speaker_boost: true
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(">>> [TTS API] ElevenLabs call failed with status:", response.status);
      console.error(">>> [TTS API] ElevenLabs error details:", errorText);
      return NextResponse.json(
        { error: `ElevenLabs API error: ${response.statusText} (${errorText.substring(0, 100)})` },
        { status: response.status }
      );
    }

    // Capture the audio buffer and return it as a stream
    const audioBuffer = await response.arrayBuffer();
    console.log(">>> [TTS API] ElevenLabs voice synthesized successfully! Buffer size:", audioBuffer.byteLength);

    return new Response(audioBuffer, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error: any) {
    console.error(">>> [TTS API] API error inside TTS route caught:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred during voice generation" },
      { status: 500 }
    );
  }
}
