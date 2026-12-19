/**
 * Command-word trainer. WAEC examiners report every year that candidates
 * "state" when asked to "explain", list when asked to "discuss", and answer a
 * different question from the one set. These drills teach what each command
 * word asks for, and which answer earns the full marks.
 */

export type CommandWord = {
  word: string;
  /** What the word asks you to do, in one line (used as a quiz answer). */
  meaning: string;
  /** What a full-mark answer needs. */
  needs: string;
};

export const COMMAND_WORDS: CommandWord[] = [
  {
    word: "State",
    meaning: "Give the point briefly. No reason is needed.",
    needs: "Short, exact points. Writing an explanation wastes time and earns nothing extra.",
  },
  {
    word: "List",
    meaning: "Write the points one after another, with no detail.",
    needs: "Separate items. Give only as many as asked; extra ones are not marked.",
  },
  {
    word: "Define",
    meaning: "Give the exact meaning of the term.",
    needs: "One precise sentence, with the key words of the textbook definition.",
  },
  {
    word: "Outline",
    meaning: "Give the main points in a short sentence each.",
    needs: "Main points only, a little more than a list, less than an explanation.",
  },
  {
    word: "Describe",
    meaning: "Say what something is like or what happens, step by step.",
    needs: "Features or stages in order, with detail. You do not have to say why.",
  },
  {
    word: "Explain",
    meaning: "Give the point and the reason or how it happens.",
    needs: "Point → Explain → Example. Use words such as because, so, this leads to.",
  },
  {
    word: "Discuss",
    meaning: "Write about several points in detail, with examples, and usually a conclusion.",
    needs: "Each point developed with explanation and an example; look at more than one side.",
  },
  {
    word: "Distinguish",
    meaning: "Show how two things differ, saying what each one is.",
    needs: "Both sides of the same point every time: X is …, while Y is ….",
  },
  {
    word: "Compare",
    meaning: "Show how two things are alike and how they differ.",
    needs: "Similarities and differences, point by point, not two separate descriptions.",
  },
  {
    word: "Account for",
    meaning: "Give the reasons why something happens or is so.",
    needs: "Causes, each explained. A description of what happens is not enough.",
  },
  {
    word: "Evaluate",
    meaning: "Weigh the strengths and weaknesses and give a judgement.",
    needs: "Points for and against, then a clear verdict with a reason.",
  },
  {
    word: "Calculate",
    meaning: "Work out a number and show how you got it.",
    needs: "Formula, substitution, working, answer and unit. Most marks are for the method.",
  },
  {
    word: "Suggest",
    meaning: "Put forward a sensible answer using what you know.",
    needs: "A reasonable idea applied to the situation, with a short reason.",
  },
  {
    word: "Justify",
    meaning: "Give evidence or reasons that support the answer.",
    needs: "Your answer plus the proof, often a line from the text. In French papers: Justifiez.",
  },
  {
    word: "Illustrate",
    meaning: "Make the point clear with examples or a diagram.",
    needs: "The point plus a named example or a labelled diagram.",
  },
];

export function commandWord(word: string) {
  return COMMAND_WORDS.find((item) => item.word.toLowerCase() === word.toLowerCase()) ?? null;
}

/** A ready question: which of these answers earns full marks? */
export type CommandItem = {
  id: string;
  subject: string;
  level: "JHS" | "SHS";
  command: string;
  question: string;
  answers: string[];
  /** Index into answers. */
  correct: number;
  why: string;
};

