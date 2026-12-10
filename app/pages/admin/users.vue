<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'
import { useAdminUserChange, useAdminUsers } from '~/queries/admin'

definePageMeta({ middleware: 'admin' })

useHead({ title: 'Users · Admin · Coffeee' })

const users = useAdminUsers()
const { mutateAsync: changeUser } = useAdminUserChange()
const me = useCurrentUser()
const locale = useLocale()

const changing = ref<string>()
const changeError = ref('')

function joinedOn(joinedAt: string) {
  return formatDate(localDate(new Date(joinedAt)), locale.value)
}

async function change(userId: string, changes: UserChanges) {
  changing.value = userId
  changeError.value = ''

  try {
    await changeUser({ userId, changes })
  } catch (caught) {
    changeError.value = serverErrors(caught).message
  } finally {
    changing.value = undefined
  }
}
</script>

<template>
  <main>
    <NuxtLink
      to="/admin"
      data-testid="admin-back"
      class="hit-area mt-6 inline-flex items-center gap-2 text-xs uppercase lg:mt-10"
    >
      <ArrowLeftIcon class="size-4" aria-hidden="true" />
      Admin
    </NuxtLink>
    <PageHeader title="Users" hide-add />
    <p class="mt-3 text-xs">
      Everyone who joined. Pausing someone signs them out and keeps them out
      until you unpause them; their coffee and shelves stay as they are.
    </p>
    <section class="mt-8 max-w-2xl">
      <Alert
        v-if="changeError"
        variant="destructive"
        class="mb-4"
        data-testid="user-change-error"
      >
        <AlertDescription>{{ changeError }}</AlertDescription>
      </Alert>
      <QuerySection :query="users" testid="users">
        <template #default="{ data }">
          <ul
            class="flex flex-col divide-y rounded-[18px] border"
            data-testid="users-list"
          >
            <li
              v-for="user in data"
              :key="user.id"
              data-testid="user"
              class="flex items-center justify-between gap-4 px-4 py-3"
            >
              <div class="min-w-0">
                <p
                  class="flex flex-wrap items-center gap-2 font-sans font-semibold"
                >
                  <span class="truncate" data-testid="user-name">
                    {{ user.name }}
                  </span>
                  <span
                    v-if="user.id === me?.id"
                    class="font-mono text-xs font-normal"
                  >
                    (you)
                  </span>
                  <span
                    v-if="user.role === 'admin'"
                    class="rounded-full border border-primary px-2 py-px font-mono text-xs font-normal uppercase"
                    data-testid="user-admin"
                  >
                    Admin
                  </span>
                  <span
                    v-if="user.paused"
                    class="rounded-full border border-destructive px-2 py-px font-mono text-xs font-normal text-destructive uppercase"
                    data-testid="user-paused"
                  >
                    Paused
                  </span>
                </p>
                <p class="truncate text-xs" data-testid="user-details">
                  {{ user.email }} · joined {{ joinedOn(user.joinedAt) }}
                </p>
              </div>
              <AdminUserActions
                v-if="user.id !== me?.id"
                :user="user"
                :busy="changing === user.id"
                @change="changes => change(user.id, changes)"
              />
            </li>
          </ul>
        </template>

        <template #skeleton><AdminUsersSkeleton /></template>
      </QuerySection>
    </section>
  </main>
</template>
