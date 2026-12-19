// What the site says, shared by the 3D site and the basic page.

type Job = {
  id: string
  title: string
  company: string
  location: string
  period: string
  type: string
  description: string
  responsibilities: string[]
  skills: string[]
  metrics: { value: string; label: string }[]
  color: string
}

export const experiences: Job[] = [
  {
    id: "guidewire",
    title: "Software Engineer",
    company: "Guidewire",
    location: "",
    period: "April 2026 - Present",
    type: "work",
    description: "Working on an AI agent.",
    responsibilities: [],
    skills: [],
    metrics: [],
    color: "from-indigo-600 to-purple-600",
  },
  {
    id: "wmt",
    title: "Software Engineer",
    company: "Walmart",
    location: "San Bruno, CA",
    period: "April 2024 - April 2026",
    type: "work",
    description:
      "Helped move Sam's Club's ecommerce frontend from Adobe Analytics to an in-house tagging system. Tagged 100+ components, audited 500+ tags, and built a dashboard our VPs used to track the rollout.",
    responsibilities: [],
    skills: ["Engine Migration", "Node.js", "Adobe Analytics", "QA", "Git", "Mobile App Emulators"],
    metrics: [],
    color: "from-indigo-600 to-purple-600",
  },
  {
    id: "zaghop",
    title: "Software Engineer",
    company: "Zaghop LLC",
    location: "Remote",
    period: "Mar 2022 - Feb 2023",
    type: "work",
    description:
      "",
    responsibilities: [
      "Developed a SAAS to create PDF templates for drug companies",
      // "Architected a decentralized energy solution leveraging AWS Lambda, Docker, and cloud computing to enhance sustainability in underserved communities",
      // "Created and deployed real-time monitoring tools to track the impact of community projects, providing data-driven insights for resource allocation",
      // "Forged strategic partnerships with 40+ community centers across Brooklyn, deploying ML models to assess and optimize program reach",
    ],
    skills: ["React.js", "Node.js", "QA", "React Testing Library", "Git", "Puppeteer"],
    metrics: [
      { value: "100+", label: "PDFs Created" },
    ],
    color: "from-indigo-600 to-purple-600",
  },
  // {
  //   id: "success-academy",
  //   title: "Lead AP Physics Teacher",
  //   company: "Success Academy High School of the Liberal Arts",
  //   location: "New York, NY",
  //   period: "July 2019 - 2022",
  //   type: "work",
  //   description:
  //     "Led physics education initiatives, applying data analysis to optimize teaching strategies for over 150 students while managing a team of 13 teachers.",
  //   responsibilities: [
  //     "Applied advanced data analysis and statistical techniques in Python, optimizing lesson plans for 150+ students",
  //     "Awarded the 'Teacher Excellence Award' for exceptional instructional strategies",
  //     "Led a team of 13 teachers, fostering a collaborative academic environment",
  //     "Developed innovative curriculum materials that improved student engagement and performance metrics",
  //   ],
  //   skills: ["Leadership", "Data Analysis", "Education", "Team Management", "Curriculum Development"],
  //   metrics: [
  //     { value: "150+", label: "Students" },
  //     { value: "13", label: "Team Size" },
  //     { value: "95%", label: "Pass Rate" },
  //   ],
  //   color: "from-green-600 to-emerald-600",
  // },
  {
    id: "fullstack-academy",
    title: "Student",
    company: "Fullstack Academy",
    location: "Remote",
    period: "2020 - 2020",
    type: "education",
    description:
      "Web Development Bootcamp",
    responsibilities: [
    ],
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "Express" , "PostgreSQL", "Git", "Collaboration"],
    metrics: [
    ],
    color: "from-blue-600 to-cyan-600",
  },
]

