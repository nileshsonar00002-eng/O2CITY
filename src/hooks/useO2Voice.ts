import { useCallback, useEffect, useRef, useState } from 'react';
import {
  synthesizeSpeechWithO2Agent,
  transcribeAudioWithO2Agent,
} from '../services/o2AgentService';

interface BrowserSpeechRecognitionAlternative {
  transcript?: string;
}

interface BrowserSpeechRecognitionResult {
  0?: BrowserSpeechRecognitionAlternative;
  isFinal?: boolean;
}

interface BrowserSpeechRecognitionEvent {
  results?: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getBrowserSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export interface UseO2VoiceOptions {
  /** Reserved extension point for future "Hey O2" wake-word listener (disabled by default). */
  wakeWordEnabled?: boolean;
  onTranscriptReady: (transcript: string) => void;
}

export function useO2Voice({
  wakeWordEnabled: _wakeWordEnabled = false,
  onTranscriptReady,
}: UseO2VoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [recognizedText, setRecognizedText] = useState('');
  const [speechLevel, setSpeechLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);

  const cleanupStream = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  }, []);

  const stopLevelMonitor = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setSpeechLevel(0);
  }, []);

  const stopSpeaking = useCallback(() => {
    stopLevelMonitor();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = '';
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [stopLevelMonitor]);

  const stopListening = useCallback(() => {
    setIsListening(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      speechRecRef.current = null;
    }
  }, []);

  const startBrowserSpeechFallback = useCallback((): boolean => {
    const Ctor = getBrowserSpeechRecognitionCtor();
    if (!Ctor) return false;

    const recognition = new Ctor();
    recognition.lang = 'hi-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    speechRecRef.current = recognition;

    let latestTranscript = '';

    recognition.onresult = (event) => {
      const results = event.results;
      if (!results) return;
      let text = '';
      for (let i = 0; i < results.length; i += 1) {
        const part = results[i]?.[0]?.transcript ?? '';
        text += part;
      }
      latestTranscript = text.trim();
      setRecognizedText(latestTranscript);
    };

    recognition.onerror = (ev) => {
      setIsListening(false);
      if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setVoiceError('Microphone recognition failed. You can also type your question below.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      speechRecRef.current = null;
      if (latestTranscript) {
        onTranscriptReady(latestTranscript);
      }
    };

    setIsListening(true);
    recognition.start();
    return true;
  }, [onTranscriptReady]);

  const startListening = useCallback(async () => {
    setVoiceError(null);
    setRecognizedText('');
    stopSpeaking();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      if (!startBrowserSpeechFallback()) {
        setVoiceError('Microphone recording is not supported in this browser. Please type below.');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        setIsListening(false);
        cleanupStream();
        const blob = new Blob(audioChunksRef.current, {
          type: mimeType || recorder.mimeType || 'audio/webm',
        });
        audioChunksRef.current = [];
        if (blob.size < 400) {
          return;
        }

        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const stt = await transcribeAudioWithO2Agent({
            audioBase64: base64,
            audioMimeType: blob.type,
            languageHint: 'hi-IN',
          });
          const transcript = stt.transcript.trim();
          if (transcript) {
            setRecognizedText(transcript);
            onTranscriptReady(transcript);
          } else {
            setVoiceError('Could not catch that clearly. Please try speaking again.');
          }
        } catch (err) {
          const code = (err as { code?: string }).code;
          if (code === 'GOOGLE_VOICE_NOT_CONFIGURED') {
            setVoiceError(
              'Google Cloud Speech-to-Text is not configured on the server yet; switching to browser speech if available.'
            );
            startBrowserSpeechFallback();
          } else {
            setVoiceError('Speech recognition was unavailable. Please type your question.');
          }
        } finally {
          setIsTranscribing(false);
        }
      };

      setIsListening(true);
      recorder.start();
    } catch {
      cleanupStream();
      if (!startBrowserSpeechFallback()) {
        setVoiceError('Microphone access was denied or unavailable. You can type your question.');
      }
    }
  }, [cleanupStream, onTranscriptReady, startBrowserSpeechFallback, stopSpeaking]);

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => /hi-IN/i.test(v.lang) && /male|madhur|hemant|prabhat/i.test(v.name)) ??
        voices.find((v) => /hi-IN/i.test(v.lang)) ??
        voices.find((v) => /en-IN/i.test(v.lang)) ??
        voices[0];
      if (preferredVoice) {
        utterance.voice = preferredVoice;
        utterance.lang = preferredVoice.lang;
      } else {
        utterance.lang = 'hi-IN';
      }
      utterance.rate = 0.98;
      utterance.pitch = 0.96;

      utterance.onstart = () => {
        setIsSpeaking(true);
        simTimerRef.current = window.setInterval(() => {
          setSpeechLevel(0.25 + Math.random() * 0.65);
        }, 110);
      };
      utterance.onend = () => {
        stopLevelMonitor();
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        stopLevelMonitor();
        setIsSpeaking(false);
      };

      window.speechSynthesis.speak(utterance);
    },
    [stopLevelMonitor]
  );

  const speakResponse = useCallback(
    async (text: string) => {
      if (isMuted || !text.trim()) return;
      stopSpeaking();

      try {
        const tts = await synthesizeSpeechWithO2Agent(text);
        const audioSrc = `data:${tts.mimeType};base64,${tts.audioContent}`;
        const audio = new Audio(audioSrc);
        audioElRef.current = audio;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

        if (AudioCtx) {
          const ctx = audioCtxRef.current ?? new AudioCtx();
          audioCtxRef.current = ctx;
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => undefined);
          }
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          analyser.connect(ctx.destination);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              sum += dataArray[i] ?? 0;
            }
            const avg = sum / Math.max(1, dataArray.length);
            setSpeechLevel(Math.min(1, avg / 95));
            rafRef.current = requestAnimationFrame(tick);
          };
          audio.onplay = () => {
            setIsSpeaking(true);
            rafRef.current = requestAnimationFrame(tick);
          };
        } else {
          audio.onplay = () => setIsSpeaking(true);
        }

        audio.onended = () => {
          stopLevelMonitor();
          setIsSpeaking(false);
          audioElRef.current = null;
        };
        audio.onerror = () => {
          stopLevelMonitor();
          setIsSpeaking(false);
          audioElRef.current = null;
        };

        await audio.play();
      } catch {
        speakWithBrowserFallback(text);
      }
    },
    [isMuted, speakWithBrowserFallback, stopLevelMonitor, stopSpeaking]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
      cleanupStream();
    };
  }, [cleanupStream, stopListening, stopSpeaking]);

  return {
    isListening,
    isTranscribing,
    isSpeaking,
    isMuted,
    recognizedText,
    speechLevel,
    voiceError,
    setRecognizedText,
    startListening,
    stopListening,
    speakResponse,
    stopSpeaking,
    toggleMute,
  };
}