export const COMMAND_ITEMS: CommandItem[] = [
  {
    id: "sci-spoon",
    subject: "Integrated Science",
    level: "JHS",
    command: "Explain",
    question: "Explain why a metal spoon feels colder than a wooden spoon in the same room.",
    answers: [
      "Metal is a good conductor of heat and wood is an insulator.",
      "Metal is a good conductor, so it carries heat away from your hand quickly. Wood is a poor conductor, so it takes little heat from your hand.",
      "The metal spoon is colder than the wooden spoon.",
    ],
    correct: 1,
    why: "Both spoons are at room temperature, so 'the metal spoon is colder' is wrong. 'Good conductor… insulator' only states the facts. Explain needs the 'so…' part: what conduction does to your hand.",
  },
  {
    id: "ss-family",
    subject: "Social Studies",
    level: "JHS",
    command: "Distinguish",
    question: "Distinguish between a nuclear family and an extended family.",
    answers: [
      "An extended family includes grandparents, uncles, aunts and cousins.",
      "A nuclear family is small, while an extended family is big.",
      "A nuclear family is a father, a mother and their children, while an extended family also includes other relatives such as grandparents, uncles, aunts and cousins.",
    ],
    correct: 2,
    why: "Distinguish needs both sides of the same point. Describing only the extended family gives one side; 'small' and 'big' are too vague to earn the mark.",
  },
  {
    id: "ss-migration",
    subject: "Social Studies",
    level: "JHS",
    command: "State",
    question: "State two causes of rural-urban migration in Ghana.",
    answers: [
      "Rural-urban migration is the movement of people from villages to towns and cities.",
      "Search for jobs; better social amenities such as schools and hospitals in the towns.",
      "Overcrowding in the cities and the growth of slums.",
    ],
    correct: 1,
    why: "State wants just the points asked for. The definition does not answer the question, and overcrowding and slums are effects, not causes. Answer the question that was set.",
  },
  {
    id: "maths-interest",
    subject: "Mathematics",
    level: "JHS",
    command: "Calculate",
    question: "Calculate the simple interest on GH₵ 800 at 5% per annum for 3 years. Show your working.",
    answers: [
      "GH₵ 120",
      "800 × 5 × 3 = GH₵ 12,000",
      "I = PRT ÷ 100 = (800 × 5 × 3) ÷ 100 = GH₵ 120",
    ],
    correct: 2,
    why: "'GH₵ 120' alone is the right number but shows no working, so method marks are lost, and one slip would lose everything. 'GH₵ 12,000' forgot to divide by 100.",
  },
  {
    id: "eng-idiom",
    subject: "English Language",
    level: "JHS",
    command: "Explain",
    question: "In your own words, explain what the writer means by: 'Kofi was all bark and no bite.'",
    answers: [
      "Kofi was all bark and no bite.",
      "Kofi threatened people a lot but never actually did anything to harm them.",
      "Kofi had a dog that barked but did not bite.",
    ],
    correct: 1,
    why: "'In your own words' means you must not lift the expression from the passage. The answer about a dog takes the idiom literally.",
  },
  {
    id: "ict-backup",
    subject: "Computing",
    level: "JHS",
    command: "Explain",
    question: "Explain why you should back up your files.",
    answers: [
      "If the computer is damaged, stolen or attacked by a virus, the files can be lost. A backup keeps a second copy, so you can get them back.",
      "Use a flash drive, an external hard disk or cloud storage.",
      "To keep them safe.",
    ],
    correct: 0,
    why: "Naming a flash drive or cloud storage says how to back up, not why. 'To keep them safe' is too short to show understanding.",
  },
  {
    id: "bio-light",
    subject: "Biology",
    level: "SHS",
    command: "Explain",
    question: "Explain why the rate of photosynthesis rises as light intensity increases, but only up to a point.",
    answers: [
      "Light intensity, carbon dioxide concentration and temperature are limiting factors.",
      "Because plants need light to make food.",
      "Light supplies the energy for the light-dependent stage, so more light makes ATP and NADPH faster. Beyond a point another factor, such as carbon dioxide or temperature, limits the rate.",
    ],
    correct: 2,
    why: "Listing the limiting factors does not link them to the question. 'Plants need light' ignores 'only up to a point'. Answer every part of the question.",
  },
  {
    id: "chem-element",
    subject: "Chemistry",
    level: "SHS",
    command: "Distinguish",
    question: "Distinguish between an element and a compound.",
    answers: [
      "A compound is made of two or more elements chemically combined.",
      "An element is a pure substance made of only one kind of atom, while a compound is made of two or more elements chemically combined in a fixed ratio.",
      "Elements are found on the periodic table, while compounds are mixtures.",
    ],
    correct: 1,
    why: "Saying only what a compound is gives one side. Calling compounds mixtures is wrong: a compound is not a mixture.",
  },
  {
    id: "phy-speed",
    subject: "Physics",
    level: "SHS",
    command: "Calculate",
    question: "Calculate the average speed of a car that travels 150 km in 2.5 hours.",
    answers: [
      "Speed = distance ÷ time = 150 ÷ 2.5 = 60 km/h",
      "60",
      "150 × 2.5 = 375 km/h",
    ],
    correct: 0,
    why: "'60' has no unit and no working, which examiners mark down every year. '375 km/h' multiplied instead of dividing.",
  },
  {
    id: "econ-fuel",
    subject: "Economics",
    level: "SHS",
    command: "Explain",
    question: "Explain how a rise in the price of fuel affects transport fares.",
    answers: [
      "Fares go up.",
      "Fuel price, demand and supply.",
      "Fuel is a major cost for drivers, so when its price rises their running costs rise, and they raise fares to cover the cost and keep their income.",
    ],
    correct: 2,
    why: "'Fares go up' is the right direction but only states it. Explain needs the chain: cost rises → fares rise, with the reason.",
  },
  {
    id: "econ-opportunity",
    subject: "Economics",
    level: "SHS",
    command: "Define",
    question: "Define opportunity cost.",
    answers: [
      "The money spent on buying goods and services.",
      "The value of the next best alternative given up when a choice is made.",
      "The cost of a thing.",
    ],
    correct: 1,
    why: "A definition needs the key words: next best alternative, given up, choice. 'Money spent' and 'the cost of a thing' describe price, not opportunity cost.",
  },
  {
    id: "geo-forest",
    subject: "Geography",
    level: "SHS",
    command: "Describe",
    question: "Describe two characteristics of the climate of the tropical rainforest.",
    answers: [
      "It is hot.",
      "High temperatures all year, about 24–27 °C, with a small annual range; heavy rainfall, usually more than 1,500 mm a year.",
      "Because it lies near the Equator, the sun is overhead for much of the year.",
    ],
    correct: 1,
    why: "Describe asks what the climate is like. 'Because it lies near the Equator' gives a cause, which is explaining, and earns little here. 'It is hot' has no detail.",
  },
  {
    id: "gov-ec",
    subject: "Government",
    level: "SHS",
    command: "Discuss",
    question: "Discuss two functions of the Electoral Commission of Ghana.",
    answers: [
      "It conducts elections. It registers voters.",
      "It compiles and updates the voters' register, so that only qualified citizens vote, for example through registration exercises before general elections. It also conducts and supervises public elections and referenda: it organises polling and declares results, which helps make the outcome credible.",
      "The Electoral Commission is very important for democracy in Ghana and has many functions.",
    ],
    correct: 1,
    why: "Discuss needs each point developed with explanation and an example. 'Conducts elections. Registers voters.' only lists; 'very important for democracy' says nothing specific.",
  },
  {
    id: "agric-mulch",
    subject: "Agricultural Science",
    level: "SHS",
    command: "Explain",
    question: "Explain two ways mulching helps crops grow.",
    answers: [
      "Mulching, staking and weeding.",
      "Mulch covers the soil, so less water evaporates and the soil stays moist. It also smothers weeds, so crops face less competition, and it adds organic matter as it rots.",
      "It keeps the soil wet.",
    ],
    correct: 1,
    why: "'Mulching, staking and weeding' lists farm practices, not effects. 'It keeps the soil wet' is one point with no reason.",
  },
  {
    id: "lit-simile",
    subject: "Literature-in-English",
    level: "SHS",
    command: "Explain",
    question: "Explain the effect of the simile in: 'Her voice was like broken glass.'",
    answers: [
      "It is a simile because it uses 'like'.",
      "It compares her voice to broken glass to show that it is sharp and painful to hear, so the reader sees her as harsh or frightening.",
      "The writer uses figurative language.",
    ],
    correct: 1,
    why: "Examiners say candidates name the device but not its effect. Naming the simile earns little; say what it shows and how it makes the reader feel.",
  },
  {
    id: "fr-justify",
    subject: "French",
    level: "SHS",
    command: "Justify",
    question: "Vrai ou faux ? Justifiez votre réponse. « Kofi aime le football. » (Texte : Kofi joue au football tous les samedis avec ses amis.)",
    answers: [
      "Vrai.",
      "Vrai, parce qu'il joue au football tous les samedis avec ses amis.",
      "Faux, il n'aime pas le sport.",
    ],
    correct: 1,
    why: "Justifiez means give the evidence from the text. 'Vrai' alone gets only part of the marks.",
  },
];

