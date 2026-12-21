import { contactLine, LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Privacy Policy · MsgMart" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 2026">
      <p>MsgMart is a chat and shopping app. This page says what we collect, why, who sees it, and how you can delete it.</p>

      <section>
        <h2>What we collect</h2>
        <ul>
          <li><b>Your phone number</b>, to sign you in with a one-time code sent by SMS.</li>
          <li><b>Chats.</b> Messages between people are end-to-end encrypted: we store only encrypted messages until they are delivered, and encrypted photos and files for 30 days. We cannot read them.</li>
          <li><b>Your profile and contacts</b> in the app: name, photo, who you accepted or blocked, and the groups you are in.</li>
          <li><b>Orders and shops.</b> Name, phone number, address and city you give when you order; your reviews, follows, problem reports and messages with a shop. If you open a shop: its details, products, orders and the commission payments you send us, including the receipt photo, a transaction id and the last four characters of the payment account (the full account number is not kept).</li>
          <li><b>Reels.</b> The videos you post with their captions, and your likes, comments and follows. Everyone on MsgMart can see your reels and comments, with your name and photo. If you earn from selling through reels, we keep a record of those earnings.</li>
          <li><b>Live video.</b> When you go live, your camera and microphone are streamed to the people watching, along with the comments. MsgMart does not record or keep the video.</li>
          <li><b>Camera, microphone and photos</b> are used only when you choose to: to send photos, files or voice notes, make calls, post a reel, go live, record a parcel video or scan a code to link a device. A parcel video you send with a problem report is seen by the seller and MsgMart staff, and may be checked by an AI.</li>
          <li><b>Rider sign-up (only if you apply to be a rider).</b> Your full name, ID number (such as a CNIC), date of birth, address, vehicle and licence details, an emergency phone number, a photo of your ID card and a live face picture taken with the camera. Only MsgMart staff who review rider requests can see them. They are used to check who you are and are never shown to buyers or sellers. MsgMart does not match your face with any other database. They are deleted when you delete your account.</li>
          <li><b>A rider&apos;s pay details (only if you are a rider).</b> If you add where to send your pay, we keep the account holder&apos;s name, the bank name and the account number, IBAN or wallet number. Only you and MsgMart&apos;s owner can read them, and they are used only to pay you. Deleting your account removes them.</li>
          <li><b>A rider&apos;s live location (only while delivering).</b> When an approved rider chooses Share in the Deliveries screen, the phone sends its position every few seconds while an order is on the road with them. Only the buyer of that order sees it, as a dot on a map with the rider&apos;s first name and vehicle, and only until the order is delivered. When the rider has no order left, the stored position is erased. It is sent only while the app is open, and the rider can stop at any time. A shop that delivers its own orders is not tracked.</li>
          <li><b>Your location when you order (only if you tap it).</b> At checkout you may tap Use my location for delivery. The place is saved with that order only: it is not taken without your tap, and it is not remembered for your next order. Your delivery rider sees it on a map after accepting the order; MsgMart staff can open it from the order. You see it on your own order&apos;s map.</li>
          <li><b>Things you save:</b> lists, savings goals, warranty receipts and the AI assistant conversations.</li>
          <li><b>Use of the app.</b> Which screens and buttons you use, kept for 30 days, to find problems and improve MsgMart.</li>
          <li><b>Notifications.</b> If you allow them, the address your phone gives us to send notifications.</li>
        </ul>
      </section>

      <section>
        <h2>Who else sees it</h2>
        <ul>
          <li><b>Sellers</b> see the name, phone number and address on orders placed from their shop, to deliver them. They cannot see your other activity.</li>
          <li><b>MsgMart staff</b> can see orders, shops, reviews and reports to run the marketplace. They cannot read your private chats.</li>
          <li><b>Service providers:</b> an SMS provider sends sign-in codes; an AI provider receives what you give the AI tools (text, photos, voice notes, and recent chat messages when you ask @mart in a chat) and the text of products and reviews so they can be answered, written or checked; a video service carries live video; Google, Apple or Mozilla deliver notifications.</li>
          <li>We do not sell your data.</li>
          <li><b>Your age and place.</b> After you sign in MsgMart asks the year you were born, your country and your city. They are used only to show you reels and promotions that suit you, and so a shop can choose to reach an age group or a place (for example, people aged 18 to 24 in Lahore). Shops never see your age or city, only how many people acted. You must be at least 13. You can ask us to change or erase them by contacting us, and they are deleted with your account.</li>
          <li><b>Counting views fairly.</b> To count each person and each phone once on a reel, the app makes a random number on your phone (an install number, not linked to your name or contacts) and sends it when you watch a reel. MsgMart keeps it with your account only to stop fake views, and your IP address is used briefly for the same reason. You can edit your age and place any time in Settings › Privacy.</li>
          <li><b>Ads in Reels.</b> A shop can pay to promote a reel; it is marked Sponsored. The shop pays for what people do because of it (a like, comment, share, follow or message to the shop) and is told how many, never who. To show you promoted reels you may like, MsgMart learns from what you do in Reels (likes, comments, shares, follows, plays and taps). This stays on MsgMart: it is never sold or shared with shops or other companies, shops only see how many people acted, and you can erase it any time in Settings › Privacy, or by deleting your account. If a promoted reel is shown right after a creator&apos;s reel, that creator earns a share of what the shop pays, without being told who acted.</li>
        </ul>
      </section>

      <section>
        <h2>Keeping and deleting your data</h2>
        <ul>
          <li>You can delete your account in the app: <b>Settings → Delete my account</b>. This removes your chats, contacts, devices, reels, comments, likes, reviews, lists, goals, warranties, saved AI conversations, any rider request with its ID details and photos, and sign-in.</li>
          <li>If you cannot open the app, email {contactLine} from any address, give your phone number and ask us to delete your account. We will confirm it is yours first.</li>
          <li>Orders you placed stay in the seller&apos;s and MsgMart&apos;s records, because they are needed for accounts and disputes, but your name, phone number and address are removed from them.</li>
          <li>A shop you own is closed and its products come off sale. Its order and payment records stay.</li>
          <li>Reports, and the records of commission payments, are kept for as long as MsgMart needs them to run the marketplace fairly.</li>
        </ul>
      </section>

      <section>
        <h2>Security</h2>
        <p>Data travels over HTTPS and sign-in codes expire quickly. No service is perfectly secure, so keep your phone locked and do not share your code.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>MsgMart is not meant for children under 13, and we do not knowingly collect their data.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>If this policy changes, we update the date above. Questions or requests about your data: {contactLine}.</p>
      </section>
    </LegalPage>
  );
}
