/*
 * The rules of hooks, checked here rather than in production.
 *
 * React's #310 - "rendered more hooks than during the previous render" -
 * took every signed-in page down on 1 December, from two lines written
 * the day before: a hook called inside a helper that runs once per row
 * of a list, and two hooks written below a component's early returns.
 * Both compile. Both are invisible to TypeScript. Both fail only when
 * somebody opens the page, and then they fail completely.
 *
 * ESLint's `react-hooks` plugin is the usual answer and it will not
 * install here: no release of `typescript-eslint` accepts TypeScript 7,
 * which this project is on, and TypeScript 7 ships no JavaScript
 * compiler API to read a tree with either. So this reads Babel's parser
 * - one dependency, no peers, no configuration - and checks the three
 * things that actually went wrong. The same choice `check:migrations`
 * made, for the same reason.
 *
 * What it refuses:
 *
 *   1. A hook called anywhere but a component or another hook. A
 *      component is `Name`, a hook is `useName`; anything else is a
 *      helper, and helpers get called from loops and branches.
 *   2. A hook below an early return in a component's own body - a hook
 *      that runs on some renders and not on others.
 *   3. A hook inside an `if`, a loop, a `&&`, a `?:`, a `try` or a
 *      `switch` within a component, which is the same thing said
 *      another way.
 *
 * It is not ESLint and does not try to be. It reads syntax rather than
 * types, so it is wrong in the safe direction: a hook reached through
 * something this cannot see is not caught.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parse } from '@babel/parser'

const ROOTS = ['src', 'tools']
const HOOK = /^use[A-Z0-9]/

function walk(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, found)
    else if (/\.tsx?$/.test(path)) found.push(path)
  }
  return found
}

const FUNCTION = new Set([
  'FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression',
  'ObjectMethod', 'ClassMethod',
])

/** Everything that can run some of the time, and so guards what is inside. */
const BRANCH = {
  IfStatement: ['consequent', 'alternate'],
  ConditionalExpression: ['consequent', 'alternate'],
  ForStatement: ['body'], ForOfStatement: ['body'], ForInStatement: ['body'],
  WhileStatement: ['body'], DoWhileStatement: ['body'],
  TryStatement: ['block', 'handler', 'finalizer'],
  SwitchStatement: ['cases'],
  LogicalExpression: ['right'],
}

const problems = []

for (const root of ROOTS) {
  for (const file of walk(root)) {
    const text = readFileSync(file, 'utf8')
    let tree
    try {
      tree = parse(text, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx', 'decorators-legacy', 'explicitResourceManagement'],
      })
    } catch (wrong) {
      problems.push(`${file}  could not be read: ${wrong.message}`)
      continue
    }

    const say = (node, what) => {
      problems.push(`${relative(process.cwd(), file)}:${node.loc?.start.line ?? 0}  ${what}`)
    }

    /** The name a function is known by, from itself or from what holds it. */
    const nameOf = (node, parent) => {
      if (node.id?.name) return node.id.name
      if (parent?.type === 'VariableDeclarator' && parent.id?.type === 'Identifier') {
        return parent.id.name
      }
      if ((parent?.type === 'ObjectMethod' || parent?.type === 'ClassMethod')
        && parent.key?.type === 'Identifier') return parent.key.name
      if (node.type === 'ObjectMethod' || node.type === 'ClassMethod') {
        return node.key?.type === 'Identifier' ? node.key.name : null
      }
      return null
    }

    const hookCalled = (node) => {
      if (node.type !== 'CallExpression') return null
      const called = node.callee
      if (called.type === 'Identifier' && HOOK.test(called.name)) return called.name
      if (called.type === 'MemberExpression' && called.property?.type === 'Identifier'
        && HOOK.test(called.property.name)) return called.property.name
      return null
    }

    /**
     * Where the first `return` in a function's own body ends.
     *
     * Its own body: a return inside a callback this function hands to
     * something else is that callback's, and has nothing to do with the
     * order hooks run in here.
     *
     * Where it *ends*, not where it starts, so that `return useThing()` -
     * which is most of the small hooks in this project - is a hook inside
     * the return rather than a hook after it.
     */
    const firstReturn = (fn) => {
      const body = fn.body
      if (!body || body.type !== 'BlockStatement') return Infinity
      for (const statement of body.body ?? []) {
        if (statement.type === 'ReturnStatement') return statement.end
        if (statement.type === 'IfStatement') {
          const then = statement.consequent
          if (then?.type === 'ReturnStatement') return statement.end
          if (then?.type === 'BlockStatement'
            && then.body.some((one) => one.type === 'ReturnStatement')) return statement.end
        }
      }
      return Infinity
    }

    const visit = (node, parent, holder, guarded) => {
      if (!node || typeof node.type !== 'string') return

      if (FUNCTION.has(node.type)) {
        /*
         * An arrow handed straight to a hook - `useMemo(() => …)`,
         * `useEffect(() => …)` - is part of that call rather than a
         * function of its own, so what is inside it still belongs to the
         * component. Every other function starts a new holder, and an
         * anonymous one is what a callback is.
         */
        const partOfAHook = parent?.type === 'CallExpression' && hookCalled(parent)
        const next = partOfAHook ? holder : { name: nameOf(node, parent), node }
        for (const key of Object.keys(node)) {
          if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments') continue
          const value = node[key]
          const kids = Array.isArray(value) ? value : [value]
          for (const kid of kids) visit(kid, node, next, partOfAHook ? guarded : false)
        }
        return
      }

      const hook = hookCalled(node)
      if (hook) {
        const where = holder?.name
        if (!where || !(/^[A-Z]/.test(where) || HOOK.test(where))) {
          say(node, `${hook}() is called in ${
            where ? `\`${where}\`` : 'a callback'
          }, which is neither a component nor a hook.`)
        } else if (guarded) {
          say(node, `${hook}() is inside a branch or a loop in \`${where}\`.`)
        } else if (node.start > firstReturn(holder.node)) {
          say(node, `${hook}() is below an early return in \`${where}\`.`)
        }
      }

      const branches = BRANCH[node.type]
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments') continue
        const value = node[key]
        const kids = Array.isArray(value) ? value : [value]
        const within = guarded || (branches?.includes(key) ?? false)
        for (const kid of kids) visit(kid, node, holder, within)
      }
    }

    for (const statement of tree.program.body) visit(statement, tree.program, null, false)
  }
}

if (problems.length) {
  console.error(`${problems.length} hook${problems.length === 1 ? '' : 's'} in the wrong place:\n`)
  for (const one of problems) console.error(`  ${one}`)
  console.error('\nEvery hook runs on every render, in the same order, or none of them do.')
  process.exit(1)
}

console.log('Hooks are where they may be.')
