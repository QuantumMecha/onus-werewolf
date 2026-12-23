/** "Anna", "Anna and Bob", "Anna, Bob and Cleo". */
export function list(names: string[]) {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
