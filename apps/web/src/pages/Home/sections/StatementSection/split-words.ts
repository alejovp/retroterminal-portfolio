export function splitWords(sentence: string): string[] {
  return sentence.split(' ').filter((word) => word.length > 0);
}
