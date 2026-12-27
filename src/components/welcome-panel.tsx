import type { LabelColor } from "@/lib/card-options";
import { Icon } from "./icon";
import { Logo } from "./logo";

type SampleCard = { title: string; label: string; color: LabelColor };

// Every list has as many cards as the others, so the picture stays even.
const lists: { name: string; cards: SampleCard[] }[] = [
  {
    name: "To do",
    cards: [
      { title: "Book the train", label: "Travel", color: "blue" },
      { title: "Call Grandma", label: "Family", color: "orange" },
    ],
  },
  {
    name: "Doing",
    cards: [
      { title: "Science project", label: "School", color: "purple" },
      { title: "Plan the party", label: "Family", color: "orange" },
    ],
  },
  {
    name: "Done",
    cards: [
      { title: "Pack the bags", label: "Travel", color: "blue" },
      { title: "Hand in essay", label: "School", color: "purple" },
    ],
  },
];

const features = [
  { icon: "move", text: "Drag cards forward" },
  { icon: "calendar", text: "Set due dates" },
  { icon: "check", text: "Tick off the steps" },
] as const;

/** The green side of the login and sign-up pages. */
export function WelcomePanel() {
  return (
    <div className="welcome-panel">
      <Logo />
      <div className="intro">
        <div>
          <p className="tagline">Keep your tasks moving.</p>
          <p className="pitch">
            Plan it, start it, finish it. All on one board.
          </p>
        </div>
        {/* Only a picture of a board, so there is nothing in it to read out. */}
        <div className="sample" aria-hidden="true">
          {lists.map((list) => (
            <div key={list.name} className="sample-list">
              {list.name}
              {list.cards.map((card) => (
                <div key={card.title} className="sample-card">
                  <span className="label" data-color={card.color}>
                    {card.label}
                  </span>
                  {card.title}
                </div>
              ))}
            </div>
          ))}
        </div>
        <ul className="features">
          {features.map(({ icon, text }) => (
            <li key={text}>
              <Icon name={icon} />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
