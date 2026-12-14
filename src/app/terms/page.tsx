import { contactLine, LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Terms of Use · MsgMart" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="December 2026">
      <p>By using MsgMart you agree to these terms. If you do not agree, please do not use the app.</p>

      <section>
        <h2>Using MsgMart</h2>
        <ul>
          <li>You must be at least 18, or have a parent or guardian&apos;s permission, and give a phone number that is yours.</li>
          <li>Do not harass or threaten people, send spam, share illegal content, or try to break into the app or other people&apos;s accounts.</li>
        </ul>
      </section>

      <section>
        <h2>What you may not post</h2>
        <p>This covers reels, live video, comments, reviews, status updates, messages, profiles and shops. Do not post:</p>
        <ul>
          <li>Anything that sexually exploits or endangers a child. We have zero tolerance for this: the account is removed and it is reported to the authorities.</li>
          <li>Nudity or sexual content, violence or gore, or content that encourages self-harm or dangerous acts.</li>
          <li>Hate speech, harassment, bullying or threats.</li>
          <li>Scams, spam, fake or illegal goods, or pretending to be someone else.</li>
          <li>Other people&apos;s private information, or videos and music you have no right to share.</li>
        </ul>
      </section>

      <section>
        <h2>Reporting and blocking</h2>
        <ul>
          <li>You can report a reel, comment, live video, status, person, shop, product or review from inside the app, and block a person so you no longer see them.</li>
          <li>We review reports. We may hide or remove content and suspend or close accounts that break these terms.</li>
          <li>To report a child safety concern, use Report in the app or email {contactLine}. See our <a href="/child-safety" className="underline">Child Safety Standards</a>.</li>
        </ul>
      </section>

      <section>
        <h2>Buying</h2>
        <ul>
          <li>MsgMart is a marketplace. Each shop is run by its own seller, who is responsible for its products, prices and delivery. MsgMart Store is run by MsgMart.</li>
          <li>Orders are paid in cash on delivery or by card at checkout, as the app shows.</li>
          <li>A small MsgMart delivery charge is added to the delivery fee of every order. The total is shown before you order.</li>
          <li>If something is wrong with an order, report it from the order in the app. Recording a video of the parcel being opened helps your case.</li>
        </ul>
      </section>

      <section>
        <h2>Selling</h2>
        <ul>
          <li>Sellers may list only products they may legally sell. Counterfeit, stolen, adult, drug, weapon and gambling items are not allowed. MsgMart may hold or remove a listing, including after an automatic check.</li>
          <li><b>Commission.</b> MsgMart takes a percentage of the goods value of each delivered order, shown in the seller console and set by MsgMart. It is not charged on delivery fees or on cancelled orders.</li>
          <li><b>Delivery.</b> Each shop chooses who delivers its orders. MsgMart adds a delivery charge to every order. If the shop delivers itself, it keeps what it collects and pays that delivery charge to MsgMart once the order is delivered (it is counted with the commission it owes). If MsgMart delivers, the shop only packs the order and does not pay the charge.</li>
          <li><b>Monthly payment.</b> Commission for the orders delivered in a month must be paid to MsgMart by midnight (Pakistan time) on the last day of that month, with the transfer&apos;s receipt. A shop with unpaid commission from an earlier month is closed until it is paid. Late months lower the shop&apos;s score.</li>
          <li><b>Card payments.</b> When a buyer pays by card, the money is paid to MsgMart. The card company&apos;s charge is added to the buyer&apos;s total as &quot;card charges&quot;; it is not the shop&apos;s money and nothing is taken from the shop for it. MsgMart keeps its commission (the same percent as for cash orders) and sends the shop the rest after the month, with a monthly statement. It is counted against any commission the shop owes for cash orders.</li>
          <li>Shops are ranked by a score from reviews, deliveries, problem orders, replies and on-time payment. New shops have limits until they have a record.</li>
          <li>Do not open another shop to avoid a closure or unpaid commission. MsgMart may close such shops.</li>
        </ul>
      </section>

      <section>
        <h2>AI features</h2>
        <p>The shopping assistant and price tips can be wrong. Check the price and details before you buy or sell.</p>
      </section>

      <section>
        <h2>Our responsibility</h2>
        <p>MsgMart is provided as it is. We work to keep it running but cannot promise it will always be available, and we are not responsible for what sellers or other users do, beyond what the law requires.</p>
      </section>

      <section>
        <h2>Ending your account</h2>
        <p>You can delete your account in the app at any time (Settings → Delete my account). We may suspend accounts that break these terms.</p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>Questions about these terms: {contactLine}. See also our <a className="text-brand-300 underline" href="/privacy">Privacy Policy</a>.</p>
      </section>
    </LegalPage>
  );
}
