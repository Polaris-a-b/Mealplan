/**
 * NOT loaded by Deno or the Supabase edge runtime (nothing imports this file).
 *
 * The app's `npm run typecheck` (tsc) includes every .ts file in the repository, this folder
 * too, and tsc knows neither the Deno global nor the npm: packages the functions import through
 * each function's deno.json. These minimal declarations cover exactly what the functions use,
 * so the app's typecheck also checks the backend. Under Deno the real types apply:
 *   deno check --config supabase/functions/decide/deno.json supabase/functions/decide/index.ts
 */

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): unknown;
};

declare module '@anthropic-ai/sdk' {
  interface ClientOptions {
    apiKey?: string;
    maxRetries?: number;
    timeout?: number;
  }

  interface RequestOptions {
    timeout?: number;
    maxRetries?: number;
    signal?: AbortSignal;
  }

  interface TextBlock {
    type: 'text';
    text: string;
  }

  interface OtherBlock {
    type: 'thinking' | 'redacted_thinking' | 'tool_use' | 'server_tool_use';
  }

  interface Message {
    id: string;
    content: (TextBlock | OtherBlock)[];
    stop_reason: 'end_turn' | 'max_tokens' | 'stop_sequence' | 'tool_use' | 'pause_turn' | 'refusal' | null;
    usage: { input_tokens: number; output_tokens: number };
  }

  interface MessageCreateParams {
    model: string;
    max_tokens: number;
    system?: string;
    messages: { role: 'user' | 'assistant'; content: string }[];
    thinking?: { type: 'adaptive' } | { type: 'disabled' };
    output_config?: {
      effort?: 'low' | 'medium' | 'high';
      format?: { type: 'json_schema'; schema: Record<string, unknown> };
    };
  }

  class APIError extends Error {
    readonly status: number | undefined;
  }
  class APIConnectionError extends APIError {}
  class RateLimitError extends APIError {}

  export default class Anthropic {
    constructor(options?: ClientOptions);
    messages: { create(params: MessageCreateParams, options?: RequestOptions): Promise<Message> };
    static APIError: typeof APIError;
    static APIConnectionError: typeof APIConnectionError;
    static RateLimitError: typeof RateLimitError;
  }
}
