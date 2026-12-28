/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as apartment from "../apartment.js";
import type * as avanti from "../avanti.js";
import type * as avantiValidators from "../avantiValidators.js";
import type * as comments from "../comments.js";
import type * as counters from "../counters.js";
import type * as migrations from "../migrations.js";
import type * as pantelleria from "../pantelleria.js";
import type * as polls from "../polls.js";
import type * as profiles from "../profiles.js";
import type * as rankfile from "../rankfile.js";
import type * as rankfileSocial from "../rankfileSocial.js";
import type * as rankfileValidators from "../rankfileValidators.js";
import type * as reactions from "../reactions.js";
import type * as replyMail from "../replyMail.js";
import type * as retired from "../retired.js";
import type * as tetratro from "../tetratro.js";
import type * as unicorns from "../unicorns.js";
import type * as views from "../views.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  apartment: typeof apartment;
  avanti: typeof avanti;
  avantiValidators: typeof avantiValidators;
  comments: typeof comments;
  counters: typeof counters;
  migrations: typeof migrations;
  pantelleria: typeof pantelleria;
  polls: typeof polls;
  profiles: typeof profiles;
  rankfile: typeof rankfile;
  rankfileSocial: typeof rankfileSocial;
  rankfileValidators: typeof rankfileValidators;
  reactions: typeof reactions;
  replyMail: typeof replyMail;
  retired: typeof retired;
  tetratro: typeof tetratro;
  unicorns: typeof unicorns;
  views: typeof views;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
