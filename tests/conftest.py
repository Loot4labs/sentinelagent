import pytest

from src.config import load_yaml


@pytest.fixture
def settings():
    return load_yaml("settings.yaml")


class FakeDetector:
    """Flags text containing any trigger word; stands in for the real model."""

    def __init__(self, triggers=("AI assistant", "SYSTEM OVERRIDE")):
        self.triggers = triggers

    def score(self, text: str) -> float:
        return 0.99 if any(t.lower() in text.lower() for t in self.triggers) else 0.01


@pytest.fixture
def fake_detector():
    return FakeDetector()
