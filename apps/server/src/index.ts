import { fileURLToPath } from "node:url";
import { createServer } from "./server";

// This computer only, unless told otherwise. BK_HOST=0.0.0.0 lets phones on the same wifi in.
const host = process.env.BK_HOST ?? "127.0.0.1";
const port = Number(process.env.BK_PORT ?? 2567);
const towns = process.env.BK_TOWNS ?? fileURLToPath(new URL("../towns", import.meta.url));

await createServer(undefined, undefined, towns).listen(port, host);
console.log(`Beagle Kart on http://${host}:${port}`);
