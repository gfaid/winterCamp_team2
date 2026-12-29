import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/** 화면으로 돌아올 때마다 해당 데이터를 다시 불러온다. */
export function useRefreshOnFocus(key: QueryKey): void {
  const client = useQueryClient();
  const hash = JSON.stringify(key);
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: JSON.parse(hash) as QueryKey });
    }, [client, hash]),
  );
}
