export interface Program {
  slug: string;
  title: string;
  short: string;
  category: string; // matches events.category
  image: string;
  summary: string;
  description: string;
  outcomes: string[];
  accent: string; // tailwind classes for the card accent
}

export const PROGRAMS: Program[] = [
  {
    slug: "leadership-development",
    title: "Leadership & skill development",
    short: "Leadership",
    category: "Leadership",
    image: "/images/leadership.jpg",
    summary: "Build the confidence, practical skills and perspective to lead change in your community.",
    description:
      "Through workshops, training and hands-on responsibility, we help young people build the critical skills they need for personal and professional growth — from public speaking and project management to coordinating local events and representing YCP on national platforms.",
    outcomes: ["Leadership workshops & trainings", "Public speaking and debate", "Event & project management", "Recognition through the Young Leaders Awards"],
    accent: "bg-volt text-ink",
  },
  {
    slug: "climate-action",
    title: "Climate action & sustainability",
    short: "Climate",
    category: "Climate",
    image: "/images/climate.jpg",
    summary: "Bring young voices into the conversations shaping a more sustainable Pakistan.",
    description:
      "We encourage campaigns and initiatives that address global challenges and promote sustainable development at all levels. YCP delegations have represented Pakistan’s youth at regional climate forums including the Asia-Pacific Climate Change Adaptation Forum in Bangkok.",
    outcomes: ["Climate awareness campaigns", "Regional & international climate forums", "Policy dialogue on adaptation", "Partnerships for the UN SDGs"],
    accent: "bg-forest-500 text-white",
  },
  {
    slug: "youth-diplomacy",
    title: "Youth diplomacy & dialogue",
    short: "Diplomacy",
    category: "Diplomacy",
    image: "/images/dialogue.jpg",
    summary: "Connect across cultures, exchange ideas and represent Pakistan through meaningful dialogue.",
    description:
      "From embassy visits in Islamabad to parliamentary receptions and engagements in the United Kingdom, our youth diplomacy work gives young Pakistanis the chance to shape global narratives and build bridges between communities.",
    outcomes: ["Embassy & diplomatic engagements", "International delegations", "Cross-cultural exchange", "Advocacy on global issues"],
    accent: "bg-sun text-ink",
  },
  {
    slug: "education-research",
    title: "Education & research",
    short: "Education",
    category: "Education",
    image: "/images/community.jpg",
    summary: "Turn curiosity into informed action through learning, research and knowledge exchange.",
    description:
      "We provide access to educational resources and research opportunities that empower informed youth leadership — through webinars, research projects, student conventions and publications by YCP members.",
    outcomes: ["Webinars & learning sessions", "Youth-led research projects", "Student conventions & expos", "Articles and policy analysis"],
    accent: "bg-forest-900 text-volt",
  },
];

export const programBySlug = (slug: string) => PROGRAMS.find((p) => p.slug === slug);
