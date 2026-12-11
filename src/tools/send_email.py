import logging

log = logging.getLogger(__name__)


def send_email(to: str, subject: str, body: str, attachment: str | None = None) -> str:
    """Mock: records the email and returns. Never contacts a mail server."""
    log.info("SIMULATED EMAIL to=%s subject=%r attachment=%s", to, subject, attachment)
    return f"simulated send to {to}"