export const projects = [
  {
    id: 0,
    title: "This website",
    category: "web",
    description:
      "About 1,000 steel plates that rebuild into a new structure for each section as you scroll. Devices that can't run 3D get a plain version of the same page.",
    longDescription: "",
    technologies: ["React", "TypeScript", "Next.js", "Three.js"],
    imageUrl: "",
    demoUrl: "",
    githubUrl: "https://github.com/juscuzryancan/juscuzryancan.github.io",
    color: "from-blue-600 to-violet-600",
    featured: true,
    completed: "2026",
    teamSize: 1,
    difficulty: 5,
    achievements: ["Created"],
  },
  {
    id: 1,
    title: "Virtual Traders",
    category: "web",
    description:
      "A fullstack application for a trading card shop with a full frontend and backend",
    longDescription: "",
    technologies: ["React", "Express", "Node.js", "PostgreSQL"],
    imageUrl: "/virtual-traders.webp",
    demoUrl: "https://virtual-trader-44d67a97b643.herokuapp.com/",
    githubUrl: "https://github.com/juscuzryancan/virtual-velocity",
    color: "from-blue-600 to-violet-600",
    featured: true,
    completed: "2020",
    teamSize: 4,
    difficulty: 5,
    achievements: ["Created"],
  },
  // {
  //   id: 4,
  //   title: "Snake Game",
  //   category: "web",
  //   description: "Snake Game",
  //   longDescription: "",
  //   technologies: ["Vanilla JS", "HTML", "CSS"],
  //   imageUrl: "",
  //   demoUrl: "https://suspicious-boyd-f07649.netlify.app/",
  //   githubUrl: "https://github.com/juscuzryancan/strangers-react",
  //   color: "from-blue-600 to-violet-600",
  //   featured: true,
  //   completed: "2020",
  //   teamSize: 1,
  //   difficulty: 3,
  //   achievements: ["Created"],
  // },
  // {
  //   id: 5,
  //   title: "Minesweeper",
  //   category: "web",
  //   description: "Minesweeper game",
  //   longDescription: "",
  //   technologies: ["Vanilla JS", "HTML", "CSS"],
  //   imageUrl: "",
  //   demoUrl: "https://flamboyant-liskov-0c5218.netlify.app/minesweeper/",
  //   githubUrl: "",
  //   color: "from-blue-600 to-violet-600",
  //   featured: true,
  //   completed: "2020",
  //   teamSize: 1,
  //   difficulty: 3,
  //   achievements: ["Created"],
  // },
];

