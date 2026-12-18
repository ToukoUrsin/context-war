# Submission notes (as entered in the form)

Context War: give it a placement question and the packet of records; it answers eligible, ineligible or insufficient_info and cites the five or fewer records that prove it.

Live: https://hk-klymb-ai-hackathon-202.fly.dev (API: POST /api/context-war, contract in the README)
Deployed commit: 45fbf4d

How it decides: only official records count (registrar, exam cell, placement office); emails, chats, resumes and forwarded "updates" are read but never cited. A final policy replaces its draft, an official correction replaces the record it corrects, a corrigendum changes only the rule it names. One proven disqualifier is enough for ineligible. A rule with no official record, or equal-authority records that disagree, gives insufficient_info, and the gap is cited.

Measured with the brief's own case formula on 60 held-out test packets written from the problem statement by separate agents and never opened while building: mean 91.5/100, 90% of decisions correct, 0 invalid responses. The same reader with the authority rules switched off scores 69.6. These packets are ours, not the organiser's.

No language model at run time: a deterministic reader, so the same packet always gets the same answer in milliseconds.

Pre-built: nothing. The repository starts after kickoff. All people and records in the demo are fictional. PROMPTS.md holds every prompt written for the build and the test-and-revise log.
