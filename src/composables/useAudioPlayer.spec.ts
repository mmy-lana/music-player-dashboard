import { describe, it, expect, vi, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Track } from '@/types'

type Listener = () => void

class MockAudio {
  src = ''
  currentTime = 0
  duration = Number.NaN
  volume = 1
  paused = true
  playResult: Promise<void> = Promise.resolve()
  loadCalls = 0
  playCalls = 0
  pauseCalls = 0
  private listeners = new Map<string, Listener[]>()

  addEventListener(type: string, callback: Listener): void {
    const list = this.listeners.get(type) ?? []
    list.push(callback)
    this.listeners.set(type, list)
  }

  removeEventListener(type: string, callback: Listener): void {
    const list = this.listeners.get(type) ?? []
    this.listeners.set(type, list.filter((cb) => cb !== callback))
  }

  emit(type: string): void {
    for (const callback of this.listeners.get(type) ?? []) callback()
  }

  load(): void {
    this.loadCalls += 1
  }

  play(): Promise<void> {
    this.playCalls += 1
    this.paused = false
    return this.playResult
  }

  pause(): void {
    this.pauseCalls += 1
    this.paused = true
  }
}

let mock: MockAudio

async function setup() {
  vi.resetModules()
  mock = new MockAudio()
  vi.stubGlobal('Audio', function AudioStub() {
    return mock
  })
  setActivePinia(createPinia())

  const { useAudioStore } = await import('@/stores/audioStore')
  const { usePlaylistStore } = await import('@/stores/playlistStore')
  const { useAudioPlayer } = await import('@/composables/useAudioPlayer')

  const audioStore = useAudioStore()
  const playlistStore = usePlaylistStore()
  const player = useAudioPlayer()
  return { audioStore, playlistStore, player }
}

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: 'track-x',
    title: 'Neon Horizon',
    artist: 'Cyber Pulse',
    album: 'Retro Future Vol. 1',
    duration: 372,
    coverUrl: 'https://example.com/cover.jpg',
    audioUrl: 'https://example.com/audio.mp3',
    ...overrides,
  }
}

describe('useAudioPlayer', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('playTrack loads a new track and enters playing state', async () => {
    const { audioStore, player } = await setup()
    const track = makeTrack({ id: 'track-a', audioUrl: 'https://example.com/a.mp3' })

    player.playTrack(track)

    expect(audioStore.currentTrack?.id).toBe('track-a')
    expect(mock.src).toBe('https://example.com/a.mp3')
    expect(mock.loadCalls).toBe(1)
    await vi.waitFor(() => expect(audioStore.isPlaying).toBe(true))
  })

  it('playTrack on the current track does not reload the source', async () => {
    const { audioStore, player } = await setup()
    const track = makeTrack({ id: 'track-a' })

    player.playTrack(track)
    audioStore.currentTime = 42
    player.playTrack(track)

    expect(mock.loadCalls).toBe(1)
    expect(audioStore.currentTime).toBe(42)
  })

  it('togglePlayPause with no current track starts the first playlist track', async () => {
    const { audioStore, playlistStore, player } = await setup()

    player.togglePlayPause()

    expect(audioStore.currentTrack?.id).toBe(playlistStore.tracks[0].id)
    await vi.waitFor(() => expect(audioStore.isPlaying).toBe(true))
  })

  it('togglePlayPause pauses while playing and resumes while paused', async () => {
    const { audioStore, player } = await setup()
    player.playTrack(makeTrack({ id: 'track-a' }))
    await vi.waitFor(() => expect(audioStore.isPlaying).toBe(true))

    player.togglePlayPause()
    expect(audioStore.isPlaying).toBe(false)
    expect(mock.pauseCalls).toBe(1)

    player.togglePlayPause()
    await vi.waitFor(() => expect(audioStore.isPlaying).toBe(true))
    expect(mock.playCalls).toBe(2)
  })

  it('seek moves the element and the store', async () => {
    const { audioStore, player } = await setup()
    player.playTrack(makeTrack({ id: 'track-a' }))

    player.seek(75)

    expect(mock.currentTime).toBe(75)
    expect(audioStore.currentTime).toBe(75)
  })

  it('playNext advances through the playlist and wraps around', async () => {
    const { audioStore, playlistStore, player } = await setup()
    player.playTrack(playlistStore.tracks[0])

    player.playNext()
    expect(audioStore.currentTrack?.id).toBe(playlistStore.tracks[1].id)

    player.playTrack(playlistStore.tracks[playlistStore.tracks.length - 1])
    player.playNext()
    expect(audioStore.currentTrack?.id).toBe(playlistStore.tracks[0].id)
  })

  it('playNext with shuffle picks the random index', async () => {
    const { audioStore, playlistStore, player } = await setup()
    player.playTrack(playlistStore.tracks[0])
    audioStore.toggleShuffle()
    vi.spyOn(Math, 'random').mockReturnValue(0.6)

    player.playNext()

    expect(audioStore.currentTrack?.id).toBe(
      playlistStore.tracks[Math.floor(0.6 * playlistStore.tracks.length)].id,
    )
  })

  it('playPrevious restarts the current track past 3 seconds', async () => {
    const { audioStore, playlistStore, player } = await setup()
    player.playTrack(playlistStore.tracks[2])
    audioStore.currentTime = 10

    player.playPrevious()

    expect(audioStore.currentTrack?.id).toBe(playlistStore.tracks[2].id)
    expect(audioStore.currentTime).toBe(0)
  })

  it('playPrevious steps back and wraps before the first track', async () => {
    const { audioStore, playlistStore, player } = await setup()
    player.playTrack(playlistStore.tracks[1])

    player.playPrevious()
    expect(audioStore.currentTrack?.id).toBe(playlistStore.tracks[0].id)

    player.playPrevious()
    expect(audioStore.currentTrack?.id).toBe(
      playlistStore.tracks[playlistStore.tracks.length - 1].id,
    )
  })

  it('a rejected play() keeps playback stopped and warns', async () => {
    const { audioStore, player } = await setup()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    mock.playResult = Promise.reject(new Error('autoplay blocked'))

    player.playTrack(makeTrack({ id: 'track-a' }))

    await vi.waitFor(() => expect(warn).toHaveBeenCalled())
    expect(audioStore.isPlaying).toBe(false)
  })

  it('media events sync time and duration into the store', async () => {
    const { audioStore, player } = await setup()
    player.playTrack(makeTrack({ id: 'track-a', duration: 372 }))

    mock.currentTime = 63
    mock.emit('timeupdate')
    expect(audioStore.currentTime).toBe(63)

    mock.duration = 240
    mock.emit('loadedmetadata')
    expect(audioStore.duration).toBe(240)

    mock.duration = Number.NaN
    mock.emit('loadedmetadata')
    expect(audioStore.duration).toBe(372)
  })

  it('volume and mute watchers drive the element volume', async () => {
    const { audioStore, player } = await setup()
    player.playTrack(makeTrack({ id: 'track-a' }))

    audioStore.setVolume(50)
    await vi.waitFor(() => expect(mock.volume).toBeCloseTo(0.5))

    audioStore.toggleMute()
    await vi.waitFor(() => expect(mock.volume).toBe(0))

    audioStore.toggleMute()
    await vi.waitFor(() => expect(mock.volume).toBeCloseTo(0.5))
  })
})
