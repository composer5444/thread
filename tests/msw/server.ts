import { setupServer } from "msw/node";
import { handlers, db } from "./handlers";

export const server = setupServer(...handlers);

export function resetMsw() {
  server.resetHandlers();
  db.reset();
}
