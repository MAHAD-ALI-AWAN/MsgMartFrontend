// Passes the help center's calls to the backend.
import { makeProxy } from "@/lib/proxy";

const forward = makeProxy({ prefix: "support", routes: { GET: /^(cases|cases\/\d+\/photo|chat|chat\/\d+)$/, POST: /^(cases|chat\/\d+\/(messages|call\/(answer|decline))|door-check\/\d+\/(answer|rider-contact))$/ }, image: /\/photo$/ });

export { forward as GET, forward as POST };
