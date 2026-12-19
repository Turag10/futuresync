import { useState, useRef, useEffect, useCallback } from "react";
import { Mic, MicOff, Loader } from "lucide-react";

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  compact?: boolean;
}

export default function VoiceInput({ onTranscript, compact = false }: VoiceInputProps) {
  const [isListening, setIsListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef<ReturnType<typeof createRecognition> | null>(null);

  const stableOnTranscript = useCallback(onTranscript, [onTranscript]);

  useEffect(() => {
    const recognition = createRecognition();
    if (!recognition) {
      setSupported(false);
      return;
    }

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimText = "";
      let finalText = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText += transcript;
        } else {
          interimText += transcript;
        }
      }

      setInterim(interimText);

      if (finalText) {
        stableOnTranscript(finalText);
        setInterim("");
        setIsListening(false);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setInterim("");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      try { recognition.abort(); } catch { /* safe */ }
    };
  }, [stableOnTranscript]);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      setInterim("");
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        // Already started — ignore
      }
    }
  };

  if (!supported) return null;

  return (
    <div className={`voice-input ${compact ? "voice-compact" : ""}`}>
      <button
        className={`voice-btn ${isListening ? "listening" : ""}`}
        onClick={toggleListening}
        title={isListening ? "Stop listening" : "Voice input"}
        type="button"
      >
        {isListening ? <MicOff size={16} /> : <Mic size={16} />}
      </button>

      {isListening && (
        <div className="voice-interim">
          {interim ? (
            <>
              <Loader size={12} className="voice-spin" />
              <span>{interim}</span>
            </>
          ) : (
            <>
              <span className="voice-pulse-dot" />
              <span>Listening…</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Browser‑compatible SpeechRecognition factory ── */
interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      [index: number]: { transcript: string };
      isFinal: boolean;
    };
  };
}

interface ISpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function createRecognition(): ISpeechRecognition | null {
  const W = window as unknown as Record<string, unknown>;
  const Ctor =
    (W.SpeechRecognition as (new () => ISpeechRecognition) | undefined) ??
    (W.webkitSpeechRecognition as (new () => ISpeechRecognition) | undefined);
  return Ctor ? new Ctor() : null;
}
