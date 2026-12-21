import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

// The CLI can exit successfully even when an individual React instance throws.
function elyx(...args) {
  const { status, error, stdout, stderr } = spawnSync('elyx', args, { encoding: 'utf8' })
  if (error) throw error
  if (status !== 0 || /\b(?:\w*Error|Exception):|\bthrew\b/i.test(stderr)) {
    throw new Error([args.join(' '), stdout, stderr].join('\n'))
  }
  return stdout
}

const { summary } = JSON.parse(elyx('diagnostics'))
if (summary.total) throw new Error('Run elyx diagnostics to inspect the workspace')
for (const file of ['Finance', 'Screens']) {
  const { components } = JSON.parse(elyx('code', 'preview', 'elyx/components/' + file + '.jsx', '--no-render-warnings'))
  if (!components.length) throw new Error('No previews in ' + file)
  for (const component of components) {
    if (component.status !== 'rendered') throw new Error(JSON.stringify(component))
  }
  console.log(file + ' — ' + components.length + ' previews rendered')
}

mkdirSync('screenshots/elyx', { recursive: true })
for (const board of ['overview', 'compare']) {
  const path = 'screenshots/elyx/' + board + '.png'
  elyx('render', 'elyx/' + board + '.elyx', '-o', path)
  console.log(path)
}
