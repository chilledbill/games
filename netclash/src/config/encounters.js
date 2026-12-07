export function encounter(wave) {
  const boss = wave % 3 === 0;
  return {
    title: boss ? "BRUTE WAVE" : "WAVE " + wave,
    groups: [
      ["chaser", Math.min(2 + wave, 7) - (boss ? 2 : 0)],
      ["shooter", Math.min(Math.floor(wave / 2), 4)],
      ["brute", boss ? Math.min(2, Math.floor(wave / 3)) : 0],
    ],
  };
}
