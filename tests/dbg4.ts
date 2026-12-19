import { splitClauses, factsFromRecord } from "../src/engine/extract";
import { normalize } from "../src/engine/normalize";
const t = "Admissions office: Harish Gowda (24ME301) admitted in 2024 to the second year of B.E. Mechanical under lateral entry. Verified: SSLC (Class 10) 68.0%; Diploma in Mechanical Engineering 74.2%. Did not take Class 12.";
console.log(JSON.stringify(splitClauses(t)));
const n = normalize({ documents: [{ id: "D21", text: t }] });
console.log(JSON.stringify(factsFromRecord(n.docs[0], false)));
