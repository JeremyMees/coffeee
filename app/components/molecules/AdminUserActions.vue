<script setup lang="ts">
import { EllipsisIcon } from '@lucide/vue'

const props = defineProps<{
  user: { name: string; role: UserRole; paused: boolean }
  busy?: boolean
}>()

const emit = defineEmits<{ change: [changes: UserChanges] }>()

const actions = computed(() => [
  props.user.role === 'admin'
    ? {
        id: 'role',
        label: 'Make user',
        changes: { role: 'user' as const },
      }
    : {
        id: 'role',
        label: 'Make admin',
        changes: { role: 'admin' as const },
      },
  props.user.paused
    ? { id: 'pause', label: 'Unpause', changes: { paused: false } }
    : { id: 'pause', label: 'Pause', changes: { paused: true } },
])
</script>

<template>
  <div class="flex justify-end">
    <div class="hidden gap-1 sm:flex">
      <Button
        v-for="item in actions"
        :key="item.id"
        type="button"
        :data-testid="`admin-user-${item.id}`"
        :aria-label="`${item.label}: ${user.name}`"
        :disabled="busy"
        variant="ghost"
        size="xs"
        class="text-xs"
        @click="emit('change', item.changes)"
      >
        {{ item.label }}
      </Button>
    </div>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          type="button"
          data-testid="admin-user-menu"
          :aria-label="`Actions for ${user.name}`"
          :disabled="busy"
          variant="ghost"
          size="icon-sm"
          class="size-11 sm:hidden"
        >
          <EllipsisIcon class="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        data-testid="admin-user-menu-content"
        class="min-w-40 rounded-[18px] p-1.5 font-mono ring-primary"
      >
        <DropdownMenuItem
          v-for="item in actions"
          :key="item.id"
          :data-testid="`admin-user-menu-${item.id}`"
          :variant="item.changes.paused ? 'destructive' : 'default'"
          class="min-h-11 rounded-full px-4 text-[13px] uppercase"
          @select="emit('change', item.changes)"
        >
          {{ item.label }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
