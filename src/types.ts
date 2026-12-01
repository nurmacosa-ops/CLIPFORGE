export type NavScreen =
  | 'dashboard'
  | 'projects'
  | 'upload'
  | 'monitor'
  | 'gallery'
  | 'subtitles'
  | 'export'
  | 'settings'
  | 'billing'
  | 'help';

export type AspectPreset = '9:16' | '1:1' | '16:9';

export type CaptionPreset = 'hormozi' | 'neon-pop' | 'minimal-clean' | 'cinema-bar';

export interface CaptionSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
}

export interface ClipItem {
  id: string;
  projectId: string;
  title: string;
  startSec: number;
  endSec: number;
  viralityScore: number;
  hookReason: string;
  aspectRatio: AspectPreset;
  captionPreset: CaptionPreset;
  status: 'ready' | 'rendering' | 'exported';
  captions: CaptionSegment[];
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  sourceType: 'file' | 'url' | 'sample';
  sourceLabel: string;
  sourceUrl?: string;
  durationSec: number;
  aspectRatio: AspectPreset;
  status: 'ingested' | 'analyzing' | 'ready';
  createdAt: string;
  clipsCount: number;
}

export interface StudioSettings {
  workerBaseUrl: string;
  autoDetectClips: boolean;
  targetClipCount: number;
  minClipSec: number;
  maxClipSec: number;
  defaultAspect: AspectPreset;
  defaultCaptionPreset: CaptionPreset;
  burnSubtitlesByDefault: boolean;
  creatorWatermark: string;
  planTier: 'Creator Free' | 'Pro Studio' | 'Agency Scale';
  monthlyCreditsUsed: number;
  monthlyCreditsLimit: number;
}
