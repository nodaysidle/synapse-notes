import { useState, useRef, useEffect, useCallback } from 'react';

interface AudioPlayerProps {
    audioUrl: string;
    duration?: number;
}

const SPEEDS = [1, 1.25, 1.5, 2];

function formatClock(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function AudioPlayer({ audioUrl, duration }: AudioPlayerProps) {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [playbackSpeed, setPlaybackSpeed] = useState(1);
    const [totalDuration, setTotalDuration] = useState(duration || 0);

    const togglePlayPause = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.paused) {
            void audio.play().catch(() => {});
        } else {
            audio.pause();
        }
    }, []);

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const seekTime = parseFloat(e.target.value);
        if (audioRef.current && Number.isFinite(seekTime)) {
            audioRef.current.currentTime = seekTime;
            setCurrentTime(seekTime);
        }
    };

    const handleSpeedChange = (speed: number) => {
        setPlaybackSpeed(speed);
        if (audioRef.current) {
            audioRef.current.playbackRate = speed;
        }
    };

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = playbackSpeed;
        }
    }, [playbackSpeed]);

    useEffect(() => {
        setCurrentTime(0);
        setIsPlaying(false);
        setTotalDuration(duration || 0);
    }, [audioUrl, duration]);

    return (
        <div className="rounded-2xl border border-accent/20 bg-[#0A0A0F]/80 p-4 shadow-elevation-2 backdrop-blur-glass">
            <audio
                ref={audioRef}
                src={audioUrl}
                onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
                onLoadedMetadata={() => {
                    const d = audioRef.current?.duration;
                    if (d && Number.isFinite(d)) setTotalDuration(d);
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => {
                    setIsPlaying(false);
                    setCurrentTime(0);
                    if (audioRef.current) audioRef.current.currentTime = 0;
                }}
                preload="metadata"
            />

            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-[#0A0A0F] shadow-glow transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                    {isPlaying ? (
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <rect x="6" y="5" width="4" height="14" rx="1" />
                            <rect x="14" y="5" width="4" height="14" rx="1" />
                        </svg>
                    ) : (
                        <svg className="ml-0.5 h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M8 5.5v13a1 1 0 001.53.85l10.2-6.5a1 1 0 000-1.7L9.53 4.65A1 1 0 008 5.5z" />
                        </svg>
                    )}
                </button>

                <div className="min-w-0 flex-1">
                    <input
                        type="range"
                        min="0"
                        max={totalDuration || 0}
                        step="0.1"
                        value={Math.min(currentTime, totalDuration || 0)}
                        onChange={handleSeek}
                        className="w-full accent-[#C8FF00]"
                        aria-label="Seek audio"
                    />
                    <div className="mt-1 flex justify-between text-xs tabular-nums text-md3-on-surface-variant">
                        <span>{formatClock(currentTime)}</span>
                        <span>{formatClock(totalDuration)}</span>
                    </div>
                </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-3" role="group" aria-label="Playback speed">
                <span className="mr-1 text-xs text-md3-on-surface-variant">Speed</span>
                {SPEEDS.map((speed) => (
                    <button
                        key={speed}
                        type="button"
                        onClick={() => handleSpeedChange(speed)}
                        aria-pressed={playbackSpeed === speed}
                        aria-label={`Set playback speed to ${speed}x`}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] ${
                            playbackSpeed === speed
                                ? 'bg-accent text-[#0A0A0F]'
                                : 'border border-white/10 text-md3-on-surface-variant hover:border-accent/40 hover:text-white'
                        }`}
                    >
                        {speed}x
                    </button>
                ))}
            </div>
        </div>
    );
}
