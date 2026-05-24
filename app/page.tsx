"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Settings, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  X, 
  AlertCircle, 
  Key, 
  Play,
  RotateCcw,
  BookOpen
} from "lucide-react";

interface HistoryItem {
  role: "user" | "krishna";
  text: string;
}

export default function Home() {
  // App States
  const [appState, setAppState] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const [transcript, setTranscript] = useState<string>("");
  const [response, setResponse] = useState<string>("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  // Speech Recognition & Audio references
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.lang = "kn-IN"; // Kannada language support
      rec.continuous = false;
      rec.interimResults = true;

      rec.onstart = () => {
        setAppState("listening");
        setTranscript("ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ, ಮಾತನಾಡಿ... (Listening, please speak...)");
        setError(null);
        // Stop any currently playing audio
        if (audioRef.current) {
          audioRef.current.pause();
        }
      };

      rec.onresult = (event: any) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        const activeResult = finalTranscript || interimTranscript;
        if (activeResult) {
          setTranscript(activeResult);
        }
      };

      rec.onerror = (event: any) => {
        console.error("Speech Recognition Error:", event.error);
        if (event.error === "no-speech") {
          setError("ಮಾತು ಕೇಳಿಸಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಮೈಕ್ರೊಫೋನ್ ಒತ್ತಿ ಮಾತನಾಡಿ. (Could not hear speech, please try again.)");
        } else {
          setError(`ದೋಷ ಕಂಡುಬಂದಿದೆ: ${event.error}. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.`);
        }
        setAppState("idle");
      };

      rec.onend = () => {
        // If we have transcribed text, send it to the agent
        setAppState((prev) => {
          if (prev === "listening") {
            // Check if user spoke anything meaningful (not just initial placeholder)
            setTimeout(() => {
              handleSubmitQuestion();
            }, 500);
            return "thinking";
          }
          return prev;
        });
      };

      recognitionRef.current = rec;
    } else {
      console.warn("Web Speech API not supported in this browser.");
    }
  }, [history]);

  // Trigger recording
  const handleToggleRecord = () => {
    if (appState === "listening") {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    } else {
      // Clear previous outputs
      setTranscript("");
      setResponse("");
      
      // Stop current playback
      if (audioRef.current) {
        audioRef.current.pause();
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.error(e);
          // Fallback if recognition is already running or failed to start
          recognitionRef.current.stop();
          setTimeout(() => recognitionRef.current.start(), 300);
        }
      } else {
        setError("ನಿಮ್ಮ ಬ್ರೌಸರ್ ಧ್ವನಿ ರೆಕಾರ್ಡಿಂಗ್ ಅನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ಗೂಗಲ್ ಕ್ರೋಮ್ ಬಳಸಿ. (Your browser does not support voice recording. Please use Google Chrome.)");
      }
    }
  };

  // Process text and call APIs
  const handleSubmitQuestion = async (directText?: string) => {
    const queryText = directText || transcript;
    
    // Check if query is empty or just placeholder
    if (!queryText || queryText.includes("ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ")) {
      setAppState("idle");
      setError("ದಯವಿಟ್ಟು ಏನನ್ನಾದರೂ ಕೇಳಿ. (Please speak a question.)");
      return;
    }

    setAppState("thinking");
    setTranscript(queryText);
    setResponse("");
    setError(null);

    try {
      // 1. Get response from Gemini API Route
      const chatResponse = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: queryText,
          history: history.map(h => ({
            role: h.role === "user" ? "user" : "model",
            text: h.text
          }))
        })
      });

      if (!chatResponse.ok) {
        const errData = await chatResponse.json();
        throw new Error(errData.error || "Failed to get response from Gemini");
      }

      const chatData = await chatResponse.json();
      const krishnaReply = chatData.reply;
      setResponse(krishnaReply);

      // Save to chat history
      setHistory(prev => [
        ...prev,
        { role: "user", text: queryText },
        { role: "krishna", text: krishnaReply }
      ]);

      // 2. Synthesize speech using ElevenLabs API Route
      await playElevenLabsAudio(krishnaReply);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "ಏನೋ ತಪ್ಪು ಸಂಭವಿಸಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.");
      setAppState("idle");
    }
  };

  // Play ElevenLabs Audio
  const playElevenLabsAudio = async (textToSpeak: string) => {
    try {
      setAppState("speaking");
      
      const ttsResponse = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSpeak
        })
      });

      if (!ttsResponse.ok) {
        const errData = await ttsResponse.json();
        throw new Error(errData.error || "Failed to synthesize voice");
      }

      const audioBlob = await ttsResponse.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      if (audioRef.current) {
        audioRef.current.pause();
      }

      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      if (isAudioMuted) {
        audio.muted = true;
      }

      audio.onended = () => {
        setAppState("idle");
      };

      audio.onerror = () => {
        setError("ಧ್ವನಿ ಪ್ಲೇ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. (Failed to play voice audio.)");
        setAppState("idle");
      };

      await audio.play();
    } catch (err: any) {
      console.error("TTS playback error:", err);
      setError(err.message || "ಧ್ವನಿ ತಯಾರಿಕೆಯಲ್ಲಿ ತೊಂದರೆಯಾಗಿದೆ.");
      setAppState("idle");
    }
  };

  // Stop current playback
  const handleStopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      setAppState("idle");
    }
  };

  // Replay last wisdom
  const handleReplayAudio = async () => {
    if (response) {
      await playElevenLabsAudio(response);
    }
  };

  // Preset Questions in Kannada
  const presetQuestions = [
    { text: "ನನಗೆ ತುಂಬಾ ಆತಂಕ ಆಗುತ್ತಿದೆ, ಪರಿಹಾರವೇನು?", label: "ಚಿಂತೆ ಮತ್ತು ಆತಂಕಕ್ಕೆ ಪರಿಹಾರ" },
    { text: "ಮನಸ್ಸಿನ ಶಾಂತಿ ಪಡೆಯುವುದು ಹೇಗೆ?", label: "ಮನಸ್ಸಿನ ನೆಮ್ಮದಿಗೆ ಹಾದಿ" },
    { text: "ಬದುಕಿನಲ್ಲಿ ಕರ್ತವ್ಯ ಮತ್ತು ಧರ್ಮ ಅಂದರೆ ಏನು?", label: "ನನ್ನ ಕರ್ತವ್ಯ ಮತ್ತು ಧರ್ಮ" }
  ];

  return (
    <>
      {/* Background Serene Aura */}
      <div className="spiritual-aura" />

      {/* Main Screen Layout */}
      <main className="app-container">
        

        {/* Header Block */}
        <header className="app-header">
          <div className="app-title-badge">
            <Sparkles size={14} />
            <span>ಗೀತೋಪದೇಶ (GITA GUIDANCE)</span>
          </div>
          <h1 className="app-title">ಗೀತಾ ವಾಣಿ</h1>
          <p className="app-subtitle">ಅಜ್ಜಿಯವರಿಗಾಗಿ ಸರಳ ಭಗವದ್ಗೀತೆ ಧ್ವನಿ ಸಹಾಯಕ</p>
        </header>

        {/* Visualizer Area containing Gold Mandala & Sound Waves */}
        <section className="visualizer-area">
          <div className={`mandala-outer ${appState}`} id="mandala-container">
            {/* Elegant SVG Mandala */}
            <svg 
              className="mandala-svg" 
              viewBox="0 0 100 100" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="0.5"
            >
              {/* Central rays */}
              <circle cx="50" cy="50" r="4" strokeWidth="1" />
              <circle cx="50" cy="50" r="8" strokeDasharray="2, 2" />
              
              {/* Petals 1 */}
              <path d="M 50,50 C 45,35 55,35 50,50 C 50,65 50,65 50,50" />
              <path d="M 50,50 C 35,45 35,55 50,50 C 65,50 65,50 50,50" />
              <path d="M 50,50 C 40,40 60,60 50,50 C 60,40 40,60 50,50" />
              
              {/* Star-like petals */}
              {Array.from({ length: 12 }).map((_, i) => {
                const angle = (i * 30 * Math.PI) / 180;
                const x1 = 50 + 12 * Math.cos(angle);
                const y1 = 50 + 12 * Math.sin(angle);
                const x2 = 50 + 22 * Math.cos(angle);
                const y2 = 50 + 22 * Math.sin(angle);
                const cp1x = 50 + 17 * Math.cos(angle - 0.15);
                const cp1y = 50 + 17 * Math.sin(angle - 0.15);
                const cp2x = 50 + 17 * Math.cos(angle + 0.15);
                const cp2y = 50 + 17 * Math.sin(angle + 0.15);
                
                return (
                  <path 
                    key={`petal-${i}`} 
                    d={`M ${x1},${y1} Q ${cp1x},${cp1y} ${x2},${y2} Q ${cp2x},${cp2y} ${x1},${y1}`} 
                  />
                );
              })}

              {/* Concentric patterned rings */}
              <circle cx="50" cy="50" r="28" strokeDasharray="3, 3" />
              <circle cx="50" cy="50" r="34" />
              
              {/* Outer delicate arcs */}
              {Array.from({ length: 24 }).map((_, i) => {
                const angle = (i * 15 * Math.PI) / 180;
                const x = 50 + 38 * Math.cos(angle);
                const y = 50 + 38 * Math.sin(angle);
                return (
                  <circle key={`dot-${i}`} cx={x} cy={y} r="0.6" fill="currentColor" />
                );
              })}
              
              <circle cx="50" cy="50" r="44" strokeWidth="0.2" strokeDasharray="10, 2" />
            </svg>

            {/* Inner Sacred Center Node */}
            <div className="mandala-center">
              {appState === "listening" ? (
                <Mic size={28} className="animate-pulse" />
              ) : appState === "thinking" ? (
                <Sparkles size={28} />
              ) : appState === "speaking" ? (
                <Volume2 size={28} />
              ) : (
                <BookOpen size={28} />
              )}
            </div>
          </div>

          {/* Sound waves visualizer under the mandala */}
          <div className={`sound-waves ${appState !== "idle" && appState !== "thinking" ? "active" : ""} ${appState}`}>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
          </div>
        </section>

        {/* User Alert and Instructions */}
        {error && (
          <div className="w-full flex items-start gap-3 bg-red-950/40 border border-red-500/20 p-4 rounded-xl text-red-200 mb-6 text-base" id="error-banner">
            <AlertCircle size={20} className="shrink-0 mt-0.5 text-red-400" />
            <p className="kannada leading-relaxed">{error}</p>
          </div>
        )}

        {/* Large Dialogue Screen for Grandmother */}
        <section className="dialogue-panel">
          {/* User speech block */}
          <div className="dialogue-section user-query-container">
            <span className="dialogue-role-tag">
              <Mic size={12} />
              ಅಮ್ಮನವರ ಪ್ರಶ್ನೆ (Your Question)
            </span>
            <div className={`user-query-text ${!transcript ? "empty" : ""}`}>
              {transcript || "ಕೆಳಗಿರುವ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ ಕನ್ನಡದಲ್ಲಿ ಪ್ರಶ್ನೆ ಕೇಳಿ..."}
            </div>
          </div>

          {/* Krishna reply block */}
          <div className="dialogue-section krishna-response-container">
            <span className="dialogue-role-tag">
              <Sparkles size={12} className="text-amber-400" />
              ಕೃಷ್ಣನ ಉಪದೇಶ (Krishna's Wisdom)
            </span>
            <div className={`krishna-response-text ${appState === "thinking" ? "loading-text" : !response ? "empty" : ""}`}>
              {appState === "thinking" ? (
                "ಚಿಂತಿಸಬೇಡ ಅಮ್ಮ, ಶ್ರೀಕೃಷ್ಣನ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯಿರಿ..."
              ) : response ? (
                response
              ) : (
                "ಶ್ರೀಕೃಷ್ಣನ ಜ್ಞಾನವು ನಿಮಗಾಗಿ ಇಲ್ಲಿ ಮೂಡುತ್ತದೆ..."
              )}
            </div>

            {/* Speaking controls */}
            {response && (
              <div className="audio-controls">
                {appState === "speaking" ? (
                  <button className="btn-secondary" onClick={handleStopAudio}>
                    <VolumeX size={16} />
                    <span>ಧ್ವನಿ ನಿಲ್ಲಿಸಿ (Stop Voice)</span>
                  </button>
                ) : (
                  <button className="btn-secondary" onClick={handleReplayAudio}>
                    <Play size={16} />
                    <span>ಮತ್ತೊಮ್ಮೆ ಕೇಳಿ (Listen Again)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Bottom Preset Suggestions (for easy clicks if she wants to test) */}
        {!transcript && appState === "idle" && (
          <div className="w-full flex flex-col gap-3 mb-6">
            <p className="text-xs font-semibold tracking-wider text-slate-400 text-center uppercase">ಸುಲಭವಾಗಿ ಕೇಳಲು ಇಲ್ಲಿ ಒತ್ತಿ (Quick Questions)</p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              {presetQuestions.map((q, idx) => (
                <button
                  key={idx}
                  className="btn-secondary kannada py-3 px-5 text-sm sm:text-base bg-slate-900/50 border-slate-800/80 hover:border-amber-500/40 text-amber-200"
                  onClick={() => handleSubmitQuestion(q.text)}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Giant Saffron Mic Trigger Block */}
        <section className="trigger-panel">
          <div className={`record-btn-container ${appState === "listening" ? "listening" : ""}`}>
            <div className="ripple" />
            <button 
              className={`record-btn ${appState === "listening" ? "listening" : ""}`}
              onClick={handleToggleRecord}
              aria-label="Record voice in Kannada"
              disabled={appState === "thinking"}
              id="btn-microphone-record"
            >
              {appState === "listening" ? (
                <MicOff size={44} strokeWidth={2.5} />
              ) : (
                <Mic size={44} strokeWidth={2.5} />
              )}
            </button>
          </div>
          <h2 className="record-btn-label">
            {appState === "listening" ? "ಮಾತನಾಡಿ... (ನಿಲ್ಲಿಸಲು ಇಲ್ಲಿ ಒತ್ತಿ)" : "ಕೇಳಲು ಇಲ್ಲಿ ಒತ್ತಿ (Click to Ask)"}
          </h2>
          <p className="record-instruction">ಮೈಕ್ರೊಫೋನ್ ಒತ್ತಿ ನಿಮ್ಮ ಗೀತೆಯ ಪ್ರಶ್ನೆ ಕೇಳಿ</p>
        </section>
      </main>
    </>
  );
}
