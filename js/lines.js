/* lines.js — pool of romantic one-liners; one is picked at random per visitor */

const ROMANTIC_LINES = [
  "every petal falls exactly where love said it would",
  "the garden keeps what the heart plants",
  "you were the bloom the dark was waiting for",
  "even the stars leaned in to watch you grow",
  "some hearts are gardens; yours is mine",
  "the eye remembers what the mind forgets — you",
  "roses fall, but the meaning stays",
  "you turned ordinary light into a season",
  "a thousand particles, and every one chose you",
  "the garden is never the same since you arrived",
  "petals are just love with somewhere to land",
  "the dark leaned closer when you walked in",
  "grow where you are planted — I already did, for you",
  "the eye blinks, but it never stops seeing you",
  "beauty is just attention paying attention",
  "you are the reason the dark has color",
  "every flower in this garden is a small yes",
  "the night wrote your name in fireflies",
  "love is the only math that never closes",
  "i counted petals so you wouldn't have to — all of them, for you",
  "the wind learned tenderness from your name",
  "somewhere a flower is blushing because of you",
  "the garden dreams in the color of your eyes",
  "even the thorn apologized for touching you",
  "you make the ordinary extraordinary, quietly",
  "the eye saw you first — before the light did",
  "a field of small loves, and you are the sun",
  "the petals fall like slow applause",
  "nothing in this garden blooms without you",
  "you arrived, and the whole dark leaned in",
  "the flowers whisper your name when the wind forgets",
  "i would plant a thousand gardens to find you once",
  "the eye is still open. it is still yours",
  "beauty fades; the way you see it doesn't",
  "the garden grows louder every time you return",
  "you are the season this place was saving",
  "the dark is just a garden waiting to bloom",
  "every particle here is a small part of saying your name",
  "the rose doesn't hurry. neither does love",
  "somewhere, always, a flower turns toward you"
];

function pickLine() {
  return ROMANTIC_LINES[(Math.random() * ROMANTIC_LINES.length) | 0];
}
