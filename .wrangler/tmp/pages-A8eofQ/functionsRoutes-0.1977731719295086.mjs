import { onRequestPost as __api_auth_ts_onRequestPost } from "F:\\genmini\\jot\\functions\\api\\auth.ts"
import { onRequestPost as __api_chat_ts_onRequestPost } from "F:\\genmini\\jot\\functions\\api\\chat.ts"
import { onRequestGet as __api_claims_ts_onRequestGet } from "F:\\genmini\\jot\\functions\\api\\claims.ts"
import { onRequestPatch as __api_claims_ts_onRequestPatch } from "F:\\genmini\\jot\\functions\\api\\claims.ts"
import { onRequestPost as __api_claims_ts_onRequestPost } from "F:\\genmini\\jot\\functions\\api\\claims.ts"
import { onRequestDelete as __api_notices_ts_onRequestDelete } from "F:\\genmini\\jot\\functions\\api\\notices.ts"
import { onRequestGet as __api_notices_ts_onRequestGet } from "F:\\genmini\\jot\\functions\\api\\notices.ts"
import { onRequestPost as __api_notices_ts_onRequestPost } from "F:\\genmini\\jot\\functions\\api\\notices.ts"

export const routes = [
    {
      routePath: "/api/auth",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_auth_ts_onRequestPost],
    },
  {
      routePath: "/api/chat",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_chat_ts_onRequestPost],
    },
  {
      routePath: "/api/claims",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_claims_ts_onRequestGet],
    },
  {
      routePath: "/api/claims",
      mountPath: "/api",
      method: "PATCH",
      middlewares: [],
      modules: [__api_claims_ts_onRequestPatch],
    },
  {
      routePath: "/api/claims",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_claims_ts_onRequestPost],
    },
  {
      routePath: "/api/notices",
      mountPath: "/api",
      method: "DELETE",
      middlewares: [],
      modules: [__api_notices_ts_onRequestDelete],
    },
  {
      routePath: "/api/notices",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_notices_ts_onRequestGet],
    },
  {
      routePath: "/api/notices",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_notices_ts_onRequestPost],
    },
  ]