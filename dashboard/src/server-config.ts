import { createFlightDataCollector } from "@solidjs/router/server";
import { configureServerFunctionsServer } from "@solidjs/web/server-functions/server";
import { Router } from "./router";

/**
 * Runs in the server-function handler graph before any dispatch (wired as
 * `serverFunctions.serverSetup` in vite.config.ts, so registration never races
 * the first mutation after a dev-server restart).
 *
 * Registers the router's single-flight collector: after a mutation, the
 * response carries the fresh route data the mutation invalidated, folded into
 * the same round trip.
 */
configureServerFunctionsServer({
  collectFlightData: createFlightDataCollector(Router),
});
