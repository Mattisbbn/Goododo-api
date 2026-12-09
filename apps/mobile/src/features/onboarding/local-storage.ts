import Storage from 'expo-sqlite/kv-store';

const key = 'goododo.local.v1';

export const localStorage = {
  read: () => Storage.getItem(key),
  write: (value: string) => Storage.setItem(key, value),
};
