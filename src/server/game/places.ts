/**
 * A place is where one card lies in front of a player. The first card's place
 * has the same name as the player ("anna"), and with two cards each there's a
 * second one next to it ("anna#1"). Everybody sees the first card on the left.
 */
export const CARDS_EACH = [1, 2] as const;
export type CardsEach = (typeof CARDS_EACH)[number];

export const placesOf = (playerId: string, cardsEach: number): string[] =>
  Array.from({ length: cardsEach }, (_, i) => (i ? `${playerId}#${i}` : playerId));

export const allPlaces = (seats: string[], cardsEach: number) =>
  seats.flatMap((id) => placesOf(id, cardsEach));

export const ownerOf = (place: string) => place.split("#")[0]!;

export const sideOf = (place: string): "left" | "right" => (place.includes("#") ? "right" : "left");
