export function formatUserError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(err instanceof Error)) {
    return fallback;
  }
  const msg = err.message.trim();
  if (!msg) return fallback;

  if (msg.startsWith('{') && msg.endsWith('}')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string };
      const inner = parsed.error || '';
      if (inner.toLowerCase().includes('missing or insufficient permissions')) {
        return 'You do not have permission to perform this action on the selected group.';
      }
      if (inner.toLowerCase().includes('offline')) {
        return 'Connection lost. Check your internet connection and try again.';
      }
      if (inner.toLowerCase().includes('quota')) {
        return 'Daily database limit reached. Please try again later.';
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  return msg;
}
