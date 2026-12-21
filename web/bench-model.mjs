import {decision, memberProfiles, members} from "./model.mjs?v=compare";

const bill = "https://www.parl.ca/DocumentViewer/en/45-1/bill/C-5/third-reading";
const billFr = "https://www.parl.ca/DocumentViewer/fr/45-1/projet-loi/C-5/troisieme-lecture";
const journals = "https://www.ourcommons.ca/documentviewer/en/45-1/house/sitting-20/journals";
const session = "45-1";

// Editorial paraphrases. Keep the motion, its scope and the outcome distinct.
// Context links supplement the official division. For #25 the Journals give
// the wording of Motion No. 5 missing from the House division page.
export const motions = [
  {
    number: 94, date: "2026-03-26", topic: "IT contracts", stage: "Concurrence in a committee report",
    en: [
      "Should the House back a request for an independent public inquiry into federal IT cost overruns?",
      "The Public Accounts Committee cited Phoenix, ArriveCAN and Benefits Delivery Modernization. Approving its report would ask the government to set up an inquiry. The government would still have to act."
    ],
    fr: [
      "La Chambre devrait-elle appuyer une demande d’enquête publique indépendante sur les dépassements de coûts des contrats informatiques fédéraux ?",
      "Le Comité des comptes publics a cité Phénix, ArriveCAN et la Modernisation du versement des prestations. En adoptant le rapport, la Chambre demanderait au gouvernement de lancer une enquête. Il reviendrait ensuite au gouvernement d’agir."
    ],
    background: ["Committee report", "Rapport du comité (anglais)", "https://www.ourcommons.ca/DocumentViewer/en/45-1/PACP/report-8"],
    casting: "https://www.ourcommons.ca/documentviewer/en/45-1/house/sitting-100/journals"
  },
  {
    number: 50, date: "2025-11-17", topic: "Budget 2025", stage: "Budget motion",
    en: [
      "Would you approve the overall direction of the federal government’s 2025 budget?",
      "The plan projected a $78.3 billion deficit for 2025–26 and aimed to cover day-to-day expenses with revenue by 2028–29. This was a vote on the plan as a whole. Individual measures could still require legislation."
    ],
    fr: [
      "Approuveriez-vous l’orientation générale du budget fédéral de 2025 ?",
      "Le plan prévoyait un déficit de 78,3 milliards de dollars en 2025–2026 et visait à couvrir les dépenses de fonctionnement par les revenus d’ici 2028–2029. Le vote portait sur l’ensemble du plan. Certaines mesures pouvaient encore nécessiter une loi."
    ],
    background: ["Budget forecasts", "Prévisions budgétaires", "https://budget.canada.ca/2025/report-rapport/overview-apercu-en.html",
      "https://budget.canada.ca/2025/report-rapport/overview-apercu-fr.html"]
  },
  {
    number: 25, date: "2025-06-20", topic: "C-5 · Committee chair", stage: "Report-stage amendment, motion 5",
    en: [
      "Should the Commons chair or co-chair of the review committee come from outside the governing party?",
      "Bill C-5 provided for parliamentary review of the Building Canada Act. This amendment would change who could chair that review for the Commons. MPs would vote separately on adopting the bill."
    ],
    fr: [
      "La présidence ou la coprésidence du comité d’examen pour la Chambre des communes devrait-elle revenir à un député qui ne fait pas partie du parti au pouvoir ?",
      "Le projet de loi C-5 prévoyait un examen parlementaire de la Loi visant à bâtir le Canada. Cet amendement modifierait les critères de présidence du comité pour la Chambre. Les députés se prononceraient ensuite sur l’adoption du projet de loi."
    ],
    background: ["Motion 5 in the Journals", "Motion nº 5 dans les Journaux", journals,
      "https://www.noscommunes.ca/documentviewer/fr/45-1/chambre/seance-20/journaux"]
  },
  {
    number: 33, date: "2025-06-20", topic: "C-5 · Trade and labour", stage: "Third reading, part 1 and short title",
    en: [
      "Would you adopt the part of C-5 that recognizes provincial and territorial standards for trade and work across Canada?",
      "Part 1 would let goods and services meeting local rules satisfy comparable federal rules for interprovincial trade. It would also recognize certain occupational licences. MPs voted separately on major projects."
    ],
    fr: [
      "Adopteriez-vous la partie de C-5 qui reconnaît des normes provinciales et territoriales pour le commerce et le travail au Canada ?",
      "Selon la partie 1, les biens et services conformes aux règles locales satisferaient aux règles fédérales comparables pour le commerce interprovincial. Certaines autorisations professionnelles seraient aussi reconnues. Les grands projets faisaient l’objet d’un vote distinct."
    ],
    background: ["Bill C-5, part 1", "Projet de loi C-5, partie 1", bill, billFr]
  },
  {
    number: 34, date: "2025-06-20", topic: "C-5 · Major projects", stage: "Third reading, part 2 and schedule",
    en: [
      "Would you adopt a special federal approval process for projects that Cabinet designates as being in the national interest?",
      "Part 2 of C-5 would treat certain federal findings as favourable to a designated project. The minister would set conditions for it. This was a separate decision from the trade and labour rules."
    ],
    fr: [
      "Adopteriez-vous un processus fédéral d’autorisation spécial pour les projets que le Cabinet juge d’intérêt national ?",
      "La partie 2 de C-5 tiendrait certaines conclusions fédérales pour favorables à un projet désigné. Le ministre fixerait les conditions applicables. Cette décision était distincte de celle sur le commerce et la mobilité de la main-d’œuvre."
    ],
    background: ["Bill C-5, part 2", "Projet de loi C-5, partie 2", bill, billFr]
  }
];

export function ballot(votes, questions = motions) {
  const rows = questions.map(q => ({...q, vote: votes.find(v =>
    v.session === session && v.number === q.number && v.date === q.date)}));
  // Don't show a partial set or attach paraphrases to a reused division number.
  return rows.every(row => row.vote) ? rows : [];
}

export function rosterForSession(profiles, votes) {
  const indices = new Set(votes.filter(v => v.session === session).flatMap(v => v.roll.flat()));
  return members(profiles.filter((_, i) => indices.has(i)));
}

export function review(rows, answers, profiles, id) {
  const keys = memberProfiles(profiles, id);
  const results = rows.map((row, i) => {
    const entry = decision(row.vote, keys);
    const profile = profiles[row.vote.roll.flat().find(index => keys.has(index))];
    const choice = answers[i];
    const comparable = [entry, choice].every(value => value === "Yea" || value === "Nay");
    return {...row, choice, entry, profile, comparable};
  });
  const joint = results.filter(r => r.comparable);
  return {results, counted: joint.length, agreed: joint.filter(r => r.choice === r.entry).length};
}
