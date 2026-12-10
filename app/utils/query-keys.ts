import type { Query, QueryKey } from '@tanstack/vue-query'

export const queryKeys = {
  shelves: () => ['shelves'],
  shelf: (shelfId: string) => ['shelves', shelfId],
  stock: (shelfId: string) => ['shelves', shelfId, 'stock'],
  library: (shelfId: string, query: BrowsingQuery) => [
    'shelves',
    shelfId,
    'library',
    query,
  ],
  libraryPage: (shelfId: string, query: BrowsingQuery, page: number) => [
    'shelves',
    shelfId,
    'library',
    query,
    page,
  ],
  catalog: (shelfId: string, query: BrowsingQuery) => [
    'shelves',
    shelfId,
    'catalog',
    query,
  ],
  filterOptions: (
    shelfId: string,
    area: FilterArea,
    kind: FilterKind,
    search: string,
  ) => ['shelves', shelfId, area, kind, search],
  filterLabels: (shelfId: string, ids: Record<string, string[]>) => [
    'shelves',
    shelfId,
    'filter-labels',
    ids,
  ],
  coffeeMatch: (shelfId: string, search: CoffeeMatchSearch) => [
    'shelves',
    shelfId,
    'coffee-match',
    search,
  ],
  shelfCoffee: (shelfId: string, coffeeId: string) => [
    'shelves',
    shelfId,
    'coffees',
    coffeeId,
  ],
  shelfCoffeePurchases: (shelfId: string, coffeeId: string) => [
    'shelves',
    shelfId,
    'coffees',
    coffeeId,
    'purchases',
  ],
  shelfCoffeeGrindSettings: (shelfId: string, coffeeId: string) => [
    'shelves',
    shelfId,
    'coffees',
    coffeeId,
    'grind-settings',
  ],
  coffees: () => ['coffees'],
  coffee: (coffeeId: string) => ['coffees', coffeeId],
  coffeeVerdict: (coffeeId: string) => ['coffees', coffeeId, 'verdict'],
  coffeeReviews: (coffeeId: string) => ['coffees', coffeeId, 'reviews'],
  coffeeRoaster: (coffeeId: string) => ['coffees', coffeeId, 'roaster'],
  coffeeShelves: (coffeeId: string) => ['coffees', coffeeId, 'shelves'],
  shelfRoasters: (shelfId: string, query: RoasterQuery) => [
    'shelves',
    shelfId,
    'roasters',
    query,
  ],
  roasters: () => ['roasters'],
  roaster: (roasterId: string) => ['roasters', roasterId],
  shelfGrinders: (shelfId: string) => ['shelves', shelfId, 'grinders'],
  brewMethods: () => ['brew-methods'],
  ownedShelves: () => ['me', 'owned-shelves'],
  profileStats: () => ['me', 'stats'],
  invites: () => ['invites'],
  inviteLink: (token: string) => ['invites', 'link', token],
  shelfInvites: (shelfId: string) => ['shelves', shelfId, 'invites'],
  shelfMembers: (shelfId: string) => ['shelves', shelfId, 'members'],
  notifications: () => ['me', 'notifications'],
  unreadNotifications: () => ['me', 'notifications', 'unread'],
  notificationEmails: () => ['me', 'notifications', 'emails'],
  notificationPushes: () => ['me', 'notifications', 'pushes'],
  admin: () => ['admin'],
  adminUsers: () => ['admin', 'users'],
  adminEntries: (list: AdminList, query: Record<string, string>) => [
    'admin',
    list,
    query,
  ],
  lists: () => ['lists'],
  listSearch: (
    endpoint: string,
    search: string,
    params: Record<string, string> = {},
  ) => ['lists', endpoint, search, params],
} satisfies Record<string, (...args: never[]) => QueryKey>

export const anyPart = Symbol('anyPart')

export const keyEnd = Symbol('keyEnd')

export type QueryMatch = (query: Query) => boolean

export function keyLike(...pattern: unknown[]): QueryMatch {
  return ({ queryKey }) =>
    pattern.every((part, index) => {
      if (part === keyEnd) return index === queryKey.length
      if (part === anyPart) return index < queryKey.length

      return queryKey[index] === part
    })
}
