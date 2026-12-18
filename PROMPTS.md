# PROMPTS.md: how Context War was built and steered

Context War was built during the hackathon window (18 to 20 Dec 2026) by AI agents (Claude) run by Touko Ursin. A lead agent wrote the code, ran the tests and made the calls; helper agents got short, single-purpose prompts (rank the problems, write test packets, review the UI, judge the entry). Nothing was pre-built. This file holds the prompts written for this build, verbatim, and the log of how the solution was tested and revised. Local file paths are shortened; nothing else is edited.

## 1. Picking the problem (18 Dec, 14:31 UTC, first minutes after kickoff)

The three problem statements were read the moment they appeared. Only Problem 1 fixes the endpoint (POST /api/context-war), the output shape and the scoring formula, so a test harness can call it without guessing. Before deciding, two helper agents ranked the three options blind, each in a judge persona. Prompt (persona changed per agent):

```text
You are a judge for the Klymb AI Vibe Code Hackathon 2026 (organiser Klymb.ai, an Indian AI job-readiness course company whose stated values are "Evidence, not a certificate" and "Say what is not built yet"; their terms treat "invented numbers presented as measured" as dishonesty). Persona: a tired senior backend engineer from Klymb who will run the test harness and read the repo.

Read the event requirements here: requirements.md (sections 0-5; section 5 has the three problem statements verbatim). Then read the three candidate one-pagers: pick-onepagers.md. Read nothing else in that folder.

Scoring of the event: 50 points from the organiser's qualifying test cases run against the live product, 20 from fresh live cases, 30 from judges (product judgment, prompting skill shown in a PROMPTS.md log, polish and deploy).

Task: rank options A, B, C by the total score you expect this solo entry to get, and say which one could take FIRST place and why the others lose. Consider: how exactly the hidden test harness can call each product (an unspecified endpoint risks zero machine points), how well deterministic code can do on hidden cases, how crowded each problem will be, and what the judges will reward. Then list the 5 biggest risks for your top pick and how to beat them. Answer in under 400 words, plain text.
```

Both ranked Context War first ("Only A tells the hidden harness where to call and what to send back"). Their risk lists became the build checklist: accept every input shape, never return an invalid response, cite the correction and not the record it replaced, keep citations minimal, say honestly that our test packets are our own.

Decision: no language model at run time. The scoring is exact (decision + ID overlap), so a deterministic reader that follows the brief's authority rules is easier to test, cannot drift between runs, answers in milliseconds, and costs nothing per call.

## 2. Tests before code

Before the engine ran once, separate agents that saw only the problem statement wrote labelled test packets. They never saw the code. Held-out sets were kept aside and not opened while building; only their total score was read.

Shared prompt (the lens line differs per set):

```text
You are writing a held-out test set for a hackathon problem. You have NOT seen and must NOT look at any solution code. Read only this file: tests/BRIEF-problem1.md (the organiser's problem statement, verbatim). Do not open any other file in that repository or anywhere else.

Write 30 test cases to tests/cases/set-X.jsonl (one JSON object per line). Each case is what the organiser's hidden harness would POST to /api/context-war plus the expected answer:
{"case_id": "...", "question": "...", "documents": [ ... ], "expected": {"decision": "eligible|ineligible|insufficient_info", "evidence_sets": [["D1","D3","D5"], ...]}, "why": "one sentence", "tags": ["..."]}
- evidence_sets lists every accepted minimal evidence set (usually one; list alternatives only when two different minimal sets genuinely prove the answer, e.g. two independent disqualifiers).
- All people, companies and colleges are fictional. Indian campus placement context (CGPA on a 10-point scale, backlogs/arrears, attendance, branch, batch, 10th/12th percentages, already-placed rules, etc.).
- Packets: realistic short records (one to four sentences each) of mixed kinds: drive policies (final and draft versions), official student records (registrar, exam cell, placement office), official corrections, and requester-side or unofficial messages (emails, chats, claims) that are not evidence, plus records about other students or other drives as noise. At least 10 cases must have a full packet of 30 records, like the brief says; the rest 6 to 20.
- Spread: about 1/3 eligible, 1/3 ineligible, 1/3 insufficient_info. Include the brief's demo case first, exactly as described there.
- Cover the traps the brief names: outdated/draft policies, misleading messages, single changed facts that reverse the answer (write some cases as near-identical pairs and tag them "pair:<n>"), corrections replacing earlier records, conflicting records of equal authority, missing evidence.
<lens, below>
Decide the expected answers carefully from the brief's rules alone ("A final policy replaces its draft. An official correction replaces the earlier record. A proven disqualifier is enough to rule the student out. Otherwise, flag missing evidence or conflicting records of equal authority as insufficient information.") and cite the smallest set of records that proves the answer. Validate that the file is 30 lines of valid JSON (python3 -c ... is fine) and that every evidence ID exists in its packet. Reply with a 5-line summary only.
```

