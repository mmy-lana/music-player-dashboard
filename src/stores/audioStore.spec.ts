import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAudioStore } from '@/stores/audioStore'
import type { Track } from '@/types'

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: 'track-1',
    title: 'Neon Horizon',
    artist: 'Cyber Pulse',
    album: 'Retro Future Vol. 1',
    duration: 372,
    coverUrl: 'https://example.com/cover.jpg',
    audioUrl: 'https://example.com/audio.mp3',
    ...overrides,
  }
}

describe('audioStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('setTrack adopts the track, resets time and takes its duration', () => {
    const store = useAudioStore()
    store.currentTime = 55
    store.setTrack(makeTrack({ id: 'track-9', duration: 240 }))

    expect(store.currentTrack?.id).toBe('track-9')
    expect(store.currentTime).toBe(0)
    expect(store.duration).toBe(240)
  })

  it('setPlaying and togglePlay drive isPlaying', () => {
    const store = useAudioStore()
    expect(store.isPlaying).toBe(false)

    store.togglePlay()
    expect(store.isPlaying).toBe(true)

    store.togglePlay()
    expect(store.isPlaying).toBe(false)

    store.setPlaying(true)
    expect(store.isPlaying).toBe(true)
  })

  it('setVolume clamps to 0-100', () => {
    const store = useAudioStore()

    store.setVolume(150)
    expect(store.volume).toBe(100)

    store.setVolume(-20)
    expect(store.volume).toBe(0)

    store.setVolume(40)
    expect(store.volume).toBe(40)
  })

  it('setVolume above zero unmutes, zero keeps the mute flag', () => {
    const store = useAudioStore()
    store.toggleMute()
    expect(store.isMuted).toBe(true)

    store.setVolume(0)
    expect(store.isMuted).toBe(true)

    store.setVolume(30)
    expect(store.isMuted).toBe(false)
  })

  it('toggleRepeat cycles off -> all -> one -> off', () => {
    const store = useAudioStore()
    expect(store.repeatMode).toBe('off')

    store.toggleRepeat()
    expect(store.repeatMode).toBe('all')

    store.toggleRepeat()
    expect(store.repeatMode).toBe('one')

    store.toggleRepeat()
    expect(store.repeatMode).toBe('off')
  })

  it('toggleShuffle and toggleMute flip their flags', () => {
    const store = useAudioStore()

    store.toggleShuffle()
    expect(store.isShuffle).toBe(true)
    store.toggleShuffle()
    expect(store.isShuffle).toBe(false)

    store.toggleMute()
    expect(store.isMuted).toBe(true)
    store.toggleMute()
    expect(store.isMuted).toBe(false)
  })

  it('formats current time and duration as m:ss', () => {
    const store = useAudioStore()

    store.currentTime = 125
    store.duration = 372
    expect(store.formattedCurrentTime).toBe('2:05')
    expect(store.formattedDuration).toBe('6:12')

    store.currentTime = 5
    expect(store.formattedCurrentTime).toBe('0:05')
  })

  it('formats invalid times as 0:00', () => {
    const store = useAudioStore()

    store.currentTime = Number.NaN
    expect(store.formattedCurrentTime).toBe('0:00')
  })
})
