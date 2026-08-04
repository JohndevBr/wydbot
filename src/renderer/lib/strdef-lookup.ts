import { logger } from './logger';

let messages: string[] | null = null;

export const initStrdefLookup = async (): Promise<void> => {
  if (messages) return;
  messages = await window.wydAPI.loadStrdef();
  logger.log(`[STRDEF] Loaded ${messages.length} server messages`);
};

export const getServerMessage = (code: number): string => {
  const fallback = `[#${code}]`;
  if (!messages) return fallback;

  const msgIndex = code + 1000;
  if (msgIndex < 0 || msgIndex >= messages.length) return fallback;

  const text = messages[msgIndex];
  return text && text.length > 0 ? text : fallback;
};
