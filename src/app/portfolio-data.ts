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
  status: "In the works" | "Wrapped";
  disciplines: Discipline[];
  /** Only facts already stated in the entry; left out where there is nothing to say yet. */
  stack?: string;
  outcome?: string;
};

export type Discipline = "ml" | "research" | "systems" | "community" | "product" | "leadership";

export const disciplineNames: Record<Discipline, string> = {
  ml: "machine learning", research: "research", systems: "systems",
  community: "community", product: "product", leadership: "leadership",
};

export const experiences: Experience[] = [
  {
    id: "tmobile", title: "T-Mobile", role: "Machine Learning Engineer Intern",
    subtitle: "Core Billing Platform and Operations", dates: "May 2026 - Present",
    category: "Engineering", start: 28, end: 36, color: "#ef4c9c", status: "In the works", disciplines: ["ml", "systems"], outcome: "Under way",
    image: "/tmobile-experience.svg",
    description: "Machine learning meets the systems that keep a network running.",
    paragraphs: ["Working as a Machine Learning Engineer Intern on T-Mobile's Core Billing Platform and Operations team.", "My work connects machine learning with billing-platform and operational workflows. I'm learning how large-scale internal systems are built, maintained, and supported in production, and documenting the experience along the way."],
    links: [{ label: "Internship journal", href: "https://tmobile.sahassharma.com" }, { label: "T-Mobile", href: "https://www.t-mobile.com" }],
  },
  {
    id: "colossal", title: "Colossal Biosciences", role: "Machine Learning Engineer Intern",
    subtitle: "Machine learning, biology, and discovery", dates: "Jan 2026 - Present",
    category: "Engineering", start: 24, end: 36, color: "#c5df86", status: "In the works", disciplines: ["ml", "research"], stack: "Knowledge graphs, large language models", outcome: "Under way",
    image: "/colossal-cover.jpg",
    description: "Building at the intersection of biology and artificial intelligence.",
    paragraphs: ["Building a knowledge-augmented graph system and integrating large language models into the biomedical research pipeline.", "It's a chance to work on problems where better tools can change how scientists explore and connect information. I'm learning a lot about both the technology and the biology behind it."],
    links: [{ label: "Colossal", href: "https://colossal.com" }],
  },
  {
    id: "hackutd", title: "HackUTD", role: "Sponsorships & Experience",
    subtitle: "A community built around making things", dates: "Jan 2025 - Present",
    category: "Community", start: 12, end: 36, color: "#f2c778", status: "In the works", disciplines: ["community", "leadership"], outcome: "+30% project completion, +25% satisfaction",
    image: "/hackutd-2025.jpg",
    description: "Helping 1,500+ hackers find their people, learn something, and ship.",
    paragraphs: ["Designing technical workshops and experiences for 1,500+ hackers. Previously, as Experience Coordinator, I helped raise project completion by 30% and satisfaction by 25% through structured tutorials and hands-on support.", "Inspired by Hack The North's approach to quests and community, we built The Tavern: a hub that rewarded exploration, collaboration, and creative participation beyond the final submission."],
    images: [{ src: "/hackutd1-drawer.jpg", alt: "The HackUTD community" }, { src: "/hackutd2-drawer.jpg", alt: "Behind the scenes at HackUTD" }],
    links: [{ label: "HackUTD", href: "https://hackutd.co/" }],
  },
  {
    id: "acm", title: "ACM Research", role: "Research Director & Lead",
    subtitle: "Association for Computing Machinery at UT Dallas", dates: "Jan 2024 - Jan 2026",
    category: "Research", start: 0, end: 24, color: "#8dacf9", status: "Wrapped", disciplines: ["research", "ml", "leadership"], stack: "Hybrid CNN-GNN pipeline", outcome: "1st place; applications doubled to 400 a semester",
    image: "/research-banner-modal.jpg",
    description: "From my first research team to helping 80+ researchers do their best work.",
    paragraphs: ["As Research Director, I introduced a two-stage proposal review and weekly stand-ups, increasing project completion by 25% and doubling symposium turnout. Applications grew from 200 to 400 per semester, with a 10% acceptance rate.", "As Research Lead, I guided a five-member team to a first-place win with NeuroVision. Our hybrid CNN-GNN pipeline raised EEG classification accuracy from 65% to 75% and was adopted by six other research teams."],
    images: [{ src: "/research1-modal.jpg", alt: "ACM Research team" }],
    links: [{ label: "ACM Research", href: "https://acmutd.co/research" }],
  },
  {
    id: "sola", title: "Sola", role: "Co-founder",
    subtitle: "Making research opportunities easier to find", dates: "Apr 2025 - Oct 2025",
    category: "Building", start: 15, end: 21, color: "#c6a2f1", status: "Wrapped", disciplines: ["product", "ml", "leadership"], stack: "React, Next.js, Firebase, LangChain, OpenAI", outcome: "Telora finalists; 50+ beta users",
    image: "/sola-cover.png",
    description: "A semantic search engine connecting students with their next research opportunity.",
    paragraphs: ["We built a full-stack MVP with React, Next.js, Firebase, LangChain, and OpenAI, indexing more than 1,000 labs, clubs, and grants across universities.", "I led an eight-member cross-campus team with students from UT Austin and Purdue, onboarded 50+ beta users, and worked toward faculty pilots. What began as a Google Meet eventually took us to Miami as Telora finalists."],
    images: [{ src: "/sola-sahas-modal.jpg", alt: "Sahas presenting Sola" }, { src: "/telora-sola.png", alt: "Sola at Telora" }],
    links: [{ label: "Site", href: "https://www.joinsola.live/" }],
  },
];

