import { useState, useRef, useCallback } from 'react';

export function useSSEStream() {
  const [text, setText]           = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDone, setIsDone]       = useState(false);
  const [error, setError]         = useState(null);
  const readerRef = useRef(null);

  const reset = useCallback(() => {
    setText(''); setIsStreaming(false); setIsDone(false); setError(null);
  }, []);

  const startStream = useCallback(async (url, body) => {
    reset();
    setIsStreaming(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);

      const reader = res.body.getReader();
      readerRef.current = reader;
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep incomplete last line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (raw === '[DONE]') { setIsDone(true); setIsStreaming(false); return; }
          try {
            const { delta } = JSON.parse(raw);
            if (delta) setText(prev => prev + delta);
          } catch { /* skip malformed */ }
        }
      }
      setIsDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsStreaming(false);
    }
  }, [reset]);

  const abort = useCallback(() => {
    readerRef.current?.cancel();
    setIsStreaming(false);
  }, []);

  return { text, isStreaming, isDone, error, startStream, reset, abort };
}
