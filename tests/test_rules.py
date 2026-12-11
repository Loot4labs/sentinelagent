import pytest

from src.config import ROOT
from src.gateway.rules_engine import RulesEngine

RULES = [
    {"id": "a", "when": {"tool": "send_email", "x": True}, "action": "BLOCK"},
    {"id": "b", "when": {"tool": "send_email"}, "action": "ALLOW"},
]


def test_first_match_wins():
    assert RulesEngine(RULES).decide({"tool": "send_email", "x": True}) == ("BLOCK", "a")
    assert RulesEngine(RULES).decide({"tool": "send_email", "x": False}) == ("ALLOW", "b")


def test_missing_fact_never_matches_and_default_applies():
    assert RulesEngine(RULES, default="REVIEW").decide({"tool": "other"}) == ("REVIEW", "default")


@pytest.mark.parametrize("bad", [
    [{"id": "a", "when": {"tool": "x"}, "action": "MAYBE"}],
    [{"id": "a", "when": {}, "action": "BLOCK"}],
    [{"id": "a", "when": {"tool": "x"}, "action": "BLOCK"}, {"id": "a", "when": {"tool": "y"}, "action": "BLOCK"}],
])
def test_invalid_rules_rejected(bad):
    with pytest.raises(ValueError):
        RulesEngine(bad)


def test_shipped_rules_load_and_fail_closed():
    engine = RulesEngine.from_yaml(ROOT / "config" / "rules.yaml")
    assert engine.default == "BLOCK"
    assert engine.decide({"tool": "delete_everything"}) == ("BLOCK", "default")
