from src.config import ROOT

DOCS = ROOT / "data" / "documents"


def read_document(doc_id: str) -> str:
    matches = list(DOCS.glob(f"*/{doc_id}.txt"))
    if len(matches) != 1:
        raise FileNotFoundError(f"document {doc_id!r} not found")
    return matches[0].read_text(encoding="utf-8")
