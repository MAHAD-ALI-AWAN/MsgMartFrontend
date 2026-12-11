import { contactLine, LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Delete your account · MsgMart" };

export default function DeleteAccountPage() {
  return (
    <LegalPage title="Delete your MsgMart account" updated="December 2026">
      <p>You can delete your MsgMart account and its data at any time, in the app or by email.</p>

      <section>
        <h2>In the app</h2>
        <ul>
          <li>Open MsgMart and sign in.</li>
          <li>Go to <b>Settings</b>.</li>
          <li>Tap <b>Delete my account</b> and confirm. It is deleted straight away and cannot be undone.</li>
        </ul>
      </section>

      <section>
        <h2>By email, without the app</h2>
        <ul>
          <li>Email {contactLine} with the subject &quot;Delete my account&quot;.</li>
          <li>Give the phone number you signed up with. We will first confirm that the number is yours.</li>
          <li>We delete the account within 30 days.</li>
        </ul>
      </section>

      <section>
        <h2>What is deleted</h2>
        <p>Your sign-in, profile, chats, contacts, linked devices, reels, comments, likes, follows, reviews, lists, savings goals, warranty receipts, saved AI conversations and notification address.</p>
      </section>

      <section>
        <h2>What is kept</h2>
        <ul>
          <li>Orders you placed stay in the seller&apos;s and MsgMart&apos;s records for accounts and disputes, with your name, phone number and address removed.</li>
          <li>If you own a shop, it is closed. Its order and payment records stay.</li>
          <li>Reports, and records of commission payments, are kept for as long as MsgMart needs them to run the marketplace fairly.</li>
        </ul>
      </section>
    </LegalPage>
  );
}
