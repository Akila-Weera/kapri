const cache: Record<string, HTMLAudioElement> = {};

function play(src: string, volume = 0.5) {
  try {
    if (!cache[src]) {
      cache[src] = new Audio(src);
    }
    const audio = cache[src];
    audio.currentTime = 0;
    audio.volume = volume;
    audio.play().catch(() => { /* autoplay policy — ignore */ });
  } catch { /* ignore */ }
}

export const sfx = {
  pop:  () => play('./sfx/pop.mp3', 0.45),
  cute: () => play('./sfx/cute.mp3', 0.5),
};
