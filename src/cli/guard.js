import { EXIT_CONFLICT, EXIT_HUMAN } from './io.js'
import { resolveEnforcedRole } from '../core/project.js'

export function isHumanTerminal(env = process.env, stdin = process.stdin, stdout = process.stdout) {
  if (env?.RSTEAM_HUMAN_APPROVAL === '1') return true
  return Boolean(stdin?.isTTY && stdout?.isTTY)
}

export function requireHumanGate(actionDesc, env = process.env) {
  if (isHumanTerminal(env)) return null
  return {
    exitCode: EXIT_HUMAN,
    code: 'HUMAN_APPROVAL_REQUIRED',
    action: 'human_approval',
    retryable: false,
    message: `Human approval required for: ${actionDesc}. Non-interactive agent sessions cannot self-approve.`,
    hint: 'Ask the human user to run this command in an interactive terminal or approve it in `rsteam ui`.'
  }
}

export function checkRoleEnforcement(requestedRole, env = process.env) {
  const enforced = resolveEnforcedRole({ env })
  if (!enforced) return null
  const requested = String(requestedRole ?? '').trim().toLowerCase()
  if (requested && requested !== enforced) {
    return {
      exitCode: EXIT_CONFLICT,
      code: 'ROLE_RESTRICTED',
      action: 'pause_and_review',
      retryable: false,
      message: `Session is restricted to role "${enforced}" via RSTEAM_ROLE; cannot act as "${requested}".`,
      hint: 'Stay within the role assigned by the orchestrator or escalate to the coordinator.'
    }
  }
  return null
}
