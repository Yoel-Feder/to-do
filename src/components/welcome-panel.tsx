import { Icon } from "./icon";
import { Logo } from "./logo";

/** The green side of the login and sign-up pages. */
export function WelcomePanel() {
  return (
    <div className="welcome-panel">
      <Logo />
      <div>
        <p className="tagline">Keep your tasks moving.</p>
        <p className="pitch">Plan it, start it, finish it. All on one board.</p>
      </div>
      {/* Only a picture of a board, so there is nothing in it to read out. */}
      <div className="sample" aria-hidden="true">
        <div>
          To do
          <span>Book the train</span>
          <span>Call Grandma</span>
        </div>
        <div>
          Doing
          <span>Science project</span>
        </div>
        <div>
          Done
          <span>
            <Icon name="check" /> Pack bags
          </span>
        </div>
      </div>
    </div>
  );
}
