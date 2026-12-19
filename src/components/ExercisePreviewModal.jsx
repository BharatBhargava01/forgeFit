'use client';

import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Dumbbell, ExternalLink, Flame, Loader2, Pause, Play, Sparkles, Video, X } from 'lucide-react';
import { Button, Badge, Tabs } from '@/components/ui';

export default function ExercisePreviewModal({ exercise, isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState('api-demo'); // 'api-demo' | '3d-video'
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1); // 1x, 0.5x
  const [mediaData, setMediaData] = useState(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const videoRef = useRef(null);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Fetch exercise media from free exercise APIs (WorkoutX / MuscleWiki / Free Exercise DB / Wger)
  useEffect(() => {
    if (!isOpen || !exercise?.name) return;

    let cancelled = false;
    setMediaLoading(true);
    setMediaError(null);
    setMediaData(null);
    setFrameIndex(0);

    const params = new URLSearchParams({
      name: exercise.name,
      equipment: exercise.equipment || '',
      muscle: exercise.muscles?.[0] || '',
    });

    fetch(`/api/exercises/media?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('No media found');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setMediaData(data);
          setMediaLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMediaError('Could not load exercise media from API.');
          setMediaLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, exercise?.name]);

  // Cycle multi-frame start/peak exercise photos smoothly
  useEffect(() => {
    if (!isOpen || activeTab !== 'api-demo' || !isPlaying) return;
    if (!mediaData || mediaData.mediaType !== 'frames' || mediaData.images.length < 2) return;

    const intervalMs = playbackSpeed === 0.5 ? 1600 : 850;
    const id = setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % mediaData.images.length);
    }, intervalMs);

    return () => clearInterval(id);
  }, [isOpen, activeTab, isPlaying, playbackSpeed, mediaData]);

  // Sync video element play/pause and playbackRate
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = playbackSpeed;
    if (isPlaying) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [isPlaying, playbackSpeed, mediaData]);

  if (!isOpen || !exercise) return null;

  const difficultyMap = {
    1: { label: 'Beginner', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    2: { label: 'Intermediate', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    3: { label: 'Advanced', color: 'bg-rose-500/20 text-rose-400 border-rose-500/30' }
  };

  const diffBadge = difficultyMap[exercise.difficulty] || difficultyMap[2];
  const primaryMuscle = exercise.muscles?.[0] || 'Full Body';
  const secondaryMuscles = (exercise.muscles || []).slice(1);

  // Technique Cues & Form Guide generator
  const getFormGuide = (ex) => {
    const name = (ex.name || '').toLowerCase();
    let cues = [
      { step: '01', title: '3D Joint Setup', desc: `Align joints safely. Adjust ${ex.equipment || 'equipment'} so your shoulders and hips remain braced throughout.` },
      { step: '02', title: 'Accurate Motion Path', desc: `Drive through ${primaryMuscle} along the optimal biomechanical axis. Keep tempo controlled without swinging.` },
      { step: '03', title: 'Breathing & Peak Drive', desc: 'Inhale on the stretch phase, and exhale powerfully as you drive into peak contraction.' }
    ];

    let proTip = `Focus on mind-muscle connection with your ${primaryMuscle}. Control the eccentric phase for 2-3 seconds for maximum hypertrophy.`;
    let commonMistake = 'Using excessive weight that compromises joint trajectory or rushing through reps without pausing at peak contraction.';

    if (name.includes('bench') || name.includes('push-up')) {
      cues[0].desc = 'Depress and retract scapulae tightly into the bench. Maintain slight arch in lumbar spine.';
      proTip = 'Keep elbows tucked at a 45-degree angle to the torso to maximize pectoral engagement and protect shoulders.';
      commonMistake = 'Flaring elbows out to 90 degrees or bouncing the bar off the ribcage.';
    } else if (name.includes('squat')) {
      cues[0].desc = 'Set feet shoulder-width apart, toes pointed slightly out. Brace core with intra-abdominal pressure.';
      proTip = 'Break at hips and knees simultaneously, driving knees out over toes while keeping chest upright.';
      commonMistake = 'Knee valgus (knees collapsing inward) or rounding the lumbar spine at depth.';
    } else if (name.includes('deadlift') || name.includes('rdl')) {
      cues[0].desc = 'Stand over mid-foot. Hinge backwards at hips with neutral spine and lat engagement.';
      proTip = 'Push the floor away with your legs rather than pulling with your upper back.';
      commonMistake = 'Rounding lower back or allowing weight to drift away from legs.';
    } else if (name.includes('curl')) {
      cues[0].desc = 'Pin elbows firmly against your torso. Stand tall with abs contracted.';
      proTip = 'Squeeze biceps hard at the peak of the curl without letting elbows drift forward.';
      commonMistake = 'Swinging hips for momentum or dropping weight rapidly on the downward phase.';
    }

    return { cues, proTip, commonMistake };
  };

  const formGuide = getFormGuide(exercise);
  
  // Resolved playable YouTube video ID from /api/exercises/media
  const embedVideoUrl = mediaData?.youtubeVideoId
    ? `https://www.youtube-nocookie.com/embed/${mediaData.youtubeVideoId}?rel=0&autoplay=1`
    : null;
  const video3DSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(exercise.name + ' exercise form tutorial')}`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fade-in">
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 bg-black/60 transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-3xl bg-surface border border-border rounded-lg overflow-hidden z-10 my-auto text-text-primary">
        
        {/* Top Header Bar */}
        <div className="flex items-start justify-between p-4 border-b border-border bg-surface-subtle">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge tone={exercise.difficulty === 1 ? 'success' : exercise.difficulty === 3 ? 'danger' : 'warning'}>
                {diffBadge.label}
              </Badge>
              <Badge tone="neutral">
                <Dumbbell className="w-3 h-3" strokeWidth={1.75} />
                {exercise.equipment}
              </Badge>
              <Badge tone="accent">{primaryMuscle}</Badge>
            </div>
            <h2 className="font-semibold text-lg text-text-primary">
              {exercise.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-surface text-text-muted hover:text-text-primary transition-colors cursor-pointer"
            title="Close modal (Esc)"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Exercise API Media & Video Display Area */}
        <div className="p-4 border-b border-border bg-background">
          
          {/* View Mode Toggle Header */}
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <Tabs
              value={activeTab}
              onChange={setActiveTab}
              items={[
                { value: 'api-demo', label: 'Demonstration' },
                { value: '3d-video', label: 'Video tutorial' },
              ]}
            />

            {activeTab === 'api-demo' && mediaData && (mediaData.mediaType === 'video' || mediaData.mediaType === 'frames') && (
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => setIsPlaying(!isPlaying)}>
                  {isPlaying ? <Pause className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Play className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  {isPlaying ? 'Pause' : 'Play'}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setPlaybackSpeed(playbackSpeed === 1 ? 0.5 : 1)}>
                  {playbackSpeed}x
                </Button>

                {mediaData.mediaType === 'frames' && (
                  <div className="flex items-center gap-1 bg-surface-subtle p-0.5 rounded-md border border-border">
                    <button
                      type="button"
                      onClick={() => { setIsPlaying(false); setFrameIndex(0); }}
                      className={`px-2 py-1 rounded-sm text-xs font-medium cursor-pointer ${frameIndex === 0 ? 'bg-surface text-text-primary border border-border' : 'text-text-muted hover:text-text-primary'}`}
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsPlaying(false); setFrameIndex(1); }}
                      className={`px-2 py-1 rounded-sm text-xs font-medium cursor-pointer ${frameIndex === 1 ? 'bg-surface text-text-primary border border-border' : 'text-text-muted hover:text-text-primary'}`}
                    >
                      Peak
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Render Exercise API Demo or YouTube Video */}
          {activeTab === 'api-demo' ? (
            <div className="relative w-full h-[280px] sm:h-[340px] rounded-md overflow-hidden border border-border bg-surface flex items-center justify-center select-none">
              {mediaLoading ? (
                <div className="flex flex-col items-center gap-2 text-text-muted">
                  <Loader2 className="w-6 h-6 animate-spin text-accent" />
                  <span className="text-xs font-medium">Loading exercise demonstration...</span>
                </div>
              ) : mediaError || !mediaData || mediaData.mediaType === 'none' ? (
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <AlertTriangle className="w-8 h-8 text-amber-400" />
                  <p className="text-xs text-text-secondary max-w-sm">
                    {mediaError || 'No API demonstration available for this exercise.'}
                  </p>
                  <button
                    onClick={() => setActiveTab('3d-video')}
                    className="px-4 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer transition-all"
                  >
                    Watch Video Tutorial Instead
                  </button>
                </div>
              ) : mediaData.mediaType === 'video' ? (
                <video
                  ref={videoRef}
                  src={mediaData.mediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : mediaData.mediaType === 'frames' ? (
                <div className="relative w-full h-full flex items-center justify-center bg-white/95">
                  <img
                    src={mediaData.images[frameIndex] || mediaData.mediaUrl}
                    alt={`${exercise.name} — ${frameIndex === 0 ? 'Start Position' : 'Peak Contraction'}`}
                    className="max-w-full max-h-full object-contain transition-opacity duration-200"
                  />
                  <div className="absolute bottom-3 left-3 text-[10px] font-bold bg-black/75  px-2.5 py-1 rounded-lg text-white border border-white/15">
                    {frameIndex === 0 ? 'Position 1: Start' : 'Position 2: Peak Contraction'}
                  </div>
                </div>
              ) : (
                <img
                  src={mediaData.mediaUrl}
                  alt={exercise.name}
                  className="max-w-full max-h-full object-contain bg-white/95"
                />
              )}

              {mediaData && (
                <div className="absolute top-3 right-3 text-[10px] bg-black/75  px-3 py-1 rounded-lg text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shadow-lg">
                  <Sparkles className="w-3 h-3 text-emerald-400" /> {mediaData.source}
                </div>
              )}
            </div>
          ) : (
            <div className="relative w-full h-[290px] sm:h-[350px] rounded-2xl overflow-hidden border border-border bg-slate-950 flex flex-col items-center justify-center">
              {mediaLoading ? (
                <div className="flex flex-col items-center gap-2 text-text-secondary">
                  <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
                  <span className="text-xs font-medium">Finding playable video tutorial...</span>
                </div>
              ) : embedVideoUrl ? (
                <iframe
                  src={embedVideoUrl}
                  title={`${exercise.name} Exercise Video Tutorial`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <Video className="w-8 h-8 text-orange-400" />
                  <p className="text-xs text-text-secondary max-w-sm">
                    Direct embed is unavailable for this exercise. Watch the tutorial directly on YouTube.
                  </p>
                  <a
                    href={video3DSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-xl cursor-pointer"
                  >
                    Watch on YouTube <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
              {embedVideoUrl && (
                <div className="absolute bottom-2 right-2 z-10">
                  <a
                    href={video3DSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-black/90 hover:bg-black text-white text-[11px] font-bold border border-white/20 shadow-xl cursor-pointer"
                  >
                    Open on YouTube <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Content Body: Muscles, Description, Form Cues */}
        <div className="p-5 max-h-[280px] overflow-y-auto space-y-5">
          
          {/* Target Muscles */}
          <div>
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider block mb-2">Targeted Muscle Groups</span>
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 text-xs font-bold flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 fill-orange-400" /> Primary: {primaryMuscle}
              </span>
              {secondaryMuscles.map((m) => (
                <span key={m} className="px-3 py-1 rounded-lg bg-white/5 text-text-secondary border border-border text-xs font-medium">
                  Synergist: {m}
                </span>
              ))}
            </div>
          </div>

          {/* Exercise Overview Description */}
          {exercise.description && (
            <div className="bg-white/5 rounded-xl p-4 border border-white/5">
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider block mb-1">Exercise Description</span>
              <p className="text-xs text-text-secondary leading-relaxed">
                {exercise.description}
              </p>
            </div>
          )}

          {/* Form Execution Cues */}
          <div>
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider block mb-3">3D Anatomical Technique Cues</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {formGuide.cues.map((item) => (
                <div key={item.step} className="bg-white/[0.03] rounded-xl p-3.5 border border-white/5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-orange-500/20 text-orange-400 text-[10px] font-extrabold flex items-center justify-center border border-orange-500/30">
                      {item.step}
                    </span>
                    <span className="text-xs font-bold text-white">{item.title}</span>
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed pt-1">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Pro Tips & Mistakes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Biomechanical Cue
              </div>
              <p className="text-xs text-emerald-200/80 leading-relaxed">
                {formGuide.proTip}
              </p>
            </div>

            <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-rose-400 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Form Deviation Warning
              </div>
              <p className="text-xs text-rose-200/80 leading-relaxed">
                {formGuide.commonMistake}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-white/[0.02] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer"
          >
            Close 3D Guide
          </button>
        </div>
      </div>
    </div>
  );
}
