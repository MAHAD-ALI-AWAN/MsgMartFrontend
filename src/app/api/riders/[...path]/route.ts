// Passes the rider sign-up calls to the backend.
import { makeProxy } from "@/lib/proxy";

const forward = makeProxy({
  prefix: "riders",
  country: true,
  image: /^receipts\//,
  routes: {
    GET: /^(me|deliveries|history|payout|available|split|track\/\d+|shop-track\/\d+|receipts\/(rider-in|rider-pay)\/[a-z0-9]{1,64})$/,
    POST: /^(photo|available\/\d+\/accept|split\/\d+|split-all|deliveries\/\d+\/(accept|delivered|refused))$/,
    PUT: /^(apply|location|duty|payout|shop-location\/\d+)$/,
  },
});

export { forward as GET, forward as POST, forward as PUT };
