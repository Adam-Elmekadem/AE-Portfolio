"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { pricing } from "@/lib/pricing-data";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const EMAIL = "adamelmekadem1@gmail.com";

const orderLink = (name: string, price: number) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(`${name} ($${price})`)}`;

export default function Pricing() {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".price-line", {
          yPercent: 105,
          duration: 0.9,
          stagger: 0.07,
          ease: "power4.out",
          scrollTrigger: {
            trigger: ".price-heading",
            start: "top 82%",
            toggleActions: "play none none reverse",
          },
        });
      });
    },
    { scope: sectionRef }
  );

  return (
    <section ref={sectionRef} id="pricing" className="section">
      {/* Label bar */}
      <div className="container-full bar">
        <span className="num-label">PRICING</span>
        <span className="num-label">{pricing.length} PACKAGES</span>
      </div>

      {/* Heading */}
      <h2
        className="price-heading container-full"
        style={{
          paddingTop: "clamp(40px, 6vw, 80px)",
          paddingBottom: "clamp(40px, 6vw, 80px)",
          borderBottom: "1px solid var(--line)",
          fontWeight: 400,
        }}
      >
        {["PICK YOUR", "PACKAGE."].map((line, i) => (
          <span key={line} style={{ display: "block", overflow: "hidden" }}>
            <span
              className="price-line font-display"
              style={{
                display: "block",
                fontSize: "clamp(52px, 10vw, 130px)",
                lineHeight: 0.88,
                letterSpacing: "-0.02em",
                color: i === 1 ? "var(--accent)" : "var(--paper)",
              }}
            >
              {line}
            </span>
          </span>
        ))}
      </h2>

      {/* Price list */}
      <ul className="price-list">
        {pricing.map((item) => (
          <li
            key={item.id}
            className={`price-row container-full${item.featured ? " price-row--featured" : ""}`}
          >
            <div>
              <h3 className="price-name">{item.name}</h3>
              <p className="price-desc">{item.description}</p>
            </div>

            <div className="price-details">
              {item.includes.length > 0 && (
                <ul className="price-includes">
                  {item.includes.map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                </ul>
              )}
              {item.modifications && (
                <p className="price-mods">{item.modifications} modifications included</p>
              )}
              {item.note && <p className="price-note">{item.note}</p>}
            </div>

            <div className="price-side">
              <span className="price-amount font-display">${item.price}</span>
              <a
                className="price-order"
                href={orderLink(item.name, item.price)}
                aria-label={`Order by email: ${item.name}, $${item.price}`}
              >
                Order by email ↗
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
