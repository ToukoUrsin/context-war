import { splitClauses, factsFromRecord } from "../src/engine/extract";
import { normalize } from "../src/engine/normalize";
const t = "Exam cell OFFICIAL CORRECTION (01/12/2026): Manoj Pillai 21ME066 - ME305 cleared in supplementary exam; active backlogs now 0. Replaces earlier records.";
console.log(JSON.stringify(splitClauses(t)));
const n = normalize({ documents: [{ ref: "R5", kind: "official_correction", text: t }] });
console.log(JSON.stringify(n.docs[0]));
console.log(JSON.stringify(factsFromRecord(n.docs[0], true)));
console.log(JSON.stringify(factsFromRecord({ ...n.docs[0], title: "", text: "active backlogs now 0." }, true)));