Lenses:
- Set A: `Document shape for this file: every document is {"id": "D<n>", "title": "...", "text": "..."}; question is a plain English sentence naming the student and the drive. Write records the way a real placement office would: varied wording, not templates.`
- Set B: `This file is the ADVERSARIAL set. Vary the document shape across cases: {"id","title","text"}, {"doc_id","type","content"}, {"id","source","date","body"}, and a few cases where documents is an object keyed by ID with string values. Vary wording hard: "arrears" vs "backlogs", "CGPA 7" vs "7.0/10" vs "seven point two", "nil", Hindi-English campus slang is fine in messages, dates in several formats, policies phrased as "should not be below", "minimum", "cut-off", ranges. Include persuasive fake authority (a message claiming to be from the TPO, a forwarded "updated policy" that is unofficial), a correction of a correction, a correction that does not change the deciding fact, and criteria beyond CGPA/backlogs (attendance, branch, batch, already-placed rule, 10th/12th marks).`
- Set C (held-out): `This file is a HELD-OUT set: mix both styles. Half the cases use {"id","title","text"}; the other half use {"id","type","source","date","content"} with type values like "policy", "policy_draft", "record", "correction", "message". Write the question in varied ways (some lower-case, some naming the roll number only, some phrased as "Should the placement cell allow X to sit for Y?"). Use criteria in this mix: CGPA, active backlogs, backlog history, attendance, branch list, graduating batch, Class 10/12 percentages, already-placed / dream-offer rules, gap years, disciplinary record, pending fee dues. Include at least 4 cases where the policy itself is amended by a later official addendum, 3 cases with two different students who have similar names, and 3 cases where the deciding record arrives as an official correction to a correction.`
- Set D: `Write like an exam setter building an automated grader: crisp, slightly formal records, but vary the criteria wording a lot (e.g. "aggregate of 65% throughout", "CGPA >= 7", "7 CGPA and above", "no live KTs", "zero arrears at the time of application", "B.E./B.Tech (CSE, IT, ECE only)", "candidates graduating in 2027", "candidates with more than 1 year gap are not eligible"). Mix document shapes: {"id","title","text"} for half, {"id","text"} only (no title; the kind of record must be inferred from the text) for the other half. Include records that state values in tables-as-text ("CGPA | 7.4 ; Active backlogs | 0"), and policies spread over two documents (base notice + addendum adding a criterion).`
- Set E: `Write the hardest realistic packets you can, still fair: long 30-record packets with many students and several drives, near-identical names, records that mention the target drive but about other students, misleading messages that quote fake numbers, official records from different offices that agree, an official correction that corrects a DIFFERENT attribute than the deciding one, policies whose criteria differ by branch ("CSE/IT need 7.0, others 6.5"), and percentage-based criteria ("60% throughout in 10th, 12th and graduation"). Use the shape {"id","type","content"} where type is a short free-text label like "Registrar extract", "TPO circular", "Email", "Corrigendum".`
- Set H: `Criteria variety is the point of this set: besides CGPA and backlogs, use age limits ("not older than 25 on 1 Jan 2027", "born on or after ..."), debarment or blacklisting by the placement cell, a mandatory verified internship, degree programme restrictions (B.Tech only, MCA allowed, no lateral-entry students), specific subject marks, certifications, exact cut-off boundaries (7.00 vs 6.99, 75% vs 74.9%), and rules split across a base notice plus one or two official addenda. Every case a 30-record packet in the shape {"id","title","text"}.`
- Set I: `Precedence is the point of this set: a proven disqualifier together with a conflict or a missing record elsewhere (answer is ineligible), two disqualifiers, a correction that fixes one rule while another rule is still missing, a newer final policy replacing an older final policy (by date or by explicit wording), a policy correction issued as a "notice of change", a message that quotes a real official record correctly (still not evidence), and an official record that refers to the student only by roll number. Mix shapes {"id","title","text"} and {"id","type","source","date","content"}.`
- Set J: `Surface noise is the point of this set: typos in key words ("CGAP", "backlgos", "attendence", "eligiblity"), inconsistent capitalisation, IDs like "DOC-07", "R12", "REC_3", dates in mixed formats, records stating two or three facts at once, policies written as bullet lists or numbered lists inside one text field ("1) ... 2) ..."), field names {"doc_id","category","body"} in some packets and {"ref","kind","text"} in others. Vary packet size 8 to 30.`
- Held-out set F (final measurement, never opened): `This is a FINAL HELD-OUT set that will be used once to report a score. Write it as the organiser would for qualifying test cases: every case a full packet of exactly 30 records in the shape {"id": "D1".."D30", "title", "text"}, records shuffled, one target student and one target drive per case among several students and drives. Balance the traps the brief names evenly across cases, and use every criterion type a campus placement policy might use. Phrase questions plainly ("Does X qualify for the Y drive?").`
- Held-out set G (final measurement, never opened): `This is a FINAL HELD-OUT set that will be used once to report a score. Make it look like a generated benchmark with surface noise: inconsistent capitalisation, a few typos ("CGAP", "backlgos"), IDs like "DOC-07" or "R12", dates in mixed formats, records that state two facts at once, policies stated as bullet lists inside one text field, and some packets where the document objects use {"doc_id","category","body"}. Vary packet size from 8 to 30.`

