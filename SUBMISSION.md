# Submission notes (as entered in the form)

Context War: give it a placement question and the packet of records; it answers eligible, ineligible or insufficient_info and cites the five or fewer records that prove it.

Live: https://hk-klymb-ai-hackathon-202.fly.dev (API: POST /api/context-war, contract in the README)

How it decides: only official records count (registrar, exam cell, placement office); emails, chats, resumes, forwarded "updates" and student-typed copies are read but never cited, and authority comes from who issued a record, not what it calls itself. A final policy replaces its draft, an official correction replaces the record it corrects, a corrigendum changes only the rule it names, and the institution's general placement policy applies to every drive. One proven disqualifier is enough for ineligible. A rule with no official record, or equal-authority records that disagree, gives insufficient_info, and the gap is cited.

Measured with the brief's own case formula on 60 final test packets that separate agents wrote from the problem statement and nobody opened before a single run: mean 95/100, 91.7% of decisions correct, 0 invalid responses. The same reader with its authority rules switched off scores 76.9. These packets are ours, not the organiser's; an earlier final pair scored 82.7 before the reader was widened (see README).

No language model at run time: a deterministic reader, so the same packet always gets the same answer in milliseconds.

Pre-built: nothing. The repository starts after kickoff. All people and records in the demo are fictional. PROMPTS.md holds every prompt written for the build and the test-and-revise log.