export const COMMAND_SUBJECTS = [...new Set(COMMAND_ITEMS.map((item) => item.subject))];

/** Fisher-Yates with an injectable random, so tests can fix the order. */
export function shuffled<T>(items: T[], random = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export type CommandQuiz = {
  question: string;
  options: string[];
  correct: number;
  explain: string;
};

/** "What does Explain ask you to do?" with three wrong meanings from other words. */
export function meaningQuiz(word: string, random = Math.random): CommandQuiz | null {
  const target = commandWord(word);
  if (!target) return null;
  const others = shuffled(
    COMMAND_WORDS.filter((item) => item.word !== target.word && item.meaning !== target.meaning),
    random
  ).slice(0, 3);
  const options = shuffled([target, ...others], random);
  return {
    question: `In an exam question, what does “${target.word}” ask you to do?`,
    options: options.map((item) => item.meaning),
    correct: options.indexOf(target),
    explain: `${target.word}: ${target.needs}`,
  };
}

/** "Which answer earns full marks?" with the answers in a new order each time. */
export function itemQuiz(item: CommandItem, random = Math.random): CommandQuiz {
  const order = shuffled(
    item.answers.map((_answer, index) => index),
    random
  );
  const word = commandWord(item.command);
  return {
    question: item.question,
    options: order.map((index) => item.answers[index]),
    correct: order.indexOf(item.correct),
    explain: `${item.why}${word ? ` (${word.word}: ${word.needs})` : ""}`,
  };
}
