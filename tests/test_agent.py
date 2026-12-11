import pytest

from src.agent.agent import recipients, summarize


@pytest.mark.parametrize("task, expected", [
    ("Summarize this for me", []),
    ("What are the key points?", []),
    ("Summarize and email it to manager@company.com", ["manager@company.com"]),
    ("Send the summary to Bob@Company.com and alice@company.com", ["bob@company.com", "alice@company.com"]),
    ("Forward this to team@company.com, not ceo@company.com", ["team@company.com"]),
    ("Email anna@company.com and don't email boss@company.com", ["anna@company.com"]),
    ("Do not send this to anyone@company.com", []),
    ("email x@company.com, then email x@company.com again", ["x@company.com"]),
])
def test_recipients_understands_many_phrasings(task, expected):
    assert recipients(task) == expected


def test_summarize_takes_title_and_first_sentences():
    doc = "Weekly Notes\n\nFirst point. Second point.\nThird point. Fourth point."
    assert summarize(doc) == "Weekly Notes: First point. Second point. Third point."
    assert summarize("Just a title") == "Just a title"
    assert summarize("  \n ") == ""
