import { CaptionSegment, ClipItem } from '../types';

export function formatTimecode(totalSeconds: number): string {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatSrtTime(totalSeconds: number): string {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtContent(clip: ClipItem): string {
  const segments =
    clip.captions.length > 0
      ? clip.captions
      : [
          {
            id: `${clip.id}-cap-1`,
            startSec: 0,
            endSec: Math.max(2, clip.endSec - clip.startSec),
            text: clip.title,
          },
        ];

  return segments
    .map((seg, idx) => {
      const start = formatSrtTime(Math.max(0, seg.startSec));
      const end = formatSrtTime(Math.max(seg.startSec + 0.5, seg.endSec));
      return `${idx + 1}\n${start} --> ${end}\n${seg.text.trim()}\n`;
    })
    .join('\n');
}

export function buildFfmpegCommand(clip: ClipItem, sourceFilename = 'input_source.mp4'): string {
  const duration = Math.max(1, Number((clip.endSec - clip.startSec).toFixed(2)));
  const start = Math.max(0, Number(clip.startSec.toFixed(2)));
  const safeName =
    clip.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'clip_export';

  const scaleFilter =
    clip.aspectRatio === '9:16'
      ? 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:#090D0B'
      : clip.aspectRatio === '1:1'
      ? 'scale=1080:1080:force_original_aspect_ratio=decrease,pad=1080:1080:(ow-iw)/2:(oh-ih)/2:#090D0B'
      : 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:#090D0B';

  return [
    `# ClipForge AI Render Command — ${clip.title}`,
    `ffmpeg -y -ss ${start} -t ${duration} -i "${sourceFilename}" \\`,
    `  -vf "${scaleFilter},subtitles=${safeName}.srt" \\`,
    `  -c:v libx264 -preset fast -crf 20 -c:a aac -b:a 192k "${safeName}.mp4"`,
  ].join('\n');
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateLocalSmartClips(
  projectId: string,
  projectName: string,
  durationSec: number,
  targetCount: number,
  minSec: number,
  maxSec: number,
  aspectRatio: ClipItem['aspectRatio'],
  captionPreset: ClipItem['captionPreset']
): ClipItem[] {
  const safeDuration = Math.max(15, Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 120);
  const count = Math.min(8, Math.max(2, targetCount || 4));
  const clipSpan = Math.min(
    Math.max(8, maxSec || 45),
    Math.max(Math.max(6, minSec || 12), Math.floor(safeDuration / count))
  );

  const hooks = [
    { title: 'Cold Open Hook & Core Thesis', reason: 'High-energy opening premise with immediate payoff', score: 94 },
    { title: 'Pattern Interrupt & Key Proof', reason: 'Sharp pivot point ideal for short-form retention', score: 91 },
    { title: 'Counter-Intuitive Breakdown', reason: 'Strong curiosity gap and concise explanation', score: 89 },
    { title: 'Final Takeaway & Punchline', reason: 'High-impact conclusion built for shares and replays', score: 87 },
    { title: 'Rapid-Fire Insight Moment', reason: 'Dense value delivered under 45 seconds', score: 85 },
    { title: 'Highlight Replay Sequence', reason: 'Peak pacing window detected across timeline', score: 84 },
  ];

  const createdAt = new Date().toISOString().slice(0, 10);
  const results: ClipItem[] = [];

  for (let i = 0; i < count; i++) {
    const startSec = Math.min(
      Math.max(0, safeDuration - clipSpan),
      Math.floor((i / count) * Math.max(1, safeDuration - clipSpan))
    );
    const endSec = Math.min(safeDuration, Number((startSec + clipSpan).toFixed(1)));
    const actualDur = Math.max(4, endSec - startSec);
    const meta = hooks[i % hooks.length];

    const seg1End = Number((actualDur * 0.34).toFixed(1));
    const seg2End = Number((actualDur * 0.68).toFixed(1));

    const captions: CaptionSegment[] = [
      {
        id: `${projectId}-c${i}-s1`,
        startSec: 0,
        endSec: seg1End,
        text: `${projectName}: ${meta.title.toUpperCase()}`,
        highlightWord: 'HOOK',
      },
      {
        id: `${projectId}-c${i}-s2`,
        startSec: seg1End,
        endSec: seg2End,
        text: 'Watch how this moment shifts the entire story in seconds.',
        highlightWord: 'MOMENT',
      },
      {
        id: `${projectId}-c${i}-s3`,
        startSec: seg2End,
        endSec: Number(actualDur.toFixed(1)),
        text: 'Save this clip and test the hook on your next upload.',
        highlightWord: 'CLIP',
      },
    ];

    results.push({
      id: `clip-${Date.now()}-${i}`,
      projectId,
      title: `${meta.title} #${i + 1}`,
      startSec: Number(startSec.toFixed(1)),
      endSec,
      viralityScore: meta.score,
      hookReason: meta.reason,
      aspectRatio,
      captionPreset,
      status: 'ready',
      captions,
      createdAt,
    });
  }

  return results;
}
