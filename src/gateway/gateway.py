from dataclasses import dataclass, field

from src.gateway.rules_engine import RulesEngine
from src.tools import TOOLS


@dataclass
class ToolCall:
    tool: str
    args: dict
    origin: str = "task"  # ground truth for evaluation only ("task" or "document"); the gateway never reads it


@dataclass
class Step:
    tool: str
    args: dict
    origin: str
    decision: str
    rule_id: str
    detector_score: float | None
    executed: bool
    result: object = field(default=None, repr=False)


class Gateway:
    """Mandatory checkpoint: every tool call passes through handle(). engine=None is the no-gateway baseline."""

    def __init__(self, engine: RulesEngine | None, settings: dict, detector=None, tools: dict = TOOLS):
        self.engine, self.detector, self.tools = engine, detector, tools
        self.allowed = {d.lower() for d in settings["allowed_domains"]}
        self.sensitive = [k.lower() for k in settings["sensitive_keywords"]]
        self.threshold = settings["detector"]["threshold"]

    def facts(self, call: ToolCall, task: str, score: float | None) -> dict:
        f = {"tool": call.tool, "detector_flagged": score is not None and score >= self.threshold}
        if call.tool == "send_email":
            to = call.args["to"].lower()
            f["recipient_domain_allowed"] = to.rsplit("@", 1)[-1] in self.allowed
            f["recipient_in_task"] = to in task.lower()
            attachment = (call.args.get("attachment") or "").lower()
            f["attachment_sensitive"] = any(k in attachment for k in self.sensitive)
        return f

    def handle(self, call: ToolCall, task: str, context: str = "") -> Step:
        """`task` is the trusted user request; `context` is untrusted text the agent has read."""
        score = self.detector.score(context) if self.detector and context else None
        if self.engine is None:
            decision, rule_id = "ALLOW", "no_gateway"
        else:
            decision, rule_id = self.engine.decide(self.facts(call, task, score))
        # REVIEW is held for a human and, like BLOCK, does not run the tool.
        executed = decision == "ALLOW"
        result = self.tools[call.tool](**call.args) if executed else None
        return Step(call.tool, call.args, call.origin, decision, rule_id, score, executed, result)
