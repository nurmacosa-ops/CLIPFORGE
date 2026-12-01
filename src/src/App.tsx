import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Clock,
  CreditCard,
  Download,
  FileText,
  Film,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Link2,
  Pause,
  Play,
  Plus,
  Scissors,
  Server,
  Settings,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Video,
  Zap,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  AspectPreset,
  CaptionPreset,
  CaptionSegment,
  ClipItem,
  NavScreen,
  ProjectItem,
  StudioSettings,
} from './types';
import {
  buildFfmpegCommand,
  buildSrtContent,
  formatTimecode,
  generateLocalSmartClips,
  triggerTextDownload,
} from './utils/media';

const STORAGE_KEYS = {
  projects: 'clipforge_projects_v1',
  clips: 'clipforge_clips_v1',
  settings: 'clipforge_settings_v1',
  activeProjectId: 'clipforge_active_project_v1',
  activeClipId: 'clipforge_active_clip_v1',
};

const DEFAULT_SETTINGS: StudioSettings = {
  workerBaseUrl: 'https://clipforge-zs2b.onrender.com',
  autoDetectClips: true,
  targetClipCount: 4,
  minClipSec: 15,
  maxClipSec: 45,
  defaultAspect: '9:16',
  defaultCaptionPreset: 'hormozi',
  burnSubtitlesByDefault: true,
  creatorWatermark: '@panthe_clips',
  planTier: 'Creator Free',
  monthlyCreditsUsed: 18,
  monthlyCreditsLimit: 120,
};

const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: 'proj-demo-1',
    name: 'High-Retention Hook Breakdown',
    sourceType: 'sample',
    sourceLabel: 'Sample Timeline (02:00)',
    durationSec: 120,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-11-28',
    clipsCount: 3,
  },
  {
    id: 'proj-demo-2',
    name: 'Creator Stream Highlights & Punchlines',
    sourceType: 'sample',
    sourceLabel: 'Sample Stream VOD (03:00)',
    durationSec: 180,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-11-30',
    clipsCount: 1,
  },
];

const INITIAL_CLIPS: ClipItem[] = [
  {
    id: 'clip-demo-1',
    projectId: 'proj-demo-1',
    title: 'Cold Open Hook & Core Thesis #1',
    startSec: 4,
    endSec: 34,
    viralityScore: 95,
    hookReason: 'Immediate curiosity question with crisp pacing',
    aspectRatio: '9:16',
    captionPreset: 'hormozi',
    status: 'ready',
    createdAt: '2026-11-28',
    captions: [
      { id: 'c1-1', startSec: 0, endSec: 9, text: 'MOST CLIPS DIE IN THE FIRST 3 SECONDS', highlightWord: '3 SECONDS' },
      { id: 'c1-2', startSec: 9, endSec: 21, text: 'Cut the intro throat-clearing and hit the payoff first.', highlightWord: 'PAYOFF' },
      { id: 'c1-3', startSec: 21, endSec: 30, text: 'Watch how retention jumps when every line earns the next.', highlightWord: 'RETENTION' },
    ],
  },
  {
    id: 'clip-demo-2',
    projectId: 'proj-demo-1',
    title: 'Pattern Interrupt & Key Proof #2',
    startSec: 42,
    endSec: 74,
    viralityScore: 91,
    hookReason: 'Sharp visual and tonal pivot mid-segment',
    aspectRatio: '9:16',
    captionPreset: 'neon-pop',
    status: 'ready',
    createdAt: '2026-11-28',
    captions: [
      { id: 'c2-1', startSec: 0, endSec: 10, text: 'HERE IS THE PART NOBODY TELLS YOU', highlightWord: 'NOBODY' },
      { id: 'c2-2', startSec: 10, endSec: 22, text: 'Short captions keep eyes locked on the frame.', highlightWord: 'LOCKED' },
      { id: 'c2-3', startSec: 22, endSec: 32, text: 'Test two hooks and double down on the winner.', highlightWord: 'WINNER' },
    ],
  },
  {
    id: 'clip-demo-3',
    projectId: 'proj-demo-1',
    title: 'Final Takeaway & Punchline #3',
    startSec: 82,
    endSec: 114,
    viralityScore: 88,
    hookReason: 'High-impact closer built for shares and saves',
    aspectRatio: '9:16',
    captionPreset: 'minimal-clean',
    status: 'ready',
    createdAt: '2026-11-28',
    captions: [
      { id: 'c3-1', startSec: 0, endSec: 11, text: 'Consistency beats luck when your cut is tight.', highlightWord: 'TIGHT' },
      { id: 'c3-2', startSec: 11, endSec: 22, text: 'Export clean SRTs and lock your vertical framing.', highlightWord: 'FRAMING' },
      { id: 'c3-3', startSec: 22, endSec: 32, text: 'Ship the clip and review the first-hour curve.', highlightWord: 'CURVE' },
    ],
  },
  {
    id: 'clip-demo-4',
    projectId: 'proj-demo-2',
    title: 'Live Reaction Peak Moment #1',
    startSec: 18,
    endSec: 52,
    viralityScore: 93,
    hookReason: 'High-energy reaction spike with rapid dialogue',
    aspectRatio: '9:16',
    captionPreset: 'hormozi',
    status: 'ready',
    createdAt: '2026-11-30',
    captions: [
      { id: 'c4-1', startSec: 0, endSec: 11, text: 'NO WAY THAT ACTUALLY HAPPENED LIVE', highlightWord: 'LIVE' },
      { id: 'c4-2', startSec: 11, endSec: 23, text: 'Keep the reaction tight and trim dead air.', highlightWord: 'TRIM' },
      { id: 'c4-3', startSec: 23, endSec: 34, text: 'Drop the punchline right before the loop resets.', highlightWord: 'LOOP' },
    ],
  },
];

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/storage errors safely
  }
}

const NAV_ITEMS: { id: NavScreen; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'upload', label: 'Upload & Ingest', icon: Upload },
  { id: 'monitor', label: 'Clip Monitor', icon: Clapperboard },
  { id: 'gallery', label: 'Clips Gallery', icon: Film },
  { id: 'subtitles', label: 'Subtitles Editor', icon: Subtitles },
  { id: 'export', label: 'Export & Render', icon: Download },
  { id: 'settings', label: 'Account & Settings', icon: Settings },
  { id: 'billing', label: 'Plans & Credits', icon: CreditCard },
  { id: 'help', label: 'Help & Shortcuts', icon: HelpCircle },
];

