export function splitIntoTwoRows<T>(items: T[]): [T[], T[]] {
  const firstRowLength = Math.ceil(items.length / 2);

  return [items.slice(0, firstRowLength), items.slice(firstRowLength)];
}
