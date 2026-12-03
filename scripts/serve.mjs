import { resolve } from "node:path";
import { createApplicationServer } from "../src/server.js";

const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const server = createApplicationServer({ root: resolve(".") });
server.listen(port, host, () => console.log(`RepoRescue ready at http://${host}:${port}`));
