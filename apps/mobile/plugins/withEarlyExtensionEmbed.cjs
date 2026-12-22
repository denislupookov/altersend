const { withXcodeProject } = require('expo/config-plugins')

const EMBED_PHASE = 'Embed Foundation Extensions'
const FIRST_SCRIPT_AFTER_RESOURCES = '[CP] Embed Pods Frameworks'

function moveEmbedPhase(project) {
  const target = project.getFirstTarget().firstTarget
  const phases = target.buildPhases
  const embed = phases.findIndex((phase) => phase.comment === EMBED_PHASE)
  const anchor = phases.findIndex((phase) => phase.comment === FIRST_SCRIPT_AFTER_RESOURCES)
  if (embed === -1 || anchor === -1 || embed < anchor) return
  const [phase] = phases.splice(embed, 1)
  phases.splice(anchor, 0, phase)
}

module.exports = function withEarlyExtensionEmbed(config) {
  return withXcodeProject(config, (mod) => {
    moveEmbedPhase(mod.modResults)
    return mod
  })
}
