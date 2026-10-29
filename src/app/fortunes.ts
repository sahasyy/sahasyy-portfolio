/*
 * What's inside the cookies. Written to be read on a two-inch slip by someone who didn't expect it:
 * small, specific nudges rather than predictions. Keep each under ~95 characters so it sets in three lines.
 */

export const FORTUNES = [
  "Text the friend you’ve been meaning to. They’ve been meaning to, too.",
  "The tenth version is where it starts to sound like you.",
  "Ask the follow-up question. That’s where people actually start talking.",
  "The bug is in the part you were sure about.",
  "Call someone who knew you before you were good at anything.",
  "Every city you leave keeps a little of you. Go back and visit it.",
  "Say the kind thing out loud. Thinking it doesn’t count.",
  "A dog has never once asked what you do for work. Be more like the dog.",
  "Season as you go. It works for soup, and for most plans.",
  "You don’t need a bigger idea. You need the small one, finished.",
  "Write down what today felt like. In a year it will read like a letter.",
  "Someone’s first day is today. Remember yours, and say hello.",
  "Ask why one more time than feels polite.",
  "The best meals are rarely the fanciest. They’re the ones someone made for you.",
  "Rewatch a film you loved at fifteen. You’ll meet who you were.",
  "Leave the code a little cleaner than you found it. The kitchen, too.",
  "If it scares you a little and helps someone a lot, say yes.",
  "Changing your mind in public is a skill. Practice on something small.",
  "Not every silence needs filling. Some of it is people thinking.",
  "Thank the person who explained it twice without sighing.",
  "Unpack the last box. You live here now.",
  "Learn the name of the street you walk every day. Then the tree on it.",
  "Most good things begin as a sketch on the back of something else.",
  "You will burn the first pancake. Everyone does. Make the second one.",
  "The question you think is obvious is the one the whole room is holding.",
  "Water the plant. Answer the email. Small kept promises add up to a person.",
  "An apology works best short, sincere, and without a “but.”",
  "Go somewhere new without a plan. Let the place introduce itself.",
  "Be patient with slow things: dough, friendships, anything worth learning.",
  "Make the thing you wish existed. Someone else has been wishing too.",
  "Everyone you admire once had to look up the basics. Ask freely.",
  "Draw the view from where you’re sitting. You’ll remember it better than a photo.",
  "Feed people. It’s the oldest way of telling them they matter.",
  "The detour is usually where the story is.",
  "Tell the person who helped you how it turned out. They still wonder.",
  "Measure twice, then trust your hand.",
  "Keep a list of what made you laugh this year. You’ll want it in February.",
  "Someone you’ll never meet is using a thing you made. Make the next one kinder.",
  "Read the poem out loud. Some lines only work in a voice.",
  "Home is sometimes a smell. Cook it when you miss it.",
  "Stay with the hard problem five minutes longer than is comfortable.",
  "You can be new somewhere and still belong there.",
] as const;

export type HindiWord = { word: string; latin: string; meaning: string };

/** The back of the slip. Common words, checked letter by letter; the meanings lean warm rather than literal. */
export const HINDI: readonly HindiWord[] = [
  { word: "जुगाड़", latin: "jugaad", meaning: "a clever fix made from whatever is at hand" },
  { word: "धैर्य", latin: "dhairya", meaning: "patience" },
  { word: "सुकून", latin: "sukoon", meaning: "a deep, settled calm" },
  { word: "अपनापन", latin: "apnapan", meaning: "the feeling of belonging" },
  { word: "जिज्ञासा", latin: "jigyasa", meaning: "curiosity" },
  { word: "उम्मीद", latin: "ummeed", meaning: "hope" },
  { word: "कोशिश", latin: "koshish", meaning: "an honest attempt" },
  { word: "यात्रा", latin: "yatra", meaning: "a journey" },
  { word: "दोस्ती", latin: "dosti", meaning: "friendship" },
  { word: "घर", latin: "ghar", meaning: "home" },
  { word: "मेहनत", latin: "mehnat", meaning: "hard work" },
  { word: "सपना", latin: "sapna", meaning: "a dream" },
  { word: "शुक्रिया", latin: "shukriya", meaning: "thank you" },
  { word: "चाय", latin: "chai", meaning: "tea, and a reason to sit together" },
  { word: "याद", latin: "yaad", meaning: "a memory, or the act of missing someone" },
  { word: "कहानी", latin: "kahani", meaning: "a story" },
  { word: "धीरे-धीरे", latin: "dheere-dheere", meaning: "slowly, little by little" },
  { word: "दिल", latin: "dil", meaning: "heart" },
];

export type Pull = { index: number; text: string; numbers: number[]; hindi: HindiWord; lean: number };

const KEY = "sahas:fortunes";
const random = (n: number) => Math.floor(Math.random() * n);

function shuffled(n: number, avoidFirst: number) {
  const bag = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = random(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  // The bag is drawn from the end; never open a fresh round with the fortune that closed the last one.
  if (n > 1 && bag[n - 1] === avoidFirst) [bag[0], bag[n - 1]] = [bag[n - 1], bag[0]];
  return bag;
}

// Without storage (private mode, blocked cookies) the bag lives for the page instead of across visits.
let fallback: { bag: number[]; last: number } = { bag: [], last: -1 };

function readBag() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // A different count means the list was edited since this visitor's last cookie, so their bag is stale.
    if (saved?.n === FORTUNES.length && Array.isArray(saved.bag) && saved.bag.every((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < FORTUNES.length))
      return { bag: saved.bag as number[], last: Number.isInteger(saved.last) ? saved.last as number : -1 };
  } catch {}
  return fallback;
}

/**
 * One cookie's worth: the next fortune from a shuffle bag (no repeats until every slip has been read),
 * six distinct lucky numbers from 1 to 49, a Hindi word that isn't the last one, and the slip's resting angle.
 * Call from an event handler only; it reads storage and rolls dice.
 */
export function pull(previous?: Pull | null): Pull {
  const { bag, last } = readBag();
  const next = bag.length ? [...bag] : shuffled(FORTUNES.length, last);
  const index = next.pop()!;
  fallback = { bag: next, last: index };
  try { localStorage.setItem(KEY, JSON.stringify({ n: FORTUNES.length, bag: next, last: index })); } catch {}

  const numbers: number[] = [];
  while (numbers.length < 6) { const n = 1 + random(49); if (!numbers.includes(n)) numbers.push(n); }
  let hindi = HINDI[random(HINDI.length)];
  while (hindi === previous?.hindi) hindi = HINDI[random(HINDI.length)];
  return { index, text: FORTUNES[index], numbers, hindi, lean: -1.8 + Math.random() * 2.8 };
}
