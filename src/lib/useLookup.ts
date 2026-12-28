import { useEffect, useState } from 'react'
import type { Governorate, Trade } from '../types/database'
import { supabase } from './supabase'

type State<T> = { data: T[] | null; failed: boolean }

function useQuery<T>(load: () => PromiseLike<{ data: T[] | null; error: unknown }>): State<T> {
  const [state, setState] = useState<State<T>>({ data: null, failed: false })
  useEffect(() => {
    let active = true
    load().then(
      ({ data, error }) => active && setState({ data, failed: Boolean(error) }),
      () => active && setState({ data: null, failed: true }),
    )
    return () => {
      active = false
    }
    // الدالة ثابتة على مستوى الملف
  }, [load])
  return state
}

const loadTrades = () => supabase.from('trades').select('id, slug, name_ar, description_ar, icon').order('id')
const loadGovernorates = () => supabase.from('governorates').select('id, name_ar').order('id')

export const useTrades = () => useQuery<Trade>(loadTrades)
export const useGovernorates = () => useQuery<Governorate>(loadGovernorates)
