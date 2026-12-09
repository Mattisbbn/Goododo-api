const key = 'goododo.local.v1';

export const localStorage = {
  read: async () => window.localStorage.getItem(key),
  write: async (value: string) => window.localStorage.setItem(key, value),
};
