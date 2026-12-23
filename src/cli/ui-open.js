import { spawn } from 'node:child_process'
import { systemOpenCommand } from '../core/open.js'

export function openUrl(url) {
  const command = systemOpenCommand(url)
  if (!command) return false
  try {
    const child = spawn(command[0], command[1], { detached: true, stdio: 'ignore', windowsHide: true })
    if (child && typeof child.unref === 'function') child.unref()
    return true
  } catch {
    return false
  }
}
