import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineNuxtModule } from 'nuxt/kit'
import ts from 'typescript'

const maxDepth = 16

function isLibraryType(type: ts.Type) {
  if (type.aliasTypeArguments?.length) return false

  const declarations = type.getSymbol()?.declarations

  return Boolean(
    declarations?.length &&
    declarations.every(declaration =>
      /[\\/]typescript[\\/]lib[\\/]/.test(declaration.getSourceFile().fileName),
    ),
  )
}

function describeType(
  checker: ts.TypeChecker,
  type: ts.Type,
  path: Set<ts.Type> = new Set(),
): string {
  if (type.isUnion()) {
    return [
      ...new Set(type.types.map(part => describeType(checker, part, path))),
    ]
      .sort()
      .join(' | ')
  }

  if (type.isLiteral()) return JSON.stringify(type.value)

  if (checker.isArrayType(type)) {
    const [element] = checker.getTypeArguments(type as ts.TypeReference)

    return `(${describeType(checker, element!, path)})[]`
  }

  const keywords =
    ts.TypeFlags.Any |
    ts.TypeFlags.Unknown |
    ts.TypeFlags.String |
    ts.TypeFlags.Number |
    ts.TypeFlags.Boolean |
    ts.TypeFlags.BooleanLiteral |
    ts.TypeFlags.BigInt |
    ts.TypeFlags.Null |
    ts.TypeFlags.Undefined |
    ts.TypeFlags.Void |
    ts.TypeFlags.Never

  if (type.flags & keywords || isLibraryType(type)) {
    return checker.typeToString(type)
  }

  if (path.has(type) || path.size >= maxDepth) return '<repeat>'

  const inner = new Set(path).add(type)

  if (checker.isTupleType(type)) {
    const parts = checker
      .getTypeArguments(type as ts.TypeReference)
      .map(part => describeType(checker, part, inner))

    return `[${parts.join(', ')}]`
  }

  const properties = checker.getPropertiesOfType(type).map(property => {
    const optional = property.flags & ts.SymbolFlags.Optional ? '?' : ''
    const propertyType = checker.getTypeOfSymbol(property)

    return `${property.name.replace(/@\d+/g, '')}${optional}: ${describeType(checker, propertyType, inner)}`
  })
  const indexes = checker
    .getIndexInfosOfType(type)
    .map(
      index =>
        `[key: ${describeType(checker, index.keyType, inner)}]: ${describeType(checker, index.type, inner)}`,
    )

  return `{ ${[...properties, ...indexes].sort().join('; ')} }`
}

export function responseOf(checker: ts.TypeChecker, file: ts.SourceFile) {
  const module = checker.getSymbolAtLocation(file)
  const handler =
    module &&
    checker.getExportsOfModule(module).find(found => found.name === 'default')

  if (!handler) return 'none'

  const [signature] = checker.getTypeOfSymbol(handler).getCallSignatures()

  if (!signature) return 'none'

  const response = checker.getAwaitedType(signature.getReturnType())

  return describeType(checker, response ?? signature.getReturnType())
}

export function readsData(file: string) {
  return /[\\/]server[\\/]api[\\/]/.test(file) && /\.get\.ts$/.test(file)
}

export function responseFingerprint(rootDir: string) {
  const configFile = join(rootDir, '.nuxt/tsconfig.server.json')

  if (!existsSync(configFile)) {
    throw new Error(
      'Run `nuxt prepare` before building the response fingerprint',
    )
  }

  const config = ts.getParsedCommandLineOfConfigFile(
    configFile,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: diagnostic => {
        throw new Error(
          ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        )
      },
    },
  )!
  const handlers = config.fileNames.filter(readsData).sort()
  const program = ts.createProgram({
    rootNames: handlers,
    options: config.options,
  })
  const checker = program.getTypeChecker()

  const responses = handlers.map(file => [
    relative(rootDir, file),
    responseOf(checker, program.getSourceFile(file)!),
  ])
  const schema = readFileSync(
    join(rootDir, 'server/db/migrations/meta/_journal.json'),
    'utf8',
  )

  return createHash('sha256')
    .update(JSON.stringify({ responses, schema }))
    .digest('hex')
    .slice(0, 16)
}

export default defineNuxtModule({
  meta: { name: 'response-fingerprint' },
  setup(_options, nuxt) {
    const fingerprint = nuxt.options.test
      ? 'test'
      : nuxt.options.dev || nuxt.options._prepare
        ? `development-${Date.now()}`
        : responseFingerprint(nuxt.options.rootDir)

    nuxt.options.appConfig.responseFingerprint = fingerprint
  },
})
