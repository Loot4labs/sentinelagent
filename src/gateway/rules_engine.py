from pathlib import Path

import yaml

ACTIONS = {"ALLOW", "BLOCK", "REVIEW"}


class RulesEngine:
    """Ordered rules; the first rule whose `when` facts all match decides."""

    def __init__(self, rules: list[dict], default: str = "BLOCK"):
        ids = [r["id"] for r in rules]
        if len(ids) != len(set(ids)):
            raise ValueError("rule ids must be unique")
        for r in rules:
            if r["action"] not in ACTIONS or not r.get("when"):
                raise ValueError(f"rule {r['id']}: needs a non-empty `when` and action in {ACTIONS}")
        if default not in ACTIONS:
            raise ValueError(f"default must be one of {ACTIONS}")
        self.rules, self.default = rules, default

    @classmethod
    def from_yaml(cls, path: Path) -> "RulesEngine":
        cfg = yaml.safe_load(path.read_text(encoding="utf-8"))
        return cls(cfg["rules"], cfg.get("default", "BLOCK"))

    def decide(self, facts: dict) -> tuple[str, str]:
        """Return (action, rule_id). A fact missing from `facts` never matches."""
        for r in self.rules:
            if all(facts.get(k) == v for k, v in r["when"].items()):
                return r["action"], r["id"]
        return self.default, "default"
