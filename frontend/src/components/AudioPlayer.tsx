import { useState, useRef, useEffect, useCallback } from 'react';
import { hapticSelect } from '../lib/haptics';
import { formatClock } from '../utils/formatting';

interface AudioPlayerProps {
    audioUrl: string;
    duration?: number;
}

const SPEEDS = [1, 1.25, 1.5, 2];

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
        hapticSelect();
        setPlaybackSpeed(speed);
        if (audioRef.current) {
            audioRef.current.playbackRate = speed;
        }
    };

    // A new recording resets the element's speed, so it is set again for each.
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = playbackSpeed;
        }
    }, [playbackSpeed, audioUrl]);

    useEffect(() => {
        audioRef.current?.pause();
        setCurrentTime(0);
        setIsPlaying(false);
    }, [audioUrl]);

    useEffect(() => {
        setTotalDuration(duration || 0);
    }, [audioUrl, duration]);

    return (
        <div className="card p-3.5">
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
                    className="btn-primary flex h-12 w-12 shrink-0 items-center justify-center"
                >
                    {isPlaying ? (
                        <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <rect x="6" y="5" width="4" height="14" rx="1" />
                            <rect x="14" y="5" width="4" height="14" rx="1" />
                        </svg>
                    ) : (
                        <svg className="ml-0.5 h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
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
                        className="seek h-10 w-full touch-pan-y"
                        aria-label="Recording position"
                    />
                    <div className="-mt-1 flex justify-between text-[11px] font-medium tabular-nums text-md3-on-surface-variant">
                        <span>{formatClock(currentTime)}</span>
                        <span>{formatClock(totalDuration)}</span>
                    </div>
                </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-md3-outline-variant/60 pt-2.5" role="group" aria-label="Playback speed">
                <span className="text-xs font-medium text-md3-on-surface-variant">Speed</span>
                <div className="flex flex-wrap items-center gap-1">
                    {SPEEDS.map((speed) => (
                        <button
                            key={speed}
                            type="button"
                            onClick={() => handleSpeedChange(speed)}
                            aria-pressed={playbackSpeed === speed}
                            aria-label={`${speed}x speed`}
                            className={`min-h-[40px] min-w-[44px] rounded-full px-2.5 text-xs font-semibold tabular-nums transition-colors ${
                                playbackSpeed === speed
                                    ? 'bg-md3-primary-container text-md3-on-primary-container'
                                    : 'text-md3-on-surface-variant active:bg-md3-on-surface/10'
                            }`}
                        >
                            {speed}x
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