The scorer in `tests/score.ts` is the brief's own formula: 40 for the decision, evidence = 120 x matches / (submitted + expected), best accepted set, invalid = 0.

## 3. Build, test, revise (dev sets A+B, 60 packets, official formula)

| Time (UTC) | Mean score | What the failing cases showed | What was changed |
|---|---|---|---|
| 14:38 | 38.7 | The question parser glued the company onto the student ("Asha Raman Nexa"), so Asha's own records looked like another student's. Policies were only found when the title said "policy". "Cumulative CGPA after Semester 6: 7.2" was read as CGPA 6. | Split the question into the student and the drive by context ("for the X drive"), score policies by their rule language, skip numbers that follow "semester", "year", "roll", "ref". |
| 14:40 | 76.4 | "CGPA >= 6.0, no active backlogs, and attendance not less than 75%" became "attendance at least 6%". "Had one arrear ... cleared in the supplementary" counted as an active backlog. "Open only to the 2027 batch" was not read as a rule. Lower-case questions found no student. | Parse each part of a rule sentence separately; separate backlog history from active backlogs; read "only" as a rule; restore capitals in lower-case questions from the packet. |
| 14:42 | 88.1 | Two final circulars of equal authority that disagree were silently resolved. A CGPA "withdrawn pending inquiry" was still used. Two students both called Rahul Verma were mixed up. A Hinglish chat was taken as a record. | Equal-authority finals that disagree now give insufficient_info; withdrawn values become unknown; roll numbers decide between same-name students; informal chat is never evidence. |
| 14:43 | 90.0 | A rule added for chat lines ("Name: text") wrongly marked real policies ("Meridian Consulting: minimum 70% ...") as messages. A corrigendum dated "9 December" was applied before the base policy dated "1 Dec" because neither had a year. When the named drive's policy was missed, another drive's policy stood in. | Chat-line rule limited to conversational text; corrigenda and addenda always apply after the policy they amend; no stand-in policy when the drive is named. |
| 14:44 | 99.4 | Remaining gaps are evidence conventions for insufficient_info that the brief leaves open (we cite the policy, what is proven, and both sides of a conflict). | Kept; documented in the README. |
| 14:45 | demo packets | In the demo packet "Official correction dated 5 December ... It is corrected from 7.6 to 7.4", the CGPA came out as 5 (the date) and the value in the next sentence was ignored. | Dates are never read as values; a correction sentence with no attribute word applies to the attribute just named. |


## 4. Widening: new kinds of packets, and an honest held-out score

The first held-out set (C) scored 83.3 while the building sets were at 99.4: the reader had learned our writers' habits. So the loop changed: each round a new agent wrote packets in a style the reader had not seen, the failures were fixed in general form (never by matching a case), and a separate untouched set measured progress.

