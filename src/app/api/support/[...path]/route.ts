// Passes the help center's calls to the backend.
import { makeProxy } from "@/lib/proxy";

const forward = makeProxy({ prefix: "support", routes: { GET: /^(cases|cases\/\d+\/photo)$/, POST: /^cases$/ }, image: /\/photo$/ });

export { forward as GET, forward as POST };
