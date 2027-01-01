import { ROOMS, LIQUOR_NUMBER, DATE_NUMBER, CURTAIN_PASSWORD, TV_CHANNEL } from "./world.js";

export const ROOM_FALLBACK = {
  1: "A dim hallway with peeling paint. A desk sits against the wall, and flowers have been left on it.",
  2: "A bathroom that has not been cleaned in a long time. Graffiti covers the walls above the washbasin.",
  3: "A tired bar. The bartender works under a sign: beer $100, whiskey $100. A curtain hangs on one wall.",
  4: "The street outside the bar. A sign says a taxi can be hailed here.",
  5: "The back room of the bar. A doorman watches the stairs, and a television sits in the corner.",
  6: "A dumpster under a fire-escape ladder. The garbage looks worth a search.",
  7: "A shabby room. The far door is locked. Something useful may have been left behind.",
  8: "A narrow window ledge. The window looks into the locked room.",
  9: "An upstairs bedroom. A woman is here, and candy has been left in the room.",
  10: "A balcony above the dumpster. A billboard shows in the distance. The west side is a drop to the ledge.",
  11: "A downtown street. A sign says a taxi can be hailed here.",
  12: "A quickie marriage center. The officiant will marry a couple for $1000, and the honeymoon suite costs $2000 more.",
  13: "The casino floor. Slot machines take $100 a pull.",
  14: "The blackjack room. Bets are in $100 steps.",
  15: "The hotel lobby. A large plant stands in the corner.",
  16: "The honeymoon suite. A wide bed sits against the wall.",
  17: "A hotel hallway. An ashtray stands near the suite door.",
  18: "The honeymoon balcony. A radio sits near a peephole in the fence.",
  19: "The registration desk. A clerk watches the penthouse elevator and its button.",
  20: "A phone booth. A number is written by the phone: call 555-6969.",
  21: "The disco. Music, a waitress, and a woman who is not looking for a speech.",
  22: "A residential street outside the disco. A man sits by the doorway. A sign says a taxi can be hailed here.",
  23: "The disco entrance. The door west stays shut unless a passcard is shown.",
  24: "A pharmacy. Protection is sold at the counter for $100. The rack is not a library.",
  25: "The penthouse foyer. A stair goes up, and the kitchen is east.",
  26: "A warm jacuzzi. A woman is resting here.",
  27: "The penthouse kitchen. A cabinet is mounted high over the sink.",
  28: "A closed garden. The way in has vanished. A stool, a hammer, and a mushroom are here.",
  29: "The penthouse living room. A closet stands on one wall.",
  30: "The penthouse porch. The phone here only takes incoming calls.",
};

export function roomDescription(room, generated) {
  if (generated && generated.trim()) return generated.trim();
  return ROOM_FALLBACK[room] || ROOMS[room].short;
}

export function castLine(card, action) {
  const name = card?.name || "Someone";
  return `${name} ${action}`;
}

export const CLUES = {
  graffiti: `The graffiti includes a password: ${CURTAIN_PASSWORD}.`,
  radio: `The radio ad says: call ${LIQUOR_NUMBER} for liquor delivery.`,
  phone: `One number is still legible: ${DATE_NUMBER}.`,
  taxi: "The sign says a taxi can be hailed here.",
  passcard: "The sign says entry is by passcard, for club members and their guests.",
  newspaper: "The paper says to play the slots and to play 21 in the casino.",
  magazine: "The magazine says gifts, a dance, and wine all matter later in the evening.",
  billboard: "The billboard advertises the disco.",
  sink: "A sign by the sink says the water must be turned on or off.",
  tv6: `Channel ${TV_CHANNEL} holds the doorman's attention.`,
};

export function lockedCluePresent(kind, text) {
  const value = String(text || "");
  if (kind === "radio") return value.includes(LIQUOR_NUMBER);
  if (kind === "phone") return value.includes(DATE_NUMBER);
  if (kind === "graffiti") return value.toUpperCase().includes(CURTAIN_PASSWORD);
  if (kind === "tv6") return /channel\s*6/i.test(value) || value.includes("doorman") || value.includes("attention");
  return value.length > 0;
}
