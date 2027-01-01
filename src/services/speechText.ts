/** Converte una risposta (eventualmente in markdown) in testo adatto alla sintesi vocale. */
export function toSpeechText(text: string): string {
  return text
    .replace(/```[\s\S]*?(```|$)/g, '\nIl codice è a schermo, Signore.\n')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link a schermo')
    .replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/gm, '')
    .replace(/^\s*\|(.*)\|\s*$/gm, (_, row: string) => `${row.split('|').map(cell => cell.trim()).join(', ')}.`)
    .replace(/^\s{0,3}(#{1,6}|>)\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/\*(\S[^*\n]*)\*/g, '$1')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
