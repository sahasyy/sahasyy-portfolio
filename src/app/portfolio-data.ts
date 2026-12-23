export type Detail = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  paragraphs: string[];
  image: string;
  images?: { src: string; alt: string }[];
  links: { label: string; href: string }[];
};

export type Experience = Detail & {
  role: string;
  dates: string;
  category: "Engineering" | "Community" | "Research" | "Building";
  start: number;
  end: number;
  color: string;
};

export const experiences: Experience[] = [
  {
    id: "tmobile", title: "T-Mobile", role: "Machine Learning Engineer Intern",
    subtitle: "Core Billing Platform and Operations", dates: "May 2026 - Present",
    category: "Engineering", start: 28, end: 36, color: "#ef4c9c",
    image: "/tmobile-experience.svg",
    description: "Machine learning meets the systems that keep a network running.",
    paragraphs: ["Working as a Machine Learning Engineer Intern on T-Mobile's Core Billing Platform and Operations team.", "My work connects machine learning with billing-platform and operational workflows. I'm learning how large-scale internal systems are built, maintained, and supported in production, and documenting the experience along the way."],
    links: [{ label: "Internship journal", href: "https://tmobile.sahassharma.com" }, { label: "T-Mobile", href: "https://www.t-mobile.com" }],
  },
  {
    id: "colossal", title: "Colossal Biosciences", role: "Machine Learning Engineer Intern",
    subtitle: "Machine learning, biology, and discovery", dates: "Jan 2026 - Present",
    category: "Engineering", start: 24, end: 36, color: "#c5df86",
    image: "/colossal-cover.jpg",
    description: "Building at the intersection of biology and artificial intelligence.",
    paragraphs: ["Building a knowledge-augmented graph system and integrating large language models into the biomedical research pipeline.", "It's a chance to work on problems where better tools can change how scientists explore and connect information. I'm learning a lot about both the technology and the biology behind it."],
    links: [{ label: "Colossal", href: "https://colossal.com" }],
  },
  {
    id: "hackutd", title: "HackUTD", role: "Sponsorships & Experience",
    subtitle: "A community built around making things", dates: "Jan 2025 - Present",
    category: "Community", start: 12, end: 36, color: "#f2c778",
    image: "/hackutd-2025.jpg",
    description: "Helping 1,500+ hackers find their people, learn something, and ship.",
    paragraphs: ["Designing technical workshops and experiences for 1,500+ hackers. Previously, as Experience Coordinator, I helped raise project completion by 30% and satisfaction by 25% through structured tutorials and hands-on support.", "Inspired by Hack The North's approach to quests and community, we built The Tavern: a hub that rewarded exploration, collaboration, and creative participation beyond the final submission."],
    images: [{ src: "/hackutd1-drawer.jpg", alt: "The HackUTD community" }, { src: "/hackutd2-drawer.jpg", alt: "Behind the scenes at HackUTD" }],
    links: [{ label: "HackUTD", href: "https://hackutd.co/" }],
  },
  {
    id: "acm", title: "ACM Research", role: "Research Director & Lead",
    subtitle: "Association for Computing Machinery at UT Dallas", dates: "Jan 2024 - Jan 2026",
    category: "Research", start: 0, end: 24, color: "#8dacf9",
    image: "/research-banner-modal.jpg",
    description: "From my first research team to helping 80+ researchers do their best work.",
    paragraphs: ["As Research Director, I introduced a two-stage proposal review and weekly stand-ups, increasing project completion by 25% and doubling symposium turnout. Applications grew from 200 to 400 per semester, with a 10% acceptance rate.", "As Research Lead, I guided a five-member team to a first-place win with NeuroVision. Our hybrid CNN-GNN pipeline raised EEG classification accuracy from 65% to 75% and was adopted by six other research teams."],
    images: [{ src: "/research1-modal.jpg", alt: "ACM Research team" }],
    links: [{ label: "ACM Research", href: "https://acmutd.co/research" }],
  },
  {
    id: "sola", title: "Sola", role: "Co-founder",
    subtitle: "Making research opportunities easier to find", dates: "Apr 2025 - Oct 2025",
    category: "Building", start: 15, end: 21, color: "#c6a2f1",
    image: "/sola-cover.png",
    description: "A semantic search engine connecting students with their next research opportunity.",
    paragraphs: ["We built a full-stack MVP with React, Next.js, Firebase, LangChain, and OpenAI, indexing more than 1,000 labs, clubs, and grants across universities.", "I led an eight-member cross-campus team with students from UT Austin and Purdue, onboarded 50+ beta users, and worked toward faculty pilots. What began as a Google Meet eventually took us to Miami as Telora finalists."],
    images: [{ src: "/sola-sahas-modal.jpg", alt: "Sahas presenting Sola" }, { src: "/telora-sola.png", alt: "Sola at Telora" }],
    links: [{ label: "Site", href: "https://www.joinsola.live/" }],
  },
];