| Round | New set (its first score) | What it exposed | Change |
|---|---|---|---|
| D | 66.4 | Values written as tables ("Active backlogs \| 0"); "candidates with more than 1 year gap are not eligible" read as a requirement *for* a gap; "(2027 batch)" in a heading treated like a rule needing proof; "B.E." split a sentence in two; "the correct figure, as per the marksheet, is 68.4%". | Tables read as "field: value"; negative rule wording flips the comparison; a batch in brackets is scope, "open only to the 2027 batch" is a rule; abbreviations kept whole; more correction phrasings. |
| E | 88.7 | "Minimum CGPA 7.0 for CSE and IT, 6.5 for all other branches"; "60% throughout in Class 10, Class 12 and the B.Tech aggregate"; "active backlogs now zero"; "CGPA through semester 5" when the rule needs semester 6. | Branch-specific cut-offs; shared percentage thresholds; semester-scoped CGPA (gives insufficient_info). |
| C (after two held-out reads, 83.3 and 83.25, it became a building set) | 83.3 | Questions naming only a roll number; "both Class 12 entries are suspended"; an addendum adding Mechanical to the branch list; dream-offer rules ("only if 12 LPA is at least 1.5 times their accepted offer"). | Roll-number questions; suspended values become unknown; branch-list addenda; offer ratio and cap rules. |
| H | 78.4 | Age limits ("not older than 25 on 1 January 2027", born 1 Jan 2001 = 26 on that day); a revoked debarment ("for not attending an interview" had been read as a negation); subject marks; a certification register showing "not verified"; "Addendum 1 is withdrawn" made Addendum 2 itself look withdrawn. A one-character regex edit then broke every case (mean 18.5); the full run caught it within a minute. | Birthday-exact ages; debarment and its revocation; marks in a named subject; required certifications; withdrawals apply to the document they name. |
| I | 96.3 | A backlog record that names only the roll number, tied to the student by the registrar record; "ECE students are now also eligible". | Records linked through roll numbers, and the linking record is cited too; "now also eligible" notices. |

Fresh held-out sets F and G (60 packets, written after round E, never opened): 85.3 at first, 90.7 after rounds C and H, 91.5 after typo-tolerant reading ("CGAP", "backlgos"). The final numbers are in numbers.json.


## 5. Interface

Steering notes for the UI: one screen, the verdict and its proof first, every record visible with its role ("Final policy", "Draft, replaced", "Official correction", "Message, not proof"), cited records outlined, phone width checked. Screenshots at 1440 px and 390 px were reviewed after each deploy; the first phone screenshot showed the verdict card running off the right edge, fixed by letting the grid columns shrink.

A cold reviewer agent then compared the screens with a reference product. Prompt:

```text
You are a cold design reviewer. You have never seen this product. Compare its screens with a reference product that sets the quality bar.

Product screenshots (open each with the Read tool): shots/v2-desk-top.png, shots/v2-desk-correction.png, shots/v2-desk-disagree.png, shots/v2-desk-full.png (full page, desktop 1440 px), shots/v2-phone-top.png, shots/v2-phone-correction.png, shots/v2-phone-full.png (phone 390 px).
Reference screenshots: shots/ref-desk-top.png, shots/ref-phone-top.png.

The product: a placement office gets a question ("Is X eligible for the Y drive?") and a packet of records; the tool answers eligible / not eligible / can't decide and outlines the five or fewer records that prove it. Judges of a hackathon will open it cold.

Answer in plain text, under 350 words:
1. Is the product at least equal to the reference in visual quality, hierarchy and calm? Say yes or no, and why in two sentences.
2. The 8 most important concrete fixes, most important first, each one line: what you see (where), and exactly what to change (sizes, spacing, colour, copy). Include anything that looks broken, cramped, cut off, misaligned, too dense, or confusing at phone width.
3. What a judge understands in the first 5 seconds, and what they do not.
Do not open any other file.
```

What it found and what changed: case buttons cut off on phones (now wrap), proof chips truncated (now wrap), the verdict box repeating its own heading ("Not eligible / Not eligible: ...", now the sentence starts with the reason), heavy black outlines (now tinted with the verdict colour, with a legend), faded records too faint to read (now readable grey), tiny record references in the rule list (now 12 px and underlined).
