<template>
  <ul
    aria-hidden="true"
    class="mt-3 flex flex-col divide-y rounded-[18px] border"
    data-testid="users-skeleton"
  >
    <li
      v-for="row in 4"
      :key="row"
      class="flex items-center justify-between gap-4 px-4 py-3"
    >
      <div class="flex flex-col gap-2">
        <Skeleton class="h-4 w-32" />
        <Skeleton class="h-3 w-48" />
      </div>
      <Skeleton class="h-7 w-24 rounded-full" />
    </li>
  </ul>
</template>
