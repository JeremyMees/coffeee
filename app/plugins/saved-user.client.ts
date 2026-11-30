export default defineNuxtPlugin({
  name: 'saved-user',
  dependsOn: ['vue-query'],
  setup() {
    watch(
      useCurrentUser(),
      user => {
        if (!user) return

        saveSignedInUser(user).catch(caught =>
          console.error('Could not save the signed-in user', caught),
        )
      },
      { deep: true },
    )
  },
})
