# Problem 1 brief (verbatim from https://klymb.ai/hackathons/klymb-vibe-code, 2026-12-18 14:30Z)

The problems

Pick one of three.

PROBLEM 1
Context War
Which five records, or fewer, prove whether a student qualifies?
+

Build an agent for a fictional campus placement office. Given a question and 30 short records, decide whether a student qualifies for a drive. Cite at most five records.

What to build

Read the policy, official student records and any corrections. A final policy replaces its draft. An official correction replaces the earlier record.
Choose the smallest set of records that proves your answer. You can read the full packet. The five-record limit applies to the citations you return.
A proven disqualifier is enough to rule the student out. Otherwise, flag missing evidence or conflicting records of equal authority as insufficient information.
Test your agent on outdated policies, misleading messages and cases where a single changed fact reverses the answer.

Demo case

Nexa requires a CGPA of at least 7.0 and zero active backlogs (D1). Asha has a 7.2 CGPA (D3) and no active backlogs (D5). A draft requires 7.5 (D2).

Return eligible with D1, D3 and D5 for 100 points. Returning only D1 and D3 earns 88. Adding two unrelated records to the correct three earns 85.

Required output

Accept a case ID, question and documents at POST /api/context-war. Return JSON with decision (eligible, ineligible or insufficient_info) and evidence (one to five distinct document IDs). Duplicate, unknown or missing IDs, or more than five, invalidate the response.

Case score · 100 points

A correct decision earns 40 points. Evidence earns up to 60 points independently.

Evidence points = 120 × matching IDs ÷ (submitted ID count + expected ID count). The best match among accepted minimal evidence sets is used. Invalid responses earn zero.

