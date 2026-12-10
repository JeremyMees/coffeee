<script setup lang="ts">
definePageMeta({ layout: false })

const route = useRoute()
const hydrated = useHydrated()
const signingIn = ref(false)

const refusal = computed(() => {
  if (!hydrated.value) return undefined

  const errors = [route.query.error].flat().filter(Boolean)

  if (errors.includes('BANNED_USER')) return 'paused'

  return errors.length > 0 ? 'invite' : undefined
})
const reset = computed(() => hydrated.value && route.query.reset === 'done')
const redirectPath = computed(() => safeRedirect(route.query.redirect))

async function continueWithGoogle() {
  signingIn.value = true

  await authClient.signIn.social({
    provider: 'google',
    callbackURL: redirectPath.value,
    errorCallbackURL: '/sign-in?error=invite',
  })
}

useHead({ title: 'Sign in · Coffeee' })
</script>

<template>
  <main class="flex min-h-dvh items-center justify-center p-6">
    <Card class="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1 class="text-3xl font-bold" data-testid="sign-in-title">
            Coffeee
          </h1>
        </CardTitle>
        <CardDescription>
          Your coffee shelf, and every coffee you ever bought.
        </CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col gap-4">
        <Alert
          v-if="refusal === 'paused'"
          variant="destructive"
          data-testid="sign-in-refused"
        >
          <AlertTitle>Your account is paused</AlertTitle>
          <AlertDescription>
            Ask an admin to unpause it, then sign in again.
          </AlertDescription>
        </Alert>
        <Alert
          v-else-if="refusal === 'invite'"
          variant="destructive"
          data-testid="sign-in-refused"
        >
          <AlertTitle>Coffeee is invite-only</AlertTitle>
          <AlertDescription>
            Ask an admin to invite you, or open the invite link you were sent.
          </AlertDescription>
        </Alert>
        <Alert v-if="reset" data-testid="sign-in-reset">
          <AlertTitle>Password changed</AlertTitle>
          <AlertDescription>Sign in with your new password.</AlertDescription>
        </Alert>
        <Button
          data-testid="sign-in-google"
          :disabled="signingIn"
          @click="continueWithGoogle"
        >
          Continue with Google
        </Button>
        <FieldSeparator>or</FieldSeparator>
        <PasswordSignInForm :redirect="redirectPath" />
        <p class="border-t pt-4 text-center text-xs">
          Invited by email?
          <NuxtLink
            to="/sign-up"
            class="hit-area underline underline-offset-4"
            data-testid="sign-in-sign-up"
          >
            Create an account
          </NuxtLink>
        </p>
      </CardContent>
    </Card>
  </main>
</template>
