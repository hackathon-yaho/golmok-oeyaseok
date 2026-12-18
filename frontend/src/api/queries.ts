import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'
import type { Demo, Game, Health, Scene } from './types'

export function useDemo() {
  return useQuery({ queryKey: ['demo'], queryFn: () => request<Demo>('GET', '/demo') })
}

export function useGames() {
  return useQuery({ queryKey: ['games'], queryFn: () => request<Game[]>('GET', '/games') })
}

export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: () => request<Health>('GET', '/health') })
}

/** 시계가 바뀌면 모든 화면이 새 시각을 따라야 하므로, 받아 둔 것을 전부 다시 받는다. */
function useDemoMutation<T>(mutationFn: (input: T) => Promise<Demo>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (demo) => {
      queryClient.setQueryData(['demo'], demo)
      return queryClient.invalidateQueries()
    },
  })
}

export function useMoveScene() {
  return useDemoMutation((scene: Scene) => request<Demo>('PUT', '/demo/scene', { scene }))
}

export function useResetDemo() {
  return useDemoMutation(() => request<Demo>('POST', '/demo/reset'))
}