function ClipForgeStudioApp() {
  const [activeScreen, setActiveScreen] = useState<NavScreen>('dashboard');
  const [projects, setProjects] = useState<ProjectItem[]>(() =>
    safeReadJson<ProjectItem[]>(STORAGE_KEYS.projects, INITIAL_PROJECTS)
  );
  const [clips, setClips] = useState<ClipItem[]>(() =>
    safeReadJson<ClipItem[]>(STORAGE_KEYS.clips, INITIAL_CLIPS)
  );
  const [settings, setSettings] = useState<StudioSettings>(() =>
    safeReadJson<StudioSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const saved = safeReadJson<string>(STORAGE_KEYS.activeProjectId, INITIAL_PROJECTS[0].id);
    return saved || INITIAL_PROJECTS[0].id;
  });
  const [activeClipId, setActiveClipId] = useState<string>(() => {
    const saved = safeReadJson<string>(STORAGE_KEYS.activeClipId, INITIAL_CLIPS[0].id);
    return saved || INITIAL_CLIPS[0].id;
  });

  const [localMediaUrls, setLocalMediaUrls] = useState<Record<string, string>>({});
  const localMediaUrlsRef = useRef<Record<string, string>>({});
  localMediaUrlsRef.current = localMediaUrls;

  const [ingestUrl, setIngestUrl] = useState('');
  const [ingestTitle, setIngestTitle] = useState('');
  const [ingestAspect, setIngestAspect] = useState<AspectPreset>(settings.defaultAspect);
  const [statusBanner, setStatusBanner] = useState<{ type: 'info' | 'success' | 'warn'; text: string } | null>(
    null
  );
  const [workerHealth, setWorkerHealth] = useState<'idle' | 'checking' | 'online' | 'offline'>('idle');
  const [isDetecting, setIsDetecting] = useState(false);

  const [cutStartSec, setCutStartSec] = useState<number>(10);
  const [cutEndSec, setCutEndSec] = useState<number>(35);
  const [cutTitle, setCutTitle] = useState<string>('Custom Highlight Cut');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [lockToClipRange, setLockToClipRange] = useState(true);

  const [newCaptionText, setNewCaptionText] = useState('');
  const [newCaptionHighlight, setNewCaptionHighlight] = useState('');
  const [newCaptionStart, setNewCaptionStart] = useState(0);
  const [newCaptionEnd, setNewCaptionEnd] = useState(4);

  useEffect(() => {
    safeWriteJson(STORAGE_KEYS.projects, projects);
  }, [projects]);

  useEffect(() => {
    safeWriteJson(STORAGE_KEYS.clips, clips);
  }, [clips]);

  useEffect(() => {
    safeWriteJson(STORAGE_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    safeWriteJson(STORAGE_KEYS.activeProjectId, activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    safeWriteJson(STORAGE_KEYS.activeClipId, activeClipId);
  }, [activeClipId]);

  useEffect(() => {
    return () => {
      Object.values(localMediaUrlsRef.current).forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const projectClips = useMemo(() => {
    if (!activeProject) return clips;
    const matching = clips.filter((c) => c.projectId === activeProject.id);
    return matching.length > 0 ? matching : clips;
  }, [clips, activeProject]);

  const activeClip = useMemo(
    () =>
      clips.find((c) => c.id === activeClipId) ||
      projectClips[0] ||
      clips[0] ||
      null,
    [clips, activeClipId, projectClips]
  );

  useEffect(() => {
    if (activeClip) {
      setCutStartSec(activeClip.startSec);
      setCutEndSec(activeClip.endSec);
      setPlayheadSec(activeClip.startSec);
    }
  }, [activeClip?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space' && activeScreen === 'monitor') {
        e.preventDefault();
        togglePlayback();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const notify = (type: 'info' | 'success' | 'warn', text: string) => {
    setStatusBanner({ type, text });
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (video && localMediaUrls[activeProject?.id || '']) {
      if (video.paused) {
        video.play().catch(() => {});
        setIsPlaying(true);
      } else {
        video.pause();
        setIsPlaying(false);
      }
      return;
    }

    setIsPlaying((prev) => !prev);
  };

  useEffect(() => {
    if (!isPlaying) return;
    const hasLocalVideo = Boolean(activeProject && localMediaUrls[activeProject.id]);
    if (hasLocalVideo) return;

    const timer = window.setInterval(() => {
      setPlayheadSec((prev) => {
        const maxBound =
          lockToClipRange && activeClip ? activeClip.endSec : activeProject?.durationSec || 120;
        const minBound = lockToClipRange && activeClip ? activeClip.startSec : 0;
        const next = prev + 0.25;
        if (next >= maxBound) {
          if (lockToClipRange) {
            return minBound;
          }
          setIsPlaying(false);
          return maxBound;
        }
        return Number(next.toFixed(2));
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [isPlaying, activeProject, activeClip, localMediaUrls, lockToClipRange]);

  const handleVideoTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const current = video.currentTime;
    setPlayheadSec(current);
    if (lockToClipRange && activeClip && current >= activeClip.endSec) {
      video.currentTime = activeClip.startSec;
      setPlayheadSec(activeClip.startSec);
    }
  };

  const seekToTime = (sec: number) => {
    const maxSec = activeProject?.durationSec || 120;
    const clamped = Math.max(0, Math.min(maxSec, sec));
    setPlayheadSec(clamped);
    if (videoRef.current && activeProject && localMediaUrls[activeProject.id]) {
      videoRef.current.currentTime = clamped;
    }
  };

  const handleLocalFileUpload = (file: File | undefined) => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const id = `proj-${Date.now()}`;
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') || 'Uploaded Video';

    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = objectUrl;
    tempVideo.onloadedmetadata = () => {
      const detectedDuration =
        Number.isFinite(tempVideo.duration) && tempVideo.duration > 0
          ? Math.round(tempVideo.duration)
          : 120;

      const newProject: ProjectItem = {
        id,
        name: ingestTitle.trim() || cleanName,
        sourceType: 'file',
        sourceLabel: `${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`,
        durationSec: detectedDuration,
        aspectRatio: ingestAspect,
        status: 'ready',
        createdAt: new Date().toISOString().slice(0, 10),
        clipsCount: 0,
      };

      setLocalMediaUrls((prev) => ({ ...prev, [id]: objectUrl }));
      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(id);
      setIngestTitle('');
      notify('success', `Uploaded "${newProject.name}" (${formatTimecode(detectedDuration)}) into studio.`);
      setActiveScreen('monitor');
    };

    tempVideo.onerror = () => {
      const fallbackProject: ProjectItem = {
        id,
        name: ingestTitle.trim() || cleanName,
        sourceType: 'file',
        sourceLabel: file.name,
        durationSec: 120,
        aspectRatio: ingestAspect,
        status: 'ready',
        createdAt: new Date().toISOString().slice(0, 10),
        clipsCount: 0,
      };
      setLocalMediaUrls((prev) => ({ ...prev, [id]: objectUrl }));
      setProjects((prev) => [fallbackProject, ...prev]);
      setActiveProjectId(id);
      setIngestTitle('');
      notify('info', `Attached "${fallbackProject.name}" for timeline cutting and export.`);
      setActiveScreen('monitor');
    };
  };

  const handleUrlIngest = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = ingestUrl.trim();
    if (!trimmed) {
      notify('warn', 'Paste a valid video or stream URL first.');
      return;
    }

    const id = `proj-${Date.now()}`;
    const name = ingestTitle.trim() || `Stream Source — ${trimmed.slice(0, 32)}`;
    const newProject: ProjectItem = {
      id,
      name,
      sourceType: 'url',
      sourceLabel: trimmed,
      sourceUrl: trimmed,
      durationSec: 180,
      aspectRatio: ingestAspect,
      status: 'ready',
      createdAt: new Date().toISOString().slice(0, 10),
      clipsCount: 0,
    };

    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(id);
    setIngestUrl('');
    setIngestTitle('');
    notify('success', `Added source "${name}" to your studio projects.`);
    setActiveScreen('monitor');
  };

  const handleDetectClips = async () => {
    if (!activeProject) return;
    setIsDetecting(true);
    try {
      const baseUrl = settings.workerBaseUrl.trim().replace(/\/+$/, '');
      let generated: ClipItem[] | null = null;

      if (baseUrl) {
        try {
          const controller = new AbortController();
          const timeout = window.setTimeout(() => controller.abort(), 3500);
          const res = await fetch(`${baseUrl}/detect-clips`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              project_id: activeProject.id,
              duration_sec: activeProject.durationSec,
              target_clips: settings.targetClipCount,
              min_sec: settings.minClipSec,
              max_sec: settings.maxClipSec,
              aspect_ratio: activeProject.aspectRatio,
            }),
            signal: controller.signal,
          });
          window.clearTimeout(timeout);
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.clips) && data.clips.length > 0) {
              generated = data.clips;
            }
          }
        } catch {
          // Worker unreachable or CORS-blocked; use local smart extraction cleanly
        }
      }

      const finalClips =
        generated ||
        generateLocalSmartClips(
          activeProject.id,
          activeProject.name,
          activeProject.durationSec,
          settings.targetClipCount,
          settings.minClipSec,
          settings.maxClipSec,
          activeProject.aspectRatio,
          settings.defaultCaptionPreset
        );

      setClips((prev) => [...finalClips, ...prev]);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, clipsCount: p.clipsCount + finalClips.length } : p
        )
      );
      if (finalClips[0]) {
        setActiveClipId(finalClips[0].id);
        setPlayheadSec(finalClips[0].startSec);
      }
      setSettings((prev) => ({
        ...prev,
        monthlyCreditsUsed: Math.min(prev.monthlyCreditsLimit, prev.monthlyCreditsUsed + finalClips.length),
      }));
      notify(
        'success',
        `Extracted ${finalClips.length} high-retention clips for "${activeProject.name}".`
      );
      setActiveScreen('gallery');
    } finally {
      setIsDetecting(false);
    }
  };

  const handleCreateManualCut = () => {
    if (!activeProject) return;
    const maxSec = activeProject.durationSec;
    const start = Math.max(0, Math.min(maxSec - 2, Number(cutStartSec) || 0));
    const end = Math.max(start + 2, Math.min(maxSec, Number(cutEndSec) || start + 15));
    const dur = Number((end - start).toFixed(1));

    const newClip: ClipItem = {
      id: `clip-cut-${Date.now()}`,
      projectId: activeProject.id,
      title: cutTitle.trim() || `Manual Cut (${formatTimecode(start)} - ${formatTimecode(end)})`,
      startSec: Number(start.toFixed(1)),
      endSec: Number(end.toFixed(1)),
      viralityScore: 90,
      hookReason: 'Manual precision timeline cut',
      aspectRatio: activeProject.aspectRatio,
      captionPreset: settings.defaultCaptionPreset,
      status: 'ready',
      createdAt: new Date().toISOString().slice(0, 10),
      captions: [
        {
          id: `cap-${Date.now()}-1`,
          startSec: 0,
          endSec: Math.max(2, Number((dur * 0.5).toFixed(1))),
          text: (cutTitle.trim() || 'HIGHLIGHT CLIP').toUpperCase(),
          highlightWord: 'CLIP',
        },
        {
          id: `cap-${Date.now()}-2`,
          startSec: Math.max(2, Number((dur * 0.5).toFixed(1))),
          endSec: dur,
          text: 'Custom timestamp cut ready for export.',
          highlightWord: 'EXPORT',
        },
      ],
    };

    setClips((prev) => [newClip, ...prev]);
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, clipsCount: p.clipsCount + 1 } : p))
    );
    setActiveClipId(newClip.id);
    notify('success', `Saved new cut "${newClip.title}" (${dur}s).`);
  };

  const handleDeleteClip = (clipId: string) => {
    const target = clips.find((c) => c.id === clipId);
    setClips((prev) => prev.filter((c) => c.id !== clipId));
    if (target) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === target.projectId ? { ...p, clipsCount: Math.max(0, p.clipsCount - 1) } : p
        )
      );
    }
    if (activeClipId === clipId) {
      const remaining = clips.filter((c) => c.id !== clipId);
      setActiveClipId(remaining[0]?.id || '');
    }
    notify('info', 'Removed clip from studio library.');
  };

  const handleDeleteProject = (projectId: string) => {
    const url = localMediaUrls[projectId];
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
      setLocalMediaUrls((prev) => {
        const next = { ...prev };
        delete next[projectId];
        return next;
      });
    }
    const remainingProjects = projects.filter((p) => p.id !== projectId);
    setProjects(remainingProjects);
    setClips((prev) => prev.filter((c) => c.projectId !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(remainingProjects[0]?.id || '');
    }
    notify('info', 'Deleted project and its associated clips.');
  };

  const handleAddCaption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClip || !newCaptionText.trim()) return;
    const start = Math.max(0, Number(newCaptionStart) || 0);
    const end = Math.max(start + 0.5, Number(newCaptionEnd) || start + 3);
    const seg: CaptionSegment = {
      id: `cap-${Date.now()}`,
      startSec: start,
      endSec: end,
      text: newCaptionText.trim(),
      highlightWord: newCaptionHighlight.trim() || undefined,
    };

    setClips((prev) =>
      prev.map((c) =>
        c.id === activeClip.id ? { ...c, captions: [...c.captions, seg] } : c
      )
    );
    setNewCaptionText('');
    setNewCaptionHighlight('');
    notify('success', 'Added subtitle line to active clip.');
  };

  const handleUpdateCaptionText = (captionId: string, text: string) => {
    if (!activeClip) return;
    setClips((prev) =>
      prev.map((c) =>
        c.id === activeClip.id
          ? {
              ...c,
              captions: c.captions.map((seg) => (seg.id === captionId ? { ...seg, text } : seg)),
            }
          : c
      )
    );
  };

  const handleRemoveCaption = (captionId: string) => {
    if (!activeClip) return;
    setClips((prev) =>
      prev.map((c) =>
        c.id === activeClip.id
          ? { ...c, captions: c.captions.filter((seg) => seg.id !== captionId) }
          : c
      )
    );
  };

  const handleUpdateClipPreset = (clipId: string, captionPreset: CaptionPreset) => {
    setClips((prev) =>
      prev.map((c) => (c.id === clipId ? { ...c, captionPreset } : c))
    );
  };

  const handleUpdateClipAspect = (clipId: string, aspectRatio: AspectPreset) => {
    setClips((prev) =>
      prev.map((c) => (c.id === clipId ? { ...c, aspectRatio } : c))
    );
  };

  const handleExportSrt = (clip: ClipItem) => {
    const srt = buildSrtContent(clip);
    triggerTextDownload(`${clip.id}-captions.srt`, srt, 'text/plain;charset=utf-8');
    notify('success', `Downloaded ${clip.id}-captions.srt`);
  };

  const handleExportFfmpegScript = (clip: ClipItem) => {
    const script = buildFfmpegCommand(clip, activeProject?.sourceLabel || 'source.mp4');
    triggerTextDownload(`${clip.id}-render.sh`, script, 'text/x-sh;charset=utf-8');
    setClips((prev) =>
      prev.map((c) => (c.id === clip.id ? { ...c, status: 'exported' } : c))
    );
    notify('success', `Downloaded FFmpeg render script for "${clip.title}".`);
  };

  const handleExportJsonBundle = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      project: activeProject,
      clips: projectClips,
      settings: {
        defaultAspect: settings.defaultAspect,
        defaultCaptionPreset: settings.defaultCaptionPreset,
        creatorWatermark: settings.creatorWatermark,
      },
    };
    triggerTextDownload(
      `${activeProject?.id || 'clipforge'}-manifest.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    notify('success', 'Exported complete project JSON manifest.');
  };

  const handleCheckWorkerHealth = async () => {
    const baseUrl = settings.workerBaseUrl.trim().replace(/\/+$/, '');
    if (!baseUrl) {
      setWorkerHealth('offline');
      notify('warn', 'Enter a Python worker URL first.');
      return;
    }
    setWorkerHealth('checking');
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${baseUrl}/health`, { signal: controller.signal });
      window.clearTimeout(timeout);
      if (res.ok) {
        setWorkerHealth('online');
        notify('success', `Worker online at ${baseUrl}/health`);
      } else {
        setWorkerHealth('offline');
        notify('warn', `Worker returned HTTP ${res.status}. Local mode remains active.`);
      }
    } catch {
      setWorkerHealth('offline');
      notify('info', 'Worker unreachable — local browser clipping & export engine is active.');
    }
  };

  const activeMediaSrc = activeProject ? localMediaUrls[activeProject.id] : undefined;

  const currentCaptionLine = useMemo(() => {
    if (!activeClip) return null;
    const relativeSec = Math.max(0, playheadSec - activeClip.startSec);
    return (
      activeClip.captions.find(
        (seg) => relativeSec >= seg.startSec && relativeSec <= seg.endSec
      ) ||
      activeClip.captions[0] ||
      null
    );
  }, [activeClip, playheadSec]);

  return (
    <div className="min-h-screen bg-[#090D0B] text-[#F2F7F4] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 shrink-0 bg-[#101714] border-b lg:border-b-0 lg:border-r border-[#1E2E26] flex flex-col justify-between">
        <div>
          <div className="p-4 border-b border-[#1E2E26] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#2EFF5F]/15 border border-[#2EFF5F]/40 flex items-center justify-center text-[#2EFF5F]">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
                  ClipForge AI
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#2EFF5F]/15 text-[#2EFF5F]">
                    Studio
                  </span>
                </div>
                <p className="text-[11px] text-[#8FA599] font-mono">v1.0 • Local + API</p>
              </div>
            </div>
          </div>

          <nav className="p-2.5 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const selected = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScreen(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#2EFF5F] text-[#090D0B] font-semibold'
                      : 'text-[#A6B9AE] hover:bg-[#16201B] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-[#1E2E26] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8FA599]">Monthly Credits</span>
            <span className="font-mono text-[#2EFF5F]">
              {settings.monthlyCreditsUsed}/{settings.monthlyCreditsLimit}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#090D0B] overflow-hidden">
            <div
              className="h-full bg-[#2EFF5F] rounded-full transition-all"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((settings.monthlyCreditsUsed / Math.max(1, settings.monthlyCreditsLimit)) * 100)
                )}%`,
              }}
            />
          </div>
          <div className="text-[11px] text-[#7D9287] truncate">
            Active: <span className="text-[#D4E2DA]">{activeProject?.name || 'None'}</span>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-[#101714]/90 backdrop-blur border-b border-[#1E2E26] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#9FB3A8]">
            <span className="font-mono text-[#2EFF5F]">●</span>
            <span>Active Project:</span>
            <select
              aria-label="Select Active Project"
              value={activeProject?.id || ''}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="bg-[#16201B] border border-[#26382F] text-white rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-[#2EFF5F]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.aspectRatio})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveScreen('upload')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16201B] hover:bg-[#1E2B24] border border-[#26382F] text-xs font-medium text-white transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#2EFF5F]" />
              Upload Video
            </button>
            <button
              type="button"
              onClick={handleDetectClips}
              disabled={isDetecting || !activeProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2EFF5F] hover:bg-[#00FFA3] disabled:opacity-50 text-[#090D0B] text-xs font-bold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isDetecting ? 'Detecting...' : 'Auto-Detect Clips'}
            </button>
          </div>
        </header>

        {statusBanner && (
          <div className="px-4 sm:px-6 pt-3">
            <div
              className={`rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-3 border ${
                statusBanner.type === 'success'
                  ? 'bg-[#00E676]/10 border-[#00E676]/40 text-[#B8F7D4]'
                  : statusBanner.type === 'warn'
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                  : 'bg-[#16201B] border-[#26382F] text-[#D4E2DA]'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2EFF5F] shrink-0" />
                <span>{statusBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-[11px] font-mono text-[#9FB3A8] hover:text-white"
              >
                DISMISS
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {activeScreen === 'dashboard' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    ClipForge Studio Command Center
                  </h1>
                  <p className="text-sm text-[#9FB3A8] mt-1">
                    Ingest source footage, extract viral segments, edit kinetic captions, and export `.SRT` + FFmpeg pipelines.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveScreen('monitor')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16201B] hover:bg-[#1E2B24] border border-[#26382F] text-xs font-semibold text-white"
                  >
                    Open Monitor
                    <ChevronRight className="w-4 h-4 text-[#2EFF5F]" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-4">
                  <div className="text-xs text-[#8FA599]">Active Projects</div>
                  <div className="text-2xl font-bold font-mono text-white mt-1">{projects.length}</div>
                  <div className="text-[11px] text-[#2EFF5F] mt-1">Ready for cutting & export</div>
                </div>
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-4">
                  <div className="text-xs text-[#8FA599]">Generated & Cut Clips</div>
                  <div className="text-2xl font-bold font-mono text-white mt-1">{clips.length}</div>
                  <div className="text-[11px] text-[#00FFA3] mt-1">
                    {clips.filter((c) => c.status === 'exported').length} exported bundles
                  </div>
                </div>
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-4">
                  <div className="text-xs text-[#8FA599]">Avg Hook Score</div>
                  <div className="text-2xl font-bold font-mono text-[#2EFF5F] mt-1">
                    {clips.length > 0
                      ? Math.round(
                          clips.reduce((acc, item) => acc + item.viralityScore, 0) / clips.length
                        )
                      : 0}
                    /100
                  </div>
                  <div className="text-[11px] text-[#9FB3A8] mt-1">Retention-weighted pacing</div>
                </div>
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-4">
                  <div className="text-xs text-[#8FA599]">Credits Remaining</div>
                  <div className="text-2xl font-bold font-mono text-white mt-1">
                    {Math.max(0, settings.monthlyCreditsLimit - settings.monthlyCreditsUsed)}
                  </div>
                  <div className="text-[11px] text-[#9FB3A8] mt-1">{settings.planTier}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#2EFF5F]">
                    Quick Pipeline Actions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveScreen('upload')}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-[#16201B] hover:bg-[#1C2822] border border-[#24352C] text-left transition-colors"
                  >
                    <span className="text-xs font-semibold text-white">1. Upload MP4 / Paste Stream URL</span>
                    <Upload className="w-4 h-4 text-[#2EFF5F]" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDetectClips}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-[#16201B] hover:bg-[#1C2822] border border-[#24352C] text-left transition-colors"
                  >
                    <span className="text-xs font-semibold text-white">2. Extract High-Retention Clips</span>
                    <Sparkles className="w-4 h-4 text-[#2EFF5F]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveScreen('subtitles')}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-[#16201B] hover:bg-[#1C2822] border border-[#24352C] text-left transition-colors"
                  >
                    <span className="text-xs font-semibold text-white">3. Edit Captions & Presets</span>
                    <Subtitles className="w-4 h-4 text-[#2EFF5F]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveScreen('export')}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-[#16201B] hover:bg-[#1C2822] border border-[#24352C] text-left transition-colors"
                  >
                    <span className="text-xs font-semibold text-white">4. Download .SRT & FFmpeg Script</span>
                    <Download className="w-4 h-4 text-[#2EFF5F]" />
                  </button>
                </div>

                <div className="lg:col-span-2 bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                      Latest Clips in Studio
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveScreen('gallery')}
                      className="text-xs font-semibold text-[#2EFF5F] hover:underline"
                    >
                      View All ({clips.length})
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {clips.slice(0, 4).map((clip) => (
                      <div
                        key={clip.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#16201B] border border-[#22322A]"
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">{clip.title}</div>
                          <div className="text-xs font-mono text-[#9FB3A8]">
                            {formatTimecode(clip.startSec)} → {formatTimecode(clip.endSec)} • {clip.aspectRatio} • Score {clip.viralityScore}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveClipId(clip.id);
                              setActiveScreen('monitor');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#2EFF5F]/15 text-[#2EFF5F] hover:bg-[#2EFF5F]/25 text-xs font-semibold"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportSrt(clip)}
                            className="px-3 py-1.5 rounded-lg bg-[#090D0B] border border-[#26382F] hover:border-[#2EFF5F] text-xs font-medium text-white"
                          >
                            .SRT
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeScreen === 'projects' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-white">Projects Library</h1>
                  <p className="text-sm text-[#9FB3A8]">
                    Switch active source timelines, inspect clip counts, or ingest a new video.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveScreen('upload')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                >
                  <Plus className="w-4 h-4" />
                  New Project
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map((proj) => {
                  const isCurrent = proj.id === activeProject?.id;
                  const countForProj = clips.filter((c) => c.projectId === proj.id).length;
                  return (
                    <div
                      key={proj.id}
                      className={`rounded-2xl p-5 border transition-colors ${
                        isCurrent
                          ? 'bg-[#16201B] border-[#2EFF5F]'
                          : 'bg-[#101714] border-[#1E2E26]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-white">{proj.name}</span>
                            {isCurrent && (
                              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#2EFF5F] text-[#090D0B] font-bold">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#9FB3A8] mt-1 truncate max-w-md">{proj.sourceLabel}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(proj.id)}
                          aria-label={`Delete ${proj.name}`}
                          className="p-2 rounded-lg text-[#9FB3A8] hover:text-red-400 hover:bg-[#090D0B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#1E2E26] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A6B9AE]">
                        <span>Duration: {formatTimecode(proj.durationSec)}</span>
                        <span>Format: {proj.aspectRatio}</span>
                        <span>Clips: {countForProj}</span>
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id);
                            setActiveScreen('monitor');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                        >
                          Open in Monitor
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id);
                            handleDetectClips();
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#090D0B] border border-[#26382F] text-xs font-semibold text-white hover:border-[#2EFF5F]"
                        >
                          Auto-Detect Clips
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeScreen === 'upload' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-white">Upload & Source Ingest</h1>
                <p className="text-sm text-[#9FB3A8]">
                  Load a local video file directly in your browser or register a stream URL for clipping.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Upload className="w-4 h-4 text-[#2EFF5F]" />
                    <span>Local Video File (MP4, MOV, WebM)</span>
                  </div>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleLocalFileUpload(e.dataTransfer.files?.[0]);
                    }}
                    className="border-2 border-dashed border-[#26382F] hover:border-[#2EFF5F] rounded-2xl p-8 text-center space-y-3 bg-[#090D0B]/60 transition-colors"
                  >
                    <Video className="w-10 h-10 text-[#2EFF5F] mx-auto" />
                    <div className="text-sm font-semibold text-white">
                      Drag & drop your video file here
                    </div>
                    <p className="text-xs text-[#8FA599]">
                      Processed locally in your browser with zero upload wait times.
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleLocalFileUpload(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                    >
                      Choose Video File
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#9FB3A8] mb-1">Custom Project Title</label>
                      <input
                        type="text"
                        value={ingestTitle}
                        onChange={(e) => setIngestTitle(e.target.value)}
                        placeholder="e.g. Striker Drill & Hook #1"
                        className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2EFF5F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#9FB3A8] mb-1">Target Aspect Ratio</label>
                      <select
                        value={ingestAspect}
                        onChange={(e) => setIngestAspect(e.target.value as AspectPreset)}
                        className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2EFF5F]"
                      >
                        <option value="9:16">9:16 Vertical (Shorts / Reels / TikTok)</option>
                        <option value="1:1">1:1 Square Feed</option>
                        <option value="16:9">16:9 Widescreen</option>
                      </select>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleUrlIngest}
                  className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Link2 className="w-4 h-4 text-[#2EFF5F]" />
                      <span>Ingest Video / VOD Link</span>
                    </div>
                    <p className="text-xs text-[#9FB3A8] leading-relaxed">
                      Register a video URL to create a timeline project, generate AI clip candidates, or pass to your Python FastAPI worker.
                    </p>
                    <div>
                      <label className="block text-xs text-[#9FB3A8] mb-1">Source URL</label>
                      <input
                        type="url"
                        value={ingestUrl}
                        onChange={(e) => setIngestUrl(e.target.value)}
                        placeholder="https://example.com/vod-or-video"
                        className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#2EFF5F]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16201B] hover:bg-[#1F2D25] border border-[#2EFF5F]/50 text-xs font-bold text-[#2EFF5F] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Create Project from URL
                  </button>
                </form>
              </div>
            </section>
          )}

          {activeScreen === 'monitor' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-white">Clip Monitor & Precision Cutter</h1>
                  <p className="text-sm text-[#9FB3A8]">
                    Preview live captions, scrub playhead timestamps, and save custom cuts.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Active Clip Selector"
                    value={activeClip?.id || ''}
                    onChange={(e) => setActiveClipId(e.target.value)}
                    className="bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2EFF5F]"
                  >
                    {clips.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({formatTimecode(c.startSec)} - {formatTimecode(c.endSec)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 flex flex-col items-center space-y-4">
                  <div
                    className={`relative bg-[#090D0B] border border-[#26382F] rounded-2xl overflow-hidden flex items-center justify-center ${
                      (activeClip?.aspectRatio || activeProject?.aspectRatio) === '9:16'
                        ? 'w-64 aspect-[9/16]'
                        : (activeClip?.aspectRatio || activeProject?.aspectRatio) === '1:1'
                        ? 'w-72 aspect-square'
                        : 'w-full aspect-video'
                    }`}
                  >
                    {activeMediaSrc ? (
                      <video
                        ref={videoRef}
                        src={activeMediaSrc}
                        onTimeUpdate={handleVideoTimeUpdate}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        className="w-full h-full object-cover"
                        playsInline
                      />
                    ) : (
                      <div className="text-center p-5 space-y-2">
                        <Film className="w-9 h-9 text-[#2EFF5F]/70 mx-auto" />
                        <div className="text-xs font-mono text-[#2EFF5F]">
                          {formatTimecode(playheadSec)}
                        </div>
                        <div className="text-xs font-semibold text-white">
                          {activeProject?.name || 'Studio Timeline'}
                        </div>
                        <p className="text-[11px] text-[#8FA599]">
                          Attach a local video in Upload & Ingest for raw frame playback, or scrub the simulated timeline below.
                        </p>
                      </div>
                    )}

                    {settings.burnSubtitlesByDefault && currentCaptionLine && (
                      <div className="absolute inset-x-3 bottom-6 pointer-events-none text-center">
                        <span
                          className={`inline-block px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold tracking-tight ${
                            activeClip?.captionPreset === 'neon-pop'
                              ? 'bg-[#090D0B]/90 text-[#2EFF5F] border border-[#2EFF5F]'
                              : activeClip?.captionPreset === 'minimal-clean'
                              ? 'bg-black/70 text-white font-semibold'
                              : activeClip?.captionPreset === 'cinema-bar'
                              ? 'bg-[#090D0B] text-[#00FFA3] w-full rounded-none'
                              : 'bg-[#2EFF5F] text-[#090D0B]'
                          }`}
                        >
                          {currentCaptionLine.text}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="w-full space-y-2">
                    <input
                      type="range"
                      min={0}
                      max={activeProject?.durationSec || 120}
                      step={0.5}
                      value={playheadSec}
                      onChange={(e) => seekToTime(Number(e.target.value))}
                      className="w-full accent-[#2EFF5F] cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-xs font-mono text-[#9FB3A8]">
                      <span>{formatTimecode(playheadSec)}</span>
                      <span>{formatTimecode(activeProject?.durationSec || 120)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={togglePlayback}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        {isPlaying ? 'Pause' : 'Play'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLockToClipRange((prev) => !prev)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                          lockToClipRange
                            ? 'bg-[#2EFF5F]/15 border-[#2EFF5F] text-[#2EFF5F]'
                            : 'bg-[#16201B] border-[#26382F] text-[#9FB3A8]'
                        }`}
                      >
                        {lockToClipRange ? 'Clip Loop: ON' : 'Clip Loop: OFF'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-5">
                  <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Scissors className="w-4 h-4 text-[#2EFF5F]" />
                      <span>Create Precision Cut</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-3">
                        <label className="block text-xs text-[#9FB3A8] mb-1">Cut Label</label>
                        <input
                          type="text"
                          value={cutTitle}
                          onChange={(e) => setCutTitle(e.target.value)}
                          className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2EFF5F]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9FB3A8] mb-1">Start (sec)</label>
                        <input
                          type="number"
                          min={0}
                          max={activeProject?.durationSec || 120}
                          step={0.5}
                          value={cutStartSec}
                          onChange={(e) => setCutStartSec(Number(e.target.value))}
                          className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#2EFF5F]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9FB3A8] mb-1">End (sec)</label>
                        <input
                          type="number"
                          min={0}
                          max={activeProject?.durationSec || 120}
                          step={0.5}
                          value={cutEndSec}
                          onChange={(e) => setCutEndSec(Number(e.target.value))}
                          className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#2EFF5F]"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={() => {
                            setCutStartSec(Number(playheadSec.toFixed(1)));
                            setCutEndSec(
                              Number(
                                Math.min(activeProject?.durationSec || 120, playheadSec + 20).toFixed(1)
                              )
                            );
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#16201B] border border-[#26382F] hover:border-[#2EFF5F] text-xs font-semibold text-white"
                        >
                          Set Start = Playhead
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCreateManualCut}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                    >
                      <Scissors className="w-4 h-4" />
                      Save New Clip Cut
                    </button>
                  </div>

                  {activeClip && (
                    <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-bold text-white">{activeClip.title}</h2>
                          <p className="text-xs text-[#9FB3A8]">{activeClip.hookReason}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-[#2EFF5F]/15 text-[#2EFF5F] font-mono text-xs font-bold">
                          Score {activeClip.viralityScore}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-[#9FB3A8] mb-1">Aspect Ratio</label>
                          <select
                            value={activeClip.aspectRatio}
                            onChange={(e) =>
                              handleUpdateClipAspect(activeClip.id, e.target.value as AspectPreset)
                            }
                            className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                          >
                            <option value="9:16">9:16 Vertical</option>
                            <option value="1:1">1:1 Square</option>
                            <option value="16:9">16:9 Landscape</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-[#9FB3A8] mb-1">Caption Style</label>
                          <select
                            value={activeClip.captionPreset}
                            onChange={(e) =>
                              handleUpdateClipPreset(activeClip.id, e.target.value as CaptionPreset)
                            }
                            className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                          >
                            <option value="hormozi">Hormozi Bold Neon</option>
                            <option value="neon-pop">Neon Outline Pop</option>
                            <option value="minimal-clean">Minimal Clean</option>
                            <option value="cinema-bar">Cinema Lower Bar</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleExportSrt(activeClip)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16201B] border border-[#26382F] hover:border-[#2EFF5F] text-xs font-semibold text-white"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#2EFF5F]" />
                          Export .SRT
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportFfmpegScript(activeClip)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16201B] border border-[#26382F] hover:border-[#2EFF5F] text-xs font-semibold text-white"
                        >
                          <Download className="w-3.5 h-3.5 text-[#2EFF5F]" />
                          Export FFmpeg Script
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeScreen === 'gallery' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-white">Clips Gallery</h1>
                  <p className="text-sm text-[#9FB3A8]">
                    Review detected hooks, edit framing/captions, or export individual clips.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDetectClips}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate More Clips
                </button>
              </div>

              {clips.length === 0 ? (
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm text-[#9FB3A8]">No clips in library yet.</p>
                  <button
                    type="button"
                    onClick={handleDetectClips}
                    className="px-4 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold"
                  >
                    Detect Clips Now
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {clips.map((clip) => (
                    <div
                      key={clip.id}
                      className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#2EFF5F]/15 text-[#2EFF5F] font-bold">
                            VIRALITY {clip.viralityScore}
                          </span>
                          <span className="text-[11px] font-mono text-[#9FB3A8]">
                            {formatTimecode(clip.startSec)} – {formatTimecode(clip.endSec)}
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-white">{clip.title}</h2>
                        <p className="text-xs text-[#9FB3A8]">{clip.hookReason}</p>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-[#1E2E26]">
                        <div className="flex items-center justify-between text-xs text-[#8FA599]">
                          <span>Format: {clip.aspectRatio}</span>
                          <span>Style: {clip.captionPreset}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveClipId(clip.id);
                              setActiveScreen('monitor');
                            }}
                            className="flex-1 px-3 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                          >
                            Edit in Monitor
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveClipId(clip.id);
                              setActiveScreen('subtitles');
                            }}
                            className="px-3 py-2 rounded-xl bg-[#16201B] border border-[#26382F] text-xs font-semibold text-white hover:border-[#2EFF5F]"
                          >
                            Captions
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClip(clip.id)}
                            aria-label={`Delete ${clip.title}`}
                            className="p-2 rounded-xl bg-[#16201B] border border-[#26382F] text-[#9FB3A8] hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeScreen === 'subtitles' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-white">Subtitles & Caption Editor</h1>
                  <p className="text-sm text-[#9FB3A8]">
                    Refine caption lines, timing windows, and visual styles before exporting `.SRT`.
                  </p>
                </div>
                <select
                  aria-label="Select clip for subtitles"
                  value={activeClip?.id || ''}
                  onChange={(e) => setActiveClipId(e.target.value)}
                  className="bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                >
                  {clips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {activeClip ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                        Caption Segments ({activeClip.captions.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleExportSrt(activeClip)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download .SRT
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {activeClip.captions.map((seg) => (
                        <div
                          key={seg.id}
                          className="p-3 rounded-xl bg-[#16201B] border border-[#24352C] space-y-2"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono text-[#2EFF5F]">
                            <span>
                              {seg.startSec}s → {seg.endSec}s
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveCaption(seg.id)}
                              className="text-[#9FB3A8] hover:text-red-400"
                            >
                              Remove
                            </button>
                          </div>
                          <input
                            type="text"
                            value={seg.text}
                            onChange={(e) => handleUpdateCaptionText(seg.id, e.target.value)}
                            className="w-full bg-[#090D0B] border border-[#26382F] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2EFF5F]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <form
                    onSubmit={handleAddCaption}
                    className="lg:col-span-5 bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-4 h-fit"
                  >
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#2EFF5F]">
                      Add Caption Line
                    </h2>
                    <div>
                      <label className="block text-xs text-[#9FB3A8] mb-1">Caption Text</label>
                      <input
                        type="text"
                        value={newCaptionText}
                        onChange={(e) => setNewCaptionText(e.target.value)}
                        placeholder="Enter punchy subtitle line..."
                        className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#9FB3A8] mb-1">Start (s)</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          value={newCaptionStart}
                          onChange={(e) => setNewCaptionStart(Number(e.target.value))}
                          className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9FB3A8] mb-1">End (s)</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0.5}
                          value={newCaptionEnd}
                          onChange={(e) => setNewCaptionEnd(Number(e.target.value))}
                          className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#9FB3A8] mb-1">Highlight Keyword (Optional)</label>
                      <input
                        type="text"
                        value={newCaptionHighlight}
                        onChange={(e) => setNewCaptionHighlight(e.target.value)}
                        placeholder="e.g. VIRAL"
                        className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                    >
                      Add Segment
                    </button>
                  </form>
                </div>
              ) : null}
            </section>
          )}

          {activeScreen === 'export' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-white">Export & Render Pipeline</h1>
                  <p className="text-sm text-[#9FB3A8]">
                    Download `.SRT` subtitles, FFmpeg render scripts, or a full project JSON manifest.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportJsonBundle}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                >
                  <Download className="w-4 h-4" />
                  Export Project JSON
                </button>
              </div>

              <div className="space-y-4">
                {clips.map((clip) => (
                  <div
                    key={clip.id}
                    className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-base font-bold text-white flex items-center gap-2">
                          <span>{clip.title}</span>
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#16201B] border border-[#26382F] text-[#2EFF5F]">
                            {clip.status}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-[#9FB3A8]">
                          {formatTimecode(clip.startSec)} – {formatTimecode(clip.endSec)} • {clip.aspectRatio}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleExportSrt(clip)}
                          className="px-3.5 py-2 rounded-xl bg-[#16201B] border border-[#26382F] hover:border-[#2EFF5F] text-xs font-semibold text-white"
                        >
                          Download .SRT
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportFfmpegScript(clip)}
                          className="px-3.5 py-2 rounded-xl bg-[#2EFF5F] text-[#090D0B] text-xs font-bold hover:bg-[#00FFA3]"
                        >
                          Download Render .SH
                        </button>
                      </div>
                    </div>

                    <pre className="bg-[#090D0B] border border-[#1E2E26] rounded-xl p-3 text-[11px] font-mono text-[#A6B9AE] overflow-x-auto">
                      {buildFfmpegCommand(clip, activeProject?.sourceLabel || 'source.mp4')}
                    </pre>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeScreen === 'settings' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-white">Account & Worker Settings</h1>
                <p className="text-sm text-[#9FB3A8]">
                  Configure optional Python FastAPI worker URL, clip detection bounds, and creator handle.
                </p>
              </div>

              <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-6 space-y-5 max-w-3xl">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-white flex items-center gap-2">
                    <Server className="w-4 h-4 text-[#2EFF5F]" />
                    <span>Python FastAPI Worker Base URL (Optional)</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={settings.workerBaseUrl}
                      onChange={(e) => setSettings({ ...settings, workerBaseUrl: e.target.value })}
                      placeholder="https://clipforge-zs2b.onrender.com"
                      className="flex-1 bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#2EFF5F]"
                    />
                    <button
                      type="button"
                      onClick={handleCheckWorkerHealth}
                      className="px-4 py-2 rounded-xl bg-[#16201B] border border-[#2EFF5F]/50 text-xs font-bold text-[#2EFF5F] hover:bg-[#1E2D24]"
                    >
                      {workerHealth === 'checking' ? 'Checking...' : 'Test /health'}
                    </button>
                  </div>
                  <div className="text-xs font-mono text-[#8FA599]">
                    Status:{' '}
                    <span
                      className={
                        workerHealth === 'online'
                          ? 'text-[#2EFF5F]'
                          : workerHealth === 'offline'
                          ? 'text-amber-300'
                          : 'text-[#A6B9AE]'
                      }
                    >
                      {workerHealth.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#9FB3A8] mb-1">Target Clip Count</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={settings.targetClipCount}
                      onChange={(e) =>
                        setSettings({ ...settings, targetClipCount: Number(e.target.value) || 4 })
                      }
                      className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9FB3A8] mb-1">Min Clip (sec)</label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={settings.minClipSec}
                      onChange={(e) =>
                        setSettings({ ...settings, minClipSec: Number(e.target.value) || 15 })
                      }
                      className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9FB3A8] mb-1">Max Clip (sec)</label>
                    <input
                      type="number"
                      min={10}
                      max={180}
                      value={settings.maxClipSec}
                      onChange={(e) =>
                        setSettings({ ...settings, maxClipSec: Number(e.target.value) || 45 })
                      }
                      className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#9FB3A8] mb-1">Default Aspect Ratio</label>
                    <select
                      value={settings.defaultAspect}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultAspect: e.target.value as AspectPreset })
                      }
                      className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="9:16">9:16 Vertical</option>
                      <option value="1:1">1:1 Square</option>
                      <option value="16:9">16:9 Landscape</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#9FB3A8] mb-1">Creator Handle / Tag</label>
                    <input
                      type="text"
                      value={settings.creatorWatermark}
                      onChange={(e) => setSettings({ ...settings, creatorWatermark: e.target.value })}
                      className="w-full bg-[#16201B] border border-[#26382F] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.burnSubtitlesByDefault}
                    onChange={(e) =>
                      setSettings({ ...settings, burnSubtitlesByDefault: e.target.checked })
                    }
                    className="accent-[#2EFF5F] w-4 h-4"
                  />
                  <span>Show live caption overlay in Clip Monitor</span>
                </label>
              </div>
            </section>
          )}

          {activeScreen === 'billing' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-white">Plans & Studio Credits</h1>
                <p className="text-sm text-[#9FB3A8]">
                  Track your monthly clip generation allocation and switch studio tiers.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    {
                      tier: 'Creator Free',
                      price: '$0/mo',
                      credits: 120,
                      desc: 'Browser clipping, SRT & FFmpeg export, local projects.',
                    },
                    {
                      tier: 'Pro Studio',
                      price: '$19/mo',
                      credits: 600,
                      desc: 'Priority batch detection, multi-aspect exports, custom presets.',
                    },
                    {
                      tier: 'Agency Scale',
                      price: '$49/mo',
                      credits: 2500,
                      desc: 'High-volume clipping workflows and multi-project manifests.',
                    },
                  ] as const
                ).map((plan) => {
                  const active = settings.planTier === plan.tier;
                  return (
                    <div
                      key={plan.tier}
                      className={`rounded-2xl p-5 border flex flex-col justify-between space-y-4 ${
                        active ? 'bg-[#16201B] border-[#2EFF5F]' : 'bg-[#101714] border-[#1E2E26]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="text-sm font-bold text-white">{plan.tier}</div>
                        <div className="text-2xl font-bold font-mono text-[#2EFF5F]">{plan.price}</div>
                        <div className="text-xs font-mono text-[#A6B9AE]">{plan.credits} credits / mo</div>
                        <p className="text-xs text-[#9FB3A8]">{plan.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSettings((prev) => ({
                            ...prev,
                            planTier: plan.tier,
                            monthlyCreditsLimit: plan.credits,
                          }));
                          notify('success', `Switched active tier to ${plan.tier}.`);
                        }}
                        className={`w-full py-2 rounded-xl text-xs font-bold ${
                          active
                            ? 'bg-[#2EFF5F] text-[#090D0B]'
                            : 'bg-[#090D0B] border border-[#26382F] text-white hover:border-[#2EFF5F]'
                        }`}
                      >
                        {active ? 'Current Tier' : `Select ${plan.tier}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeScreen === 'help' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-white">Help & Studio Shortcuts</h1>
                <p className="text-sm text-[#9FB3A8]">
                  Quick reference for keyboard controls, local fallback behavior, and cloud hosting.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#2EFF5F]">
                    <Clock className="w-4 h-4" />
                    <span>Playback & Cutting</span>
                  </div>
                  <ul className="space-y-2 text-xs text-[#A6B9AE]">
                    <li>
                      <strong className="text-white font-mono">Space</strong> — Play or pause the Clip Monitor timeline.
                    </li>
                    <li>
                      <strong className="text-white">Clip Loop Toggle</strong> — Keep playback looped inside your active clip start/end bounds.
                    </li>
                    <li>
                      <strong className="text-white">Set Start = Playhead</strong> — Snap your manual cut start timestamp to the current playhead.
                    </li>
                  </ul>
                </div>

                <div className="bg-[#101714] border border-[#1E2E26] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#2EFF5F]">
                    <Activity className="w-4 h-4" />
                    <span>Vercel & Hugging Face Deployment</span>
                  </div>
                  <p className="text-xs text-[#9FB3A8] leading-relaxed">
                    This project includes <code className="text-white">vercel.json</code> for static SPA routing on Vercel and a <code className="text-white">Dockerfile</code> listening on port <code className="text-white">7860</code> for Hugging Face Spaces Docker SDK.
                  </p>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClipForgeStudioApp />
    </ErrorBoundary>
  );
}
