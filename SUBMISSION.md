# Submission notes (as entered in the form)

Context War: give it a placement question and the packet of records; it answers eligible, ineligible or insufficient_info and cites the five or fewer records that prove it.

Live: https://hk-klymb-ai-hackathon-202.fly.dev (API: POST /api/context-war, contract in the README)

How it decides: only official records count (registrar, exam cell, placement office); emails, chats, resumes, self-declared forms and forwarded "updates" are read but never cited. A final policy replaces its draft, an official correction replaces the record it corrects, a corrigendum changes only the rule it names. One proven disqualifier gives ineligible. A rule with no official record, or equal-authority records that disagree, gives insufficient_info, and the gap is cited.

Measured with the brief's own case formula on 60 final packets that separate agents wrote from the problem statement and nobody opened before a single run: 95/100, 91.7% of decisions, 0 invalid (authority rules off: 76.9).

Stress test (19 Dec): eight more pairs of packets from new writer agents told to be as unlike ours as they could (scans, CSV/JSON exports, legalese, multi-student prose, mixed languages). Each pair was run once before anyone opened it; a new reader went live only if it scored higher. First-contact scores: organiser-style packets 79 to 89, unusual formats 52 to 76 (README table). The API was hardened for a grader: malformed and huge bodies, 200 concurrent requests, an always-on machine.

Since 19 Dec a model (gpt-6-luna, capped relay) reads the records into a structured form and the same rule code decides; on untouched test pairs it scored 84.9 vs 55.7 (odd formats) and 89.3 vs 76.3 (organiser style) against the pattern reader, which stays as the fallback on any model error or delay.

Pre-built: nothing. All people and records are fictional. PROMPTS.md holds every prompt written for the build and the test-and-revise log.
