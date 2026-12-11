import type { AudioPlayer } from 'expo-audio';

export function startEngine(player: AudioPlayer) {
  player.loop = true;
  player.play();
}

export function tuneEngine(player: AudioPlayer, volume: number, rate: number) {
  player.volume = volume;
  player.shouldCorrectPitch = false;
  player.setPlaybackRate(rate);
}

export function playCue(player: AudioPlayer, volume: number) {
  player.volume = volume;
  void player.seekTo(0).then(() => player.play()).catch(() => {});
}
