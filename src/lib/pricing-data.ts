export interface PricingPackage {
  id: string;
  name: string;
  /** Price in US dollars */
  price: number;
  description: string;
  includes: string[];
  /** Rounds of changes included, when the package sets a limit */
  modifications?: number;
  note?: string;
  featured?: boolean;
}

export const pricing: PricingPackage[] = [
  {
    id: "01",
    name: "Single Design",
    price: 30,
    description: "One simple artwork of your choice.",
    includes: ["Music cover, banner, flyer or similar"],
  },
  {
    id: "02",
    name: "Logo",
    price: 50,
    description: "A logo designed for your brand.",
    includes: [],
  },
  {
    id: "03",
    name: "Logo + Brand Identity",
    price: 90,
    description: "Your logo and the visual identity that goes around it.",
    includes: ["Logo", "Brand identity"],
    modifications: 3,
  },
  {
    id: "04",
    name: "Social Media + Brand Guidelines",
    price: 160,
    description: "Clear rules that keep your brand consistent everywhere you post.",
    includes: ["Social media guideline", "Brand guideline"],
    modifications: 10,
  },
  {
    id: "05",
    name: "Full Package",
    price: 250,
    description: "Your logo, brand, social media and website, all in one order.",
    includes: ["Logo", "Brand identity", "Social media guideline", "Website"],
    note: "Website running costs, such as paid hosting, are covered by the client.",
    featured: true,
  },
];
