import { Plugin } from "@opencode/plugin"

// Model fallback chain for Auris subagents: DeepSeek V4.1 Flash 1214
// (opencode-go) falls back to DeepSeek V4.1 Flash 1214 Free (opencode).
// OpenCode 2.6.6 has no native fallback-model configuration, so this local
// plugin uses the session.retry hook to switch models and retry the failed
// request.
const DEEPSEEK_PAID = { providerID: "opencode-go", id: "deepseek-v4.1-flash" }
const DEEPSEEK_FREE = { providerID: "opencode", id: "deepseek-v4.1-flash-free" }

const SUBAGENT_CHAIN = [DEEPSEEK_PAID, DEEPSEEK_FREE]

const EXCLUDED_ERROR_TYPES = new Set([
  "provider.invalid-request",
  "provider.content-filter",
  "provider.unsupported-operation",
])

const refKey = (model) => `${model.providerID}/${model.id}`

function shouldFailover(error) {
  const type = error?.type ?? ""
  if (EXCLUDED_ERROR_TYPES.has(type)) return false
  if (type.startsWith("provider.")) return true
  if (error?.status === 402 || error?.status === 429) return true
  if (typeof error?.status === "number" && error.status >= 500) return true
  return /(quota|usage limit|rate.?limit|too many requests|insufficient (quota|credit|credits|balance|funds)|out of (credit|credits|tokens)|resource.?exhausted|capacity|overloaded|unavailable|exhausted)/i.test(
    error?.message ?? "",
  )
}

function listOf(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  return []
}

export default Plugin.define({
  id: "auris-model-fallback",
  async setup(ctx) {
    const lastSwitch = new Map()

    const registration = await ctx.session.hook("retry", async (event) => {
      try {
        if (!event?.model?.providerID || !event?.model?.id) return
        if (!shouldFailover(event.error)) return
        const agentID = event.agent
        if (!agentID) return

        const agents = listOf(await ctx.agent.list())
        const agent = agents.find((item) => item.id === agentID)
        if (!agent || (agent.mode !== "subagent" && agent.mode !== "all")) return
        const chain = SUBAGENT_CHAIN

        const currentKey = refKey(event.model)
        const index = chain.findIndex((item) => refKey(item) === currentKey)
        if (index < 0 || index >= chain.length - 1) return

        const previous = lastSwitch.get(event.sessionID)
        if (previous?.from === currentKey && Date.now() - previous.at < 60_000) return

        const available = new Set(
          listOf(await ctx.model.list())
            .filter((model) => model.enabled !== false)
            .map(refKey),
        )
        let next
        for (const candidate of chain.slice(index + 1)) {
          if (available.has(refKey(candidate))) {
            next = candidate
            break
          }
        }
        if (!next) return

        await ctx.session.switchModel({
          sessionID: event.sessionID,
          model: { providerID: next.providerID, id: next.id },
        })

        lastSwitch.set(event.sessionID, { from: currentKey, at: Date.now() })
        event.decision = { retry: true, delay: 0 }
        console.log(
          `[auris-model-fallback] ${agentID} switched ${currentKey} -> ${refKey(next)} after ${event.error?.type ?? "error"}${event.error?.status ? ` (${event.error.status})` : ""}`,
        )
      } catch (error) {
        console.error(`[auris-model-fallback] fallback failed: ${error}`)
      }
    })

    return () => registration.dispose()
  },
})