export type Project = Detail & {
  category: "Research" | "Applied AI" | "Accessibility";
  award: string;
  tech: string;
  cover: string;
};

export const projects: Project[] = [
  {
    id: "neurovision", title: "NeuroVision", subtitle: "A better way to read the brain",
    category: "Research", award: "1st place / Best research", tech: "Python / PyTorch / EEGNet", cover: "neuro",
    image: "/research2-modal.jpg",
    description: "A hybrid CNN-GNN pipeline for EEG classification and brain-computer interfaces.",
    paragraphs: ["I led a five-person team developing a hybrid model that combines Graph Convolutional Networks and compact CNNs to analyze EEG signals for seizure detection and motor imagery.", "We raised PhysioNet classification accuracy from 65% to 75% while reducing parameters by 40%. With mentorship from Dr. Jiahui Guo, we delivered reproducible notebooks and a pipeline since adopted by six other research teams."],
    images: [{ src: "/neurovision2-modal.jpg", alt: "NeuroVision research results" }], links: [],
  },
  {
    id: "doculabubu", title: "Doculabubu", subtitle: "Your doctor said it. Now find it.",
    category: "Applied AI", award: "1st healthcare / 1st video", tech: "TwelveLabs / Gemini / Flask", cover: "docu",
    image: "/doculabubu-banner-modal.jpg",
    description: "Ask a question about your telehealth visit. Get the exact video moment, not a guess.",
    paragraphs: ["Doculabubu helps patients remember their doctor visits through voice queries and semantic video search. A question returns a captioned, 12-20 second clip of the relevant part of the appointment.", "Built with TwelveLabs Pegasus and Marengo, the Zoom API, Gemini, and Google Cloud TTS. A gamified teach-back mode reinforces understanding. After winning the healthcare and video tracks at HackRice, we were invited to demo at the TwelveLabs Multimodal Seminar."],
    images: [{ src: "/docu-modal.jpg", alt: "Doculabubu demo and team" }],
    links: [{ label: "GitHub", href: "https://github.com/ChauhanSai/hackrice25" }, { label: "Demo", href: "https://devpost.com/software/matcha-bzrgx3" }],
  },
  {
    id: "catchup", title: "CatchUp", subtitle: "Get more out of college",
    category: "Applied AI", award: "Best pitch / 3rd overall", tech: "Flask / GPT-4 / RAG", cover: "catchup",
    image: "/catchup1-modal.jpg",
    description: "Personalized classes, clubs, labs, and professors. The full college experience.",
    paragraphs: ["Too many students leave college with just the degree and miss everything around it. CatchUp turns a transcript and a few goals into recommendations for classes, clubs, research labs, and professors.", "We used Tesseract OCR, LangChain, GPT-4, and five campus data sources, including the UTD Nebula API. The Professor Playground compares GPA trends, sentiment, and schedules. Built at HackAI, where it won Best Pitch, third overall, and the Nebula track."],
    images: [{ src: "/catchup2-modal.jpg", alt: "CatchUp interface" }],
    links: [{ label: "GitHub", href: "https://github.com/sahasyy/HackAI" }, { label: "Demo", href: "https://devpost.com/software/mustard-837e9k" }],
  },
  {
    id: "earth2echo", title: "Earth2Echo", subtitle: "What does the universe sound like?",
    category: "Applied AI", award: "Best use of Gemini", tech: "Gemini 2.5 / Lyria / Python", cover: "echo",
    image: "/e2e-banner-modal.jpg",
    description: "Turning live celestial and visual data into evolving, controllable soundscapes.",
    paragraphs: ["Earth2Echo gives creators, musicians, and filmmakers a way to turn live celestial or visual data into sound. Gemini 2.5 interprets the input and Lyria generates an evolving soundscape.", "After winning Best Use of Gemini at HackTX, we demoed the app to the Google DeepMind team. Astronomy, generative AI, and creative tools in one of the most fun projects I've built."],
    images: [{ src: "/e2e-modal.jpg", alt: "Earth2Echo demonstration" }],
    links: [{ label: "GitHub", href: "https://github.com/emw8105/hacktx-25" }],
  },
  {
    id: "securecheck", title: "SecureCheck", subtitle: "A second look before you trust",
    category: "Applied AI", award: "1st / Goldman Sachs track", tech: "TensorFlow / Flask / DNN", cover: "secure",
    image: "/secure1-modal.jpg",
    description: "Fraud detection and scam education designed to help people make safer decisions.",
    paragraphs: ["SecureCheck combines a credit-card fraud model with interactive scam education and audio/text analysis of suspicious calls.", "The model reached 96% validation accuracy. We built the project at HackUNT in November 2024 and won the Goldman Sachs track."],
    images: [{ src: "/secure2-modal.jpg", alt: "SecureCheck project interface" }],
    links: [{ label: "GitHub", href: "https://github.com/sahasyy/SecureCheck" }],
  },
  {
    id: "fox", title: "WhatDoesDaFoxSay", subtitle: "A little help finding your words",
    category: "Accessibility", award: "Best use of Auth0", tech: "ElevenLabs / Gemini / MediaPipe", cover: "fox",
    image: "/fox-banner.png",
    description: "An adaptive reading companion for children with dyslexia.",
    paragraphs: ["A reading companion that uses speech, gaze, and emotion analysis to adapt to how a child is doing. Focus can move from a whole paragraph to a sentence or a single word.", "ElevenLabs, Gemini, and MediaPipe power the experience, while Auth0 secures family accounts. A parent-facing Fox Mode helps families stay involved."],
    images: [{ src: "/fox2-modal.jpg", alt: "WhatDoesDaFoxSay demo" }],
    links: [{ label: "GitHub", href: "https://github.com/veermshah/25HackUTA" }],
  },
  {
    id: "parkguard", title: "ParkGuard", subtitle: "Access is not optional",
    category: "Accessibility", award: "1st / ParkHub track", tech: "YOLOv11 / PyTorch / OpenCV", cover: "park",
    image: "/parkguard-modal.jpg",
    description: "Real-time computer vision for identifying accessible-parking violations.",
    paragraphs: ["ParkGuard detects accessibility symbols, license plates, and window decals to help identify parking violations in real time.", "We trained on a custom dataset, with inference reaching 300 fps at about 3 ms per frame. The project won the ParkHub track at HackSMU."], links: [{ label: "GitHub", href: "https://github.com/sudocanttype/hacksmu2025" }],
  },
  {
    id: "fingertip", title: "Fingertip Fluency", subtitle: "Language, beyond sound",
    category: "Research", award: "1st place / Best research", tech: "Conformer / ASL / Machine learning", cover: "fingers",
    image: "/fingertip-modal.jpg",
    description: "Conformer-based ASL-to-text translation for more accessible communication.",
    paragraphs: ["Fingertip Fluency explores how Conformer models can translate American Sign Language into text, working toward more accessible communication for Deaf and hard-of-hearing people.", "The project received first place for Best Research at the ACM Research Symposium."], links: [],
  },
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