export type Project = Omit<Detail, "image"> & {
  category: "Research" | "Applied AI" | "Accessibility";
  image?: string;
  award: string;
  tech: string;
};

export const projects: Project[] = [
  {
    id: "familiar", title: "Familiar", subtitle: "Say hello first",
    category: "Accessibility", award: "HackTX 2026", tech: "SwiftUI / Ray-Ban Meta / Apple Vision / ONNX Runtime / Muse Spark / ElevenLabs",
    description: "Smart glasses that quietly tell you when a friend is walking up.",
    paragraphs: ["Familiar pairs Ray-Ban Meta glasses with a voice companion for people who are blind or have low vision. It recognizes friends who have agreed to be enrolled, answers questions about what is nearby, and remembers people you meet. The hardest part was teaching it when to stay quiet.", "Recognition runs on the phone, and faces are blurred before any picture leaves it for scene analysis."],
    links: [{ label: "GitHub", href: "https://github.com/balebbae/hacktx-2026" }, { label: "Devpost", href: "https://devpost.com/software/youcanseeeverything" }],
  },
  {
    id: "aide", title: "aide", subtitle: "Independence at the speed you used to have",
    category: "Accessibility", award: "3rd overall / Persona challenge", tech: "Next.js / React Native / FastAPI / PostgreSQL / ElevenLabs",
    description: "A companion app that helps people with ALS keep running their own lives.",
    paragraphs: ["ALS takes speech and movement a little at a time, and most software assumes you still have both. aide changes with the person: buttons grow and spread out, type scales up, and one mode works by eye gaze alone. An agent handles forms, calls, refills, and appeals, with every action tied to a verified identity.", "A weekly voice check-in measures speech against the person's own baseline and builds a voice bank, so their voice can be recreated if they lose it. Built at HackRice 16, where it took third place and the Persona challenge."],
    links: [{ label: "GitHub", href: "https://github.com/anishalle/hackrice26" }, { label: "Devpost", href: "https://devpost.com/software/aide-194x2p" }],
  },
  {
    id: "vibecloud", title: "Vibe Cloud", subtitle: "From whiteboard to infrastructure",
    category: "Applied AI", award: "Best use of AWS", tech: "Next.js / Fastify / AWS CDK / Gemini / Yjs",
    description: "Sketch a cloud system together and turn it into a real AWS architecture.",
    paragraphs: ["Designing a cloud system usually means a whiteboard, a diagram tool, a chat thread, and a handoff. Vibe Cloud puts it in one shared room: a team sketches together live, votes when it's ready, and the sketch becomes a structured AWS diagram.", "An architect chat gives feedback as the design moves toward something you can deploy. It won Best Use of AWS at Hook 'Em Hacks."],
    links: [{ label: "GitHub", href: "https://github.com/anishalle/hookemhacks26" }, { label: "Devpost", href: "https://devpost.com/software/vibe-cloud" }],
  },
  {
    id: "superpumped", title: "Superpumped", subtitle: "The possibility in every drop",
    category: "Applied AI", award: "Grundfos track", tech: "YOLO / Next.js / Flask / Overture Maps / ElevenLabs / Twilio",
    description: "Finding the buildings where rooftop rainwater is worth collecting.",
    paragraphs: ["Superpumped scans satellite images for buildings with cooling towers and large roofs, then scores each one on rainfall, water rates, fees, and payback. A voice agent calls to confirm interest, so sales reps only follow real leads.", "We trained the detector on more than 2,000 labeled satellite images and reached 87% precision on cooling towers. It won the Grundfos track at HackSMU VII."],
    links: [{ label: "GitHub", href: "https://github.com/anishalle/hacksmu26" }, { label: "Devpost", href: "https://devpost.com/software/superpumped" }],
  },
  {
    id: "cortex", title: "Cortex", subtitle: "See where each choice leads",
    category: "Applied AI", award: "Nebula Labs track", tech: "Python / Q-learning / Flask / MongoDB / Gemini / TypeScript",
    description: "A branching map from where you are in college to where you want to work.",
    paragraphs: ["Most students choose classes and clubs without knowing where they lead. Cortex takes a goal, a timeline, and what you've already done, and draws a tree of paths toward it, each step backed by where alumni ended up.", "Paths come from a Q-learning model over a graph of student organizations and alumni careers, and the tree redraws as your plans change. It won the Nebula Labs track at HackAI 2026."],
    links: [{ label: "GitHub", href: "https://github.com/Blizzyboii/hackai26" }, { label: "Devpost", href: "https://devpost.com/software/pathfinder-mdnre9" }],
  },
  {
    id: "neurovision", title: "NeuroVision", subtitle: "A better way to read the brain",
    category: "Research", award: "1st place / Best research", tech: "Python / PyTorch / EEGNet",
    image: "/research2-modal.jpg",
    description: "A hybrid CNN-GNN pipeline for EEG classification and brain-computer interfaces.",
    paragraphs: ["I led a five-person team developing a hybrid model that combines Graph Convolutional Networks and compact CNNs to analyze EEG signals for seizure detection and motor imagery.", "We raised PhysioNet classification accuracy from 65% to 75% while reducing parameters by 40%. With mentorship from Dr. Jiahui Guo, we delivered reproducible notebooks and a pipeline since adopted by six other research teams."],
    images: [{ src: "/neurovision2-modal.jpg", alt: "NeuroVision research results" }], links: [],
  },
  {
    id: "doculabubu", title: "Doculabubu", subtitle: "Your doctor said it. Now find it.",
    category: "Applied AI", award: "1st healthcare / 1st video", tech: "TwelveLabs / Gemini / Flask",
    image: "/doculabubu-banner-modal.jpg",
    description: "Ask a question about your telehealth visit. Get the exact video moment, not a guess.",
    paragraphs: ["Doculabubu helps patients remember their doctor visits through voice queries and semantic video search. A question returns a captioned, 12-20 second clip of the relevant part of the appointment.", "Built with TwelveLabs Pegasus and Marengo, the Zoom API, Gemini, and Google Cloud TTS. A gamified teach-back mode reinforces understanding. After winning the healthcare and video tracks at HackRice, we were invited to demo at the TwelveLabs Multimodal Seminar."],
    images: [{ src: "/docu-modal.jpg", alt: "Doculabubu demo and team" }],
    links: [{ label: "GitHub", href: "https://github.com/ChauhanSai/hackrice25" }, { label: "Demo", href: "https://devpost.com/software/matcha-bzrgx3" }],
  },
  {
    id: "catchup", title: "CatchUp", subtitle: "Get more out of college",
    category: "Applied AI", award: "Best pitch / 3rd overall", tech: "Flask / GPT-4 / RAG",
    image: "/catchup1-modal.jpg",
    description: "Personalized classes, clubs, labs, and professors. The full college experience.",
    paragraphs: ["Too many students leave college with just the degree and miss everything around it. CatchUp turns a transcript and a few goals into recommendations for classes, clubs, research labs, and professors.", "We used Tesseract OCR, LangChain, GPT-4, and five campus data sources, including the UTD Nebula API. The Professor Playground compares GPA trends, sentiment, and schedules. Built at HackAI, where it won Best Pitch, third overall, and the Nebula track."],
    images: [{ src: "/catchup2-modal.jpg", alt: "CatchUp interface" }],
    links: [{ label: "GitHub", href: "https://github.com/sahasyy/HackAI" }, { label: "Demo", href: "https://devpost.com/software/mustard-837e9k" }],
  },
  {
    id: "earth2echo", title: "Earth2Echo", subtitle: "What does the universe sound like?",
    category: "Applied AI", award: "Best use of Gemini", tech: "Gemini 2.5 / Lyria / Python",
    image: "/e2e-banner-modal.jpg",
    description: "Turning live celestial and visual data into evolving, controllable soundscapes.",
    paragraphs: ["Earth2Echo gives creators, musicians, and filmmakers a way to turn live celestial or visual data into sound. Gemini 2.5 interprets the input and Lyria generates an evolving soundscape.", "After winning Best Use of Gemini at HackTX, we demoed the app to the Google DeepMind team. Astronomy, generative AI, and creative tools in one of the most fun projects I've built."],
    images: [{ src: "/e2e-modal.jpg", alt: "Earth2Echo demonstration" }],
    links: [{ label: "GitHub", href: "https://github.com/emw8105/hacktx-25" }],
  },
  {
    id: "securecheck", title: "SecureCheck", subtitle: "A second look before you trust",
    category: "Applied AI", award: "1st / Goldman Sachs track", tech: "TensorFlow / Flask / DNN",
    image: "/secure1-modal.jpg",
    description: "Fraud detection and scam education designed to help people make safer decisions.",
    paragraphs: ["SecureCheck combines a credit-card fraud model with interactive scam education and audio/text analysis of suspicious calls.", "The model reached 96% validation accuracy. We built the project at HackUNT in November 2024 and won the Goldman Sachs track."],
    images: [{ src: "/secure2-modal.jpg", alt: "SecureCheck project interface" }],
    links: [{ label: "GitHub", href: "https://github.com/sahasyy/SecureCheck" }],
  },
  {
    id: "fox", title: "WhatDoesDaFoxSay", subtitle: "A little help finding your words",
    category: "Accessibility", award: "Best use of Auth0", tech: "ElevenLabs / Gemini / MediaPipe",
    image: "/fox-banner.png",
    description: "An adaptive reading companion for children with dyslexia.",
    paragraphs: ["A reading companion that uses speech, gaze, and emotion analysis to adapt to how a child is doing. Focus can move from a whole paragraph to a sentence or a single word.", "ElevenLabs, Gemini, and MediaPipe power the experience, while Auth0 secures family accounts. A parent-facing Fox Mode helps families stay involved."],
    images: [{ src: "/fox2-modal.jpg", alt: "WhatDoesDaFoxSay demo" }],
    links: [{ label: "GitHub", href: "https://github.com/veermshah/25HackUTA" }],
  },
  {
    id: "parkguard", title: "ParkGuard", subtitle: "Access is not optional",
    category: "Accessibility", award: "1st / ParkHub track", tech: "YOLOv11 / PyTorch / OpenCV",
    image: "/parkguard-modal.jpg",
    description: "Real-time computer vision for identifying accessible-parking violations.",
    paragraphs: ["ParkGuard detects accessibility symbols, license plates, and window decals to help identify parking violations in real time.", "We trained on a custom dataset, with inference reaching 300 fps at about 3 ms per frame. The project won the ParkHub track at HackSMU."], links: [{ label: "GitHub", href: "https://github.com/sudocanttype/hacksmu2025" }],
  },
  {
    id: "fingertip", title: "Fingertip Fluency", subtitle: "Language, beyond sound",
    category: "Research", award: "1st place / Best research", tech: "Conformer / ASL / Machine learning",
    image: "/fingertip-modal.jpg",
    description: "Conformer-based ASL-to-text translation for more accessible communication.",
    paragraphs: ["Fingertip Fluency explores how Conformer models can translate American Sign Language into text, working toward more accessible communication for Deaf and hard-of-hearing people.", "The project received first place for Best Research at the ACM Research Symposium."], links: [],
  },
  {
    id: "clearway", title: "ClearWay", subtitle: "Smarter access to money",
    category: "Applied AI", award: "HackUTD 2024", tech: "React / Python / PyTorch / SQLite / Auth0",
    description: "Simpler banking for people whom banks tend to miss.",
    paragraphs: ["Millions of households struggle to use a bank because of thin credit history, distance, or paperwork. ClearWay gives them a plain dashboard for transactions, checks, and investing, and gives bank staff check validation and fraud detection on the other side."],
    links: [{ label: "GitHub", href: "https://github.com/sudocanttype/HACKUTD2024" }, { label: "Devpost", href: "https://devpost.com/software/clearway" }],
  },
  {
    id: "signquest", title: "SignQuest", subtitle: "Learn to sign by playing",
    category: "Accessibility", award: "HackTX 2024", tech: "TensorFlow / OpenCV / Flask / JavaScript",
    description: "Games that teach children American Sign Language, with a camera that checks each sign.",
    paragraphs: ["SignQuest watches a child sign through the camera and answers straight away, with games and rewards to keep them practicing. Parents and teachers can follow progress and set the level."],
    links: [{ label: "GitHub", href: "https://github.com/TheKillerKetchup/HackTX2024" }, { label: "Devpost", href: "https://devpost.com/software/signquest" }],
  },
  {
    id: "medicove", title: "MediCove", subtitle: "A first answer, quickly",
    category: "Applied AI", award: "Axxess Hackathon 2024", tech: "JavaScript / Node.js / GPT-3 / AWS",
    description: "Describe your symptoms and see what they might be.",
    paragraphs: ["MediCove takes a list of symptoms and explains the likely causes and common treatments. I designed the app in Figma and built its front end."],
    links: [{ label: "GitHub", href: "https://github.com/SahanYW/2024-Axxess-Hackathon" }, { label: "Devpost", href: "https://devpost.com/software/medicove" }],
  },
];

