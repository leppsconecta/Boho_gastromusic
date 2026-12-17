/**
 * Emite sinal leve de invalidação via Supabase Realtime Broadcast (sem dados sensíveis).
 * Falha silenciosamente para nunca impactar a resposta da API principal.
 */
export async function emitPanelSync(moduleName, action = 'change') {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !serviceKey || !moduleName) return;

  try {
    await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: [
          {
            topic: 'painel:sync',
            event: 'sync',
            payload: { module: moduleName, action, ts: Date.now() }
          }
        ]
      }),
      signal: AbortSignal.timeout(1500)
    });
  } catch {
    // Sinalização best-effort; revalidação por foco/visibilidade garante consistência
  }
}