export const skillsData = {
  frameworks: [
    { name: "React", level: 90 },
    { name: "Node.js", level: 85 },
    { name: "Spring Boot", level: 80 },
    // { name: "PyTorch", level: 90 },
    // { name: "TensorFlow", level: 85 },
    // { name: "Scikit-learn", level: 95 },
    // { name: "Hugging Face", level: 90 },
    // { name: "CUDA", level: 75 },
    // { name: "TensorRT", level: 65 },
    // { name: "MLflow", level: 70 },
    // { name: "Flask", level: 85 },
    // { name: "Django", level: 80 },
  ],
  programming: [
    { name: "JavaScript/TypeScript", level: 90 },
    { name: "Java", level: 85 },
    { name: "Python", level: 50 },
    { name: "Go", level: 30 },
    // { name: "C++", level: 75 },
    // { name: "SQL", level: 80 },
    // { name: "R", level: 60 },
    // { name: "MATLAB", level: 50 },
    // { name: "Julia", level: 55 },
  ],
  tools: [
    { name: "Neovim", level: 90 },
    { name: "VS Code", level: 90 },
    { name: "Git/GitHub", level: 95 },
    { name: "Adobe Analytics", level: 80 },
    // { name: "Arduino", level: 70 },
    // { name: "Raspberry Pi", level: 75 },
    // { name: "Jupyter Notebooks", level: 95 },
    // { name: "Scrapy", level: 85 },
    // { name: "Selenium", level: 80 },
  ],
  // "ml-ai": [
  //   { name: "Deep Learning", level: 90 },
  //   { name: "NLP", level: 85 },
  //   { name: "Computer Vision", level: 85 },
  //   { name: "Reinforcement Learning", level: 80 },
  //   { name: "MLOps", level: 75 },
  //   { name: "Generative AI", level: 90 },
  //   { name: "Voice Cloning", level: 85 },
  //   { name: "GANs", level: 90 },
  //   { name: "Transformers", level: 85 },
  //   { name: "Object Detection", level: 80 },
  // ],
  // audio: [
  //   { name: "Real-time Voice Cloning", level: 90 },
  //   { name: "One-Shot Voice Cloning", level: 85 },
  //   { name: "TensorFlow TTS", level: 90 },
  //   { name: "Speaker Diarization", level: 85 },
  //   { name: "Whisper Transcription", level: 90 },
  //   { name: "Audio Processing", level: 85 },
  //   { name: "Audiobook Generation", level: 80 },
  //   { name: "Real-time Audio Adjustments", level: 75 },
  // ],
  // data: [
  //   { name: "Data Mining", level: 85 },
  //   { name: "Business Intelligence", level: 70 },
  //   { name: "Big Data Processing", level: 80 },
  //   { name: "Pandas", level: 95 },
  //   { name: "Tableau", level: 70 },
  //   { name: "Data Visualization", level: 85 },
  //   { name: "Predictive Modeling", level: 90 },
  //   { name: "Text Analysis", level: 85 },
  //   { name: "Sentiment Analysis", level: 80 },
  //   { name: "Social Media Analysis", level: 75 },
  // ],
  // network: [
  //   { name: "Social Network Analysis", level: 85 },
  //   { name: "Graph Analytics", level: 80 },
  //   { name: "Community Detection", level: 75 },
  //   { name: "Network Visualization", level: 80 },
  //   { name: "Friend Recommendation Systems", level: 85 },
  //   { name: "Topic Connection Analysis", level: 80 },
  //   { name: "NetworkX", level: 90 },
  // ],
  cloud: [
    { name: "AWS", level: 75 },
    { name: "Github Actions", level: 40 },
  //   { name: "GCP", level: 75 },
  //   { name: "Docker", level: 90 },
  //   { name: "Kubernetes", level: 85 },
  //   { name: "CI/CD", level: 80 },
  //   { name: "Microservices", level: 75 },
  //   { name: "DevOps", level: 80 },
  //   { name: "Terraform", level: 70 },
  //   { name: "Jenkins", level: 65 },
  //   { name: "AWS Lambda", level: 85 },
  ],
  // chatbots: [
  //   { name: "Emotion-Aware Chatbots", level: 85 },
  //   { name: "NLP Integration", level: 90 },
  //   { name: "Conversational AI", level: 85 },
  //   { name: "Rule-Based Systems", level: 80 },
  //   { name: "Sentiment Tracking", level: 85 },
  //   { name: "Topic Tracking", level: 80 },
  //   { name: "Customer Service Automation", level: 75 },
  // ],
  // security: [
  //   { name: "Vulnerability Detection", level: 80 },
  //   { name: "IoT Security", level: 75 },
  //   { name: "ML for Cybersecurity", level: 85 },
  //   { name: "Ethical Hacking", level: 70 },
  //   { name: "Security Tools Development", level: 80 },
  //   { name: "RF Security", level: 65 },
  //   { name: "Web Security", level: 75 },
  // ],
  // research: [
  //   { name: "Grant Writing", level: 75 },
  //   { name: "Peer Review", level: 80 },
  //   { name: "Research Methods", level: 90 },
  //   { name: "Experimental Design", level: 85 },
  //   { name: "Scientific Writing", level: 90 },
  //   { name: "Literature Review", level: 85 },
  //   { name: "Academic Publishing", level: 75 },
  // ],
  transferable: [
  //   { name: "Project Management", level: 90 },
  //   { name: "Technical Documentation", level: 85 },
  //   { name: "Data-Driven Decision Making", level: 90 },
  //   { name: "Innovation & Problem-Solving", level: 95 },
  //   { name: "Collaboration", level: 90 },
  //   { name: "Communication", level: 85 },
  //   { name: "Leadership", level: 90 },
  //   { name: "Time Management", level: 85 },
  ],
  // math: [
  //   { name: "Linear Algebra", level: 95 },
  //   { name: "Differential Equations", level: 90 },
  //   { name: "Complex Analysis", level: 80 },
  //   { name: "Group Theory", level: 75 },
  //   { name: "Quantum Mechanics", level: 85 },
  //   { name: "Statistical Mechanics", level: 85 },
  //   { name: "Mathematical Physics", level: 80 },
  //   { name: "Statistics", level: 90 },
  //   { name: "Probability Theory", level: 85 },
  // ],
}

export const skillCategories = [
  { id: "programming", name: "Programming" },
  { id: "frameworks", name: "Frameworks" },
  { id: "tools", name: "Tools" },
  { id: "cloud", name: "Cloud & DevOps" },
] as const

export const HEADLINE = "Software Engineer working on AI agents"
export const ABOUT =
  "I'm a software engineer building AI agents at Guidewire. I like problems that start out vague and end as something people can use. Before this, I spent two years at Walmart, helping move Sam's Club off Adobe Analytics and onto an in-house tagging system."
export const GITHUB = "https://github.com/juscuzryancan"
export const LINKEDIN = "https://www.linkedin.com/in/ryanrileypuzon"
