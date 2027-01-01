import Anthropic from '@anthropic-ai/sdk';
import type { Config } from '@netlify/functions';
import { SYSTEM_PROMPT } from '../../src/services/jarvisPersona';

const MODEL = 'claude-opus-5-6';
const MAX_TOKENS = 8000;
const MAX_MESSAGES = 40;
const MAX_TOTAL_CHARS = 100_000;
// Netlify chiude le funzioni a 60 secondi: ci si ferma prima, avvisando l'utente.
const TIME_LIMIT_MS = 50_000;

const TRUNCATED_NOTE =
  '\n\nMi interrompo qui per limiti di lunghezza, Signore. Mi dica "continua" e riprendo da questo punto.';
const INTERRUPTED_NOTE = '\n\nLa trasmissione si è interrotta, Signore. La prego di ripetere la richiesta.';
const REFUSAL_NOTE = 'Temo di non poter procedere con questa richiesta, Signore.';

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

function parseMessages(body: unknown): Anthropic.MessageParam[] | null {
  const raw = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw)) return null;

  const messages: Anthropic.MessageParam[] = [];
  for (const item of raw) {
    if (
      (item?.role !== 'user' && item?.role !== 'assistant') ||
      typeof item.content !== 'string' ||
      !item.content.trim()
    ) {
      return null;
    }
    messages.push({ role: item.role, content: item.content });
  }

  const first = messages[0];
  const last = messages[messages.length - 1];
  return first?.role === 'user' && last?.role === 'user' ? messages : null;
}

function currentDateTime(timeZone: unknown): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat('it-IT', { dateStyle: 'full', timeStyle: 'short', timeZone: zone }).format(new Date());
  try {
    return format(typeof timeZone === 'string' && timeZone ? timeZone : 'Europe/Rome');
  } catch {
    return format('Europe/Rome');
  }
}

export default async (req: Request) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Richiesta non valida.');
  }

  const messages = parseMessages(body);
  if (!messages) return fail(400, 'Richiesta non valida.');

  const totalChars = messages.reduce((sum, m) => sum + (m.content as string).length, 0);
  if (messages.length > MAX_MESSAGES || totalChars > MAX_TOTAL_CHARS) {
    return fail(413, 'La conversazione è troppo lunga, Signore. La cancelli dalle impostazioni e riprendiamo.');
  }

  const now = currentDateTime((body as { timeZone?: unknown }).timeZone);
  const anthropic = new Anthropic();
  const stream = anthropic.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: 'low' },
    system: [
      { type: 'text', text: SYSTEM_PROMPT },
      { type: 'text', text: `Data e ora attuali dell'utente: ${now}.` },
    ],
    messages,
  });

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    stream.abort();
  }, TIME_LIMIT_MS);

  async function* replyText() {
    try {
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield event.delta.text;
        } else if (event.type === 'message_delta') {
          if (event.delta.stop_reason === 'max_tokens') yield TRUNCATED_NOTE;
          if (event.delta.stop_reason === 'refusal') yield REFUSAL_NOTE;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  }

  // Il primo frammento si attende prima di rispondere: così un errore iniziale ha il suo codice HTTP.
  const reply = replyText();
  let first: IteratorResult<string, void>;
  try {
    first = await reply.next();
  } catch (error) {
    if (timedOut) return fail(504, 'L\'elaborazione ha richiesto troppo tempo, Signore. Provi con una richiesta più circoscritta.');
    if (error instanceof Anthropic.RateLimitError) {
      return fail(429, 'Troppe richieste ravvicinate, Signore. Mi conceda un minuto e riprovi.');
    }
    console.error('AI Gateway error:', error instanceof Error ? error.message : error);
    return fail(502, 'Il modulo di intelligenza non risponde, Signore. Riprovi tra qualche istante.');
  }
  if (first.done) return fail(502, 'Il modulo di intelligenza ha restituito una risposta vuota, Signore. Riprovi.');

  const encoder = new TextEncoder();
  const firstChunk = first.value;
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(firstChunk));
        try {
          for await (const text of reply) controller.enqueue(encoder.encode(text));
        } catch (error) {
          if (stream.aborted && !timedOut) return; // il client ha chiuso la connessione
          console.error('AI stream interrupted:', error instanceof Error ? error.message : error);
          controller.enqueue(encoder.encode(timedOut ? TRUNCATED_NOTE : INTERRUPTED_NOTE));
        }
        controller.close();
      },
      cancel() {
        stream.abort();
      },
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
};

export const config: Config = {
  path: '/api/chat',
  method: 'POST',
  // Protegge i crediti IA da un uso anomalo.
  rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ['ip', 'domain'] },
};
