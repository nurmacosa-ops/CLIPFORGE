import os
import time
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="ClipForge AI Worker", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectClipsRequest(BaseModel):
    project_id: str = Field(..., min_length=1)
    duration_sec: float = Field(120.0, gt=0)
    target_clips: int = Field(4, ge=1, le=10)
    min_sec: float = Field(15.0, ge=5.0)
    max_sec: float = Field(45.0, ge=10.0)
    aspect_ratio: str = Field("9:16")


class CaptionSegmentOut(BaseModel):
    id: str
    startSec: float
    endSec: float
    text: str
    highlightWord: Optional[str] = None


class ClipItemOut(BaseModel):
    id: str
    projectId: str
    title: str
    startSec: float
    endSec: float
    viralityScore: int
    hookReason: str
    aspectRatio: str
    captionPreset: str
    status: str
    captions: List[CaptionSegmentOut]
    createdAt: str


class DetectClipsResponse(BaseModel):
    project_id: str
    clips: List[ClipItemOut]


HOOK_TEMPLATES = [
    ("Cold Open Hook & Core Thesis", "High-energy opening premise with immediate payoff", 94),
    ("Pattern Interrupt & Key Proof", "Sharp pivot point ideal for short-form retention", 91),
    ("Counter-Intuitive Breakdown", "Strong curiosity gap and concise explanation", 89),
    ("Final Takeaway & Punchline", "High-impact conclusion built for shares and replays", 87),
    ("Rapid-Fire Insight Moment", "Dense value delivered under 45 seconds", 85),
]


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "clipforge-ai-worker",
        "port": int(os.getenv("PORT", "7860")),
        "timestamp": time.time(),
    }


@app.post("/detect-clips", response_model=DetectClipsResponse)
def detect_clips(payload: DetectClipsRequest):
    if payload.max_sec < payload.min_sec:
        raise HTTPException(status_code=400, detail="max_sec must be greater than or equal to min_sec")

    safe_duration = max(15.0, float(payload.duration_sec))
    count = min(8, max(1, int(payload.target_clips)))
    clip_span = min(
        float(payload.max_sec),
        max(float(payload.min_sec), round(safe_duration / count, 1)),
    )
    clip_span = min(clip_span, safe_duration)

    created_at = time.strftime("%Y-%m-%d", time.gmtime())
    now_ms = int(time.time() * 1000)
    clips: List[ClipItemOut] = []

    for idx in range(count):
        max_start = max(0.0, safe_duration - clip_span)
        start_sec = round((idx / max(1, count)) * max_start, 1)
        end_sec = round(min(safe_duration, start_sec + clip_span), 1)
        actual_dur = max(4.0, round(end_sec - start_sec, 1))

        title_base, reason, score = HOOK_TEMPLATES[idx % len(HOOK_TEMPLATES)]
        seg1_end = round(actual_dur * 0.34, 1)
        seg2_end = round(actual_dur * 0.68, 1)

        captions = [
            CaptionSegmentOut(
                id=f"{payload.project_id}-c{idx}-s1",
                startSec=0.0,
                endSec=seg1_end,
                text=title_base.upper(),
                highlightWord="HOOK",
            ),
            CaptionSegmentOut(
                id=f"{payload.project_id}-c{idx}-s2",
                startSec=seg1_end,
                endSec=seg2_end,
                text="Watch how this moment shifts the entire story in seconds.",
                highlightWord="MOMENT",
            ),
            CaptionSegmentOut(
                id=f"{payload.project_id}-c{idx}-s3",
                startSec=seg2_end,
                endSec=actual_dur,
                text="Save this clip and test the hook on your next upload.",
                highlightWord="CLIP",
            ),
        ]

        clips.append(
            ClipItemOut(
                id=f"clip-{now_ms}-{idx}",
                projectId=payload.project_id,
                title=f"{title_base} #{idx + 1}",
                startSec=start_sec,
                endSec=end_sec,
                viralityScore=max(75, score - idx),
                hookReason=reason,
                aspectRatio=payload.aspect_ratio,
                captionPreset="hormozi",
                status="ready",
                captions=captions,
                createdAt=created_at,
            )
        )

    return DetectClipsResponse(project_id=payload.project_id, clips=clips)


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "7860"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
