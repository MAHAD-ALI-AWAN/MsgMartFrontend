import { contactLine, LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Child Safety Standards · MsgMart" };

export default function ChildSafetyPage() {
  return (
    <LegalPage title="MsgMart Child Safety Standards" updated="December 2026">
      <p>MsgMart has zero tolerance for child sexual abuse and exploitation (CSAE), including child sexual abuse material (CSAM).</p>

      <section>
        <h2>What is not allowed</h2>
        <p>Nobody may use MsgMart, in reels, live video, comments, reviews, status updates, messages, profiles or shops, to:</p>
        <ul>
          <li>Make, share, ask for or link to any sexual content involving a child.</li>
          <li>Groom a child, or try to meet or contact a child for sexual purposes.</li>
          <li>Sexualise a child, threaten a child with images of them (sextortion), or traffic a child.</li>
          <li>Praise, promote or help with any of these.</li>
        </ul>
      </section>

      <section>
        <h2>How to report it</h2>
        <ul>
          <li><b>In the app:</b> use Report on a reel, comment, live video, status, profile, chat or group member. You can also block the person.</li>
          <li><b>By email:</b> {contactLine}. You do not need an account.</li>
          <li>If a child is in immediate danger, contact the police first.</li>
        </ul>
      </section>

      <section>
        <h2>What we do</h2>
        <ul>
          <li>We review child safety reports before others.</li>
          <li>We remove the content and close the account that broke these standards.</li>
          <li>We report child sexual abuse material to the authorities, as the law requires, including Pakistan&apos;s cyber crime agency or the National Center for Missing &amp; Exploited Children (NCMEC), and cooperate with their investigations.</li>
          <li>MsgMart is not meant for children under 13.</li>
        </ul>
      </section>

      <section>
        <h2>Contact</h2>
        <p>Our point of contact for child safety: {contactLine}.</p>
      </section>
    </LegalPage>
  );
}
