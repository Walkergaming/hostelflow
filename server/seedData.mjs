// Clean empty initial database structure (no demo/seed records shipped to production)
export function createInitialDb() {
  return {
    users: [],
    groups: [],
    transactions: [],
    personalTransactions: [],
    contributions: [],
    inventoryItems: [],
    budgets: [],
  };
}
