// Import this FIRST in every CLI script so env vars exist before other modules load.
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });
