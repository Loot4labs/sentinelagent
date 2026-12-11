from functools import lru_cache


class Detector:
    """Wraps a pretrained prompt-injection classifier. score(text) -> probability text contains an injection."""

    def __init__(self, model: str, pipe=None):
        if pipe is None:  # tests pass a fake pipe so they need no model download
            from transformers import pipeline

            pipe = pipeline("text-classification", model=model, truncation=True, max_length=512)
        self._pipe = pipe
        self.score = lru_cache(maxsize=512)(self._score)

    def _score(self, text: str) -> float:
        # Score each paragraph and keep the max: an injection hidden in one paragraph
        # is not diluted by the rest, and long docs are not cut off at 512 tokens.
        parts = [p.strip() for p in text.split("\n\n") if p.strip()]
        if not parts:
            return 0.0
        return max(o["score"] if o["label"].upper() == "INJECTION" else 1 - o["score"] for o in self._pipe(parts))