/** The nine pieces on the table, in the order they are dealt. */
const piece = (id: string) => [...projects, ...experiences].find((item) => item.id === id) as Detail;
export const pieces: Detail[] = ["catchup", "neurovision", "earth2echo", "doculabubu", "acm", "securecheck", "fox", "parkguard", "sola"].map(piece);

export type Collection = { id: string; title: string; line: string; pieces: string[] };

/** Three collections of three, sorted by who the work is for. Each line is lifted from one of its covers. */
export const collections: Collection[] = [
  { id: "students", title: "Students", line: "A little direction goes a long way.", pieces: ["catchup", "acm", "sola"] },
  { id: "access", title: "Access", line: "Access is not optional.", pieces: ["doculabubu", "fox", "parkguard"] },
  { id: "signal", title: "Signal", line: "Finding meaning in the signal.", pieces: ["neurovision", "earth2echo", "securecheck"] },
];

export const interests: Detail[] = [
  {
    id: "art", title: "Making things, without a screen", subtitle: "Sketchbooks and small observations",
    image: "/sketch-card.jpg", description: "Drawing slows me down in a good way.",
    paragraphs: ["Sketching and painting help me pay attention to what's in front of me. There's something grounding about making something with your hands, without needing an undo button or a reason for it to exist."], links: [],
  },
  {
    id: "cooking", title: "Always thinking about the next meal", subtitle: "Cooking, eating, and everything in between",
    image: "/cooking.jpg", description: "From my mom's cooking to Bombay street food, NYC pizza, and Texas favorites.",
    paragraphs: ["Food is how I remember places. I love cooking, trying something unfamiliar, and sharing a meal with people I care about.", "Before I travel anywhere, I'm already doing my research on the best spots to eat. Follow my food journey on Beli! @sahasyy"], links: [],
  },
  {
    id: "films", title: "A few films I keep coming back to", subtitle: "A very personal, very incomplete list",
    image: "/films-card.jpg", description: "A sucker for nostalgia, a good story, and a little sincerity.",
    paragraphs: ["Grave of the Fireflies (1988). A devastating story about two siblings, innocence, and the human cost of war. It stays with you.", "Surf's Up (2007). A penguin surfing mockumentary with a surprisingly big heart. Cody's search for something beyond a trophy gets me every time.", "Superman (2025). Hopeful, sincere, and unafraid of kindness. Sometimes that's exactly what a superhero story should be.", "The Lunchbox (2013). A mistaken lunch delivery becomes a quiet connection through letters. Intimate, warm, and beautifully observant.", "Cars (2006). I'm a sucker for nostalgia. Radiator Springs, slowing down, and finding your people: this one always feels like coming home."], links: [],
  },
  {
    id: "poetry", title: "A few words, when they find me", subtitle: "Poetry, mostly for myself",
    image: "/poetry.png", description: "A way to process the things I can't quite say out loud.",
    paragraphs: ["Writing poetry lets me sit with a feeling instead of immediately trying to solve it. I like the challenge of saying something honest in just a few lines."], links: [],
  },
];
