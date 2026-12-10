<script setup lang="ts">
definePageMeta({ layout: false })

const features = [
  {
    title: 'Your shelf',
    text: 'The coffees you have in stock, how fresh they still are, and what is waiting in the freezer.',
  },
  {
    title: 'Every bag you bought',
    text: 'When you bought it, what you paid and when it was roasted.',
  },
  {
    title: 'Grind and verdict',
    text: 'The grind setting that worked on each grinder, and what you thought of the cup.',
  },
  {
    title: 'Shared with your household',
    text: 'Invite the people you brew with to the same shelf.',
  },
]

useHead({ title: 'Coffeee · Your coffee shelf' })
</script>

<template>
  <main
    class="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-12 px-6 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]"
  >
    <header class="flex flex-col gap-6">
      <h1 class="text-7xl sm:text-8xl" data-testid="welcome-title">
        <AppWordmark />
      </h1>
      <p class="max-w-xl text-xl font-semibold text-balance">
        Your coffee shelf, and every coffee you ever bought.
      </p>
      <div class="flex flex-wrap gap-3">
        <Button as-child size="lg">
          <NuxtLink to="/sign-in" data-testid="welcome-sign-in">
            Sign in
          </NuxtLink>
        </Button>
        <Button as-child size="lg" variant="outline">
          <NuxtLink to="/sign-up" data-testid="welcome-sign-up">
            Create an account
          </NuxtLink>
        </Button>
      </div>
    </header>

    <section aria-labelledby="welcome-features-title">
      <h2 id="welcome-features-title" class="sr-only">What Coffeee keeps</h2>
      <ul class="grid gap-6 sm:grid-cols-2" data-testid="welcome-features">
        <li
          v-for="feature in features"
          :key="feature.title"
          class="flex flex-col gap-1 border-t pt-4"
        >
          <h3 class="font-bold">{{ feature.title }}</h3>
          <p class="text-muted-foreground">{{ feature.text }}</p>
        </li>
      </ul>
    </section>

    <section
      aria-labelledby="welcome-invite-title"
      class="flex flex-col gap-2 border-t pt-4"
    >
      <h2 id="welcome-invite-title" class="font-bold">Invite-only</h2>
      <p class="text-muted-foreground" data-testid="welcome-invite">
        Coffeee is a small app for friends. You need an invite from someone who
        already uses it, sent by email or as a link, to create an account.
      </p>
    </section>

    <footer
      class="text-muted-foreground mt-auto border-t pt-4 text-sm"
      data-testid="welcome-privacy"
    >
      Coffeee only keeps a cookie to keep you signed in and one to remember the
      last shelf you opened. No ads, no analytics, no tracking.
    </footer>
  </main>
</template>
